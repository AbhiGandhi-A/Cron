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
