import { redact, http } from "./shared.js";
const publicHeader = new Set([
  "content-type",
  "accept",
  "content-length",
  "cache-control",
]);
function cleanUrl(s) {
  const u = http(s);
  return u.origin + redact(u.pathname);
}
function headers(list) {
  return Object.fromEntries(
    (list || [])
      .filter(({ name }) => publicHeader.has(name.toLowerCase()))
      .map(({ name, value }) => [name, redact(String(value))]),
  );
}
function fieldList(values) {
  return Object.entries(
    headers(
      Object.entries(values || {}).map(([name, value]) => ({ name, value })),
    ),
  ).map(([name, value]) => ({ name, value }));
}
function safeJson(s) {
  if (!s || s.length > 100000) return "";
  try {
    return JSON.stringify(redact(JSON.parse(s)));
  } catch {
    return "";
  }
}
export function importHar(har) {
  return har.log.entries
    .filter((x) => /^https?:/.test(x.request?.url))
    .slice(0, 500)
    .map(
      ({ request: r, response: s, time, startedDateTime, _resourceType }) => ({
        url: cleanUrl(r.url),
        method: /^[A-Z]+$/.test(r.method) ? r.method : "GET",
        status: s.status,
        headers: headers(r.headers),
        responseHeaders: headers(s.headers),
        type: _resourceType || "",
        redirect: s.redirectURL
          ? cleanUrl(new URL(s.redirectURL, r.url).href)
          : "",
        start: Date.parse(startedDateTime) || 0,
        ms: Math.max(0, Number(time) || 0),
        body: safeJson(r.postData?.text),
        response: safeJson(s.content?.text),
      }),
    );
}
export function exportHar(rows, includeBodies = false) {
  const common = {
    httpVersion: "",
    cookies: [],
    headersSize: -1,
    bodySize: -1,
  };
  return {
    log: {
      version: "1.2",
      creator: { name: "Developer Toolbox", version: "0.3" },
      entries: rows.map((r) => {
        const body = includeBodies && safeJson(r.body),
          response = includeBodies && safeJson(r.response);
        return {
          startedDateTime: new Date(r.start).toISOString(),
          time: r.ms,
          _resourceType: r.type,
          request: {
            ...common,
            url: cleanUrl(r.url),
            method: r.method || "GET",
            headers: fieldList(r.headers),
            queryString: [],
            ...(body
              ? { postData: { mimeType: "application/json", text: body } }
              : {}),
          },
          response: {
            ...common,
            status: r.status || 0,
            statusText: "",
            headers: fieldList(r.responseHeaders),
            content: response
              ? {
                  mimeType: "application/json",
                  size: new Blob([response]).size,
                  text: response,
                }
              : { size: 0, mimeType: "" },
            redirectURL: r.redirect ? cleanUrl(r.redirect) : "",
          },
          cache: {},
          timings: { send: 0, wait: r.ms, receive: 0 },
        };
      }),
    },
  };
}
export function redirectPaths(rows) {
  const redirects = new Map(
    rows.filter((x) => x.redirect).map((x) => [x.url, x.redirect]),
  );
  const targets = new Set(redirects.values()),
    seen = new Set(),
    chains = [];
  for (const start of [...redirects.keys()].sort(
    (a, b) => Number(targets.has(a)) - Number(targets.has(b)),
  )) {
    if (seen.has(start)) continue;
    let url = start;
    const path = [],
      local = new Set();
    while (url && !local.has(url)) {
      seen.add(url);
      local.add(url);
      path.push(url);
      url = redirects.get(url);
    }
    if (url) path.push(url);
    chains.push({ path, loop: Boolean(url) });
  }
  return chains;
}
