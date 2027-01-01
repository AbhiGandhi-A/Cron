import { redact } from "./shared.js";
const key = "session:" + chrome.devtools.inspectedWindow.tabId;
let queue = Promise.resolve();
const allowedHeaders = [
  "content-type",
  "content-length",
  "cache-control",
  "accept",
];
function headers(items) {
  return Object.fromEntries(
    items
      .filter((x) => allowedHeaders.includes(x.name.toLowerCase()))
      .map((x) => [x.name, x.value]),
  );
}
function safeUrl(value) {
  try {
    const u = new URL(value);
    return u.origin + redact(u.pathname);
  } catch {
    return "";
  }
}
chrome.devtools.network.onNavigated.addListener(() =>
  chrome.storage.session.remove(key),
);
chrome.devtools.network.onRequestFinished.addListener((entry) => {
  const r = entry.request,
    s = entry.response;
  queue = queue
    .catch(() => {})
    .then(async () => {
      const session = (await chrome.storage.session.get(key))[key];
      if (
        !session ||
        !session.on ||
        new URL(r.url).origin !== session.origin ||
        Date.now() > session.until
      )
        return;
      const type = entry._resourceType || "";
      const text = (body) =>
        typeof body === "string" && body.length <= 100000
          ? redact(body).slice(0, 6000)
          : "";
      const row = {
        url: safeUrl(r.url),
        method: r.method,
        status: s.status,
        type,
        headers: headers(r.headers),
        responseHeaders: headers(s.headers),
        ms: Math.round(entry.time),
        start: Date.parse(entry.startedDateTime),
        redirect: safeUrl(s.redirectURL),
      };
      if (
        session.content &&
        /json/i.test(s.content.mimeType) &&
        s.content.size >= 0 &&
        s.content.size < 100000
      ) {
        const data = await new Promise((resolve) =>
          entry.getContent((data, encoding) => resolve(encoding ? "" : data)),
        );
        row.response = text(data);
      }
      if (session.content && /json/i.test(r.postData?.mimeType))
        row.body = text(r.postData.text);
      if ((await chrome.storage.session.get(key))[key]?.until !== session.until)
        return;
      session.rows = [...session.rows.slice(-79), row];
      await chrome.storage.session.set({ [key]: session });
    });
});

// Only pass failure metadata to the listening panel. Never forward URLs, headers or bodies.
function failure(entry, since) {
  const { request, response } = entry;
  const time = Date.parse(entry.startedDateTime);
  if (!Number.isFinite(time) || time + 2 < since || !request) return;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (!/^https?:$/.test(url.protocol)) return;
  const status = response?.status;
  const code = String(
    response?._error || entry._error || response?.statusText || "",
  ).match(/net::ERR_[A-Z0-9_]+/)?.[0];
  if (!code && !(status >= 400 || status <= 0)) return;
  const reason =
    code || (status >= 400 ? "HTTP " + status : "Network request failed");
  const method = /^[A-Z]{1,16}$/.test(request.method)
    ? request.method
    : "Request";
  return { kind: "Network", text: method + " " + reason, host: url.host, time };
}

if (chrome.runtime?.onConnect) {
  const tabId = chrome.devtools.inspectedWindow.tabId;
  chrome.runtime.onConnect.addListener((port) => {
    if (
      port.name !== "devdock-errors:" + tabId ||
      port.sender?.id !== chrome.runtime.id ||
      port.sender?.url !== chrome.runtime.getURL("index.html")
    )
      return;
    let started = false,
      closed = false;
    let send;
    function stop() {
      closed = true;
      if (send) chrome.devtools.network.onRequestFinished.removeListener(send);
      chrome.devtools.network.onNavigated.removeListener(stop);
      port.disconnect();
    }
    port.onDisconnect.addListener(stop);
    port.onMessage.addListener(({ since }) => {
      if (started || closed || !Number.isFinite(since)) return;
      started = true;
      chrome.devtools.network.onNavigated.addListener(stop);
      const pending = [];
      let loading = true;
      send = (entry) => {
        const row = failure(entry, since);
        if (!row || closed) return;
        if (loading) {
          pending.push(row);
          if (pending.length > 100) pending.shift();
        } else port.postMessage([row]);
      };
      chrome.devtools.network.onRequestFinished.addListener(send);
      chrome.devtools.network.getHAR((har) => {
        if (closed) return;
        const recent = (har?.entries || [])
          .map((entry) => failure(entry, since))
          .filter(Boolean)
          .slice(-100);
        const seen = new Set(recent.map((row) => JSON.stringify(row)));
        loading = false;
        port.postMessage(
          [
            ...recent,
            ...pending.filter((row) => !seen.has(JSON.stringify(row))),
          ].slice(-100),
        );
      });
    });
  });
  chrome.runtime
    .sendMessage({ type: "devdock-network-ready", tabId })
    .catch(() => {});
}
