import { get, set, del, keys } from "idb-keyval";
import { createElement, Download } from "lucide";
export const json = (x) => JSON.stringify(x, null, 2);
export const parse = JSON.parse;
export const encode = encodeURIComponent;
export const pretty = (x) => (typeof x === "string" ? x : json(x));
export function redact(x) {
  const secret =
    /authorization|password|secret|cookie|token|api[-_]?key|sessionid|credential/i;
  if (typeof x === "string") {
    try {
      if (/^\s*[[{]/.test(x)) {
        const v = parse(x),
          masked = redact(v);
        return json(v) === json(masked) ? x : json(masked);
      }
    } catch {}
    return x
      .replace(/(https?:\/\/)[^/\s?#@]+@/gi, "$1[hidden]@")
      .replace(
        /([?&](?:key|code|sig|signature|auth|pwd|access_token|refresh_token|client_secret|x-amz-signature)=)[^&#\s]+/gi,
        "$1[hidden]",
      )
      .replace(
        /(["'](?:password|token|access_token|authorization|secret|cookie|api[-_]?key)["']\s*:\s*["'])[^"']+(["'])/gi,
        "$1[hidden]$2",
      )
      .replace(/(bearer|basic)\s+[\w.+/=-]+/gi, "$1 [hidden]")
      .replace(
        /((?:password|token|authorization|secret|cookie|api[-_]?key)\s*[:=]\s*)[^\s&,]+/gi,
        "$1[hidden]",
      )
      .replace(/\b(?:sk-|gsk_|ghp_|AKIA|eyJ)[\w.-]{12,}/g, "[hidden]");
  }
  if (Array.isArray(x)) return x.map(redact);
  if (x && typeof x === "object") {
    const pair =
      typeof (x.key ?? x.name) === "string" && secret.test(x.key ?? x.name);
    return Object.fromEntries(
      Object.entries(x).map(([k, v]) => [
        k,
        secret.test(k) || (pair && k === "value") ? "[hidden]" : redact(v),
      ]),
    );
  }
  return x;
}
export function remote() {
  if (localStorage.localOnly)
    throw Error("Disable local-only mode in Privacy first.");
}
export function http(value, ws = false) {
  const u = new URL(value);
  if (
    !(ws ? ["ws:", "wss:"] : ["https:", "http:"]).includes(u.protocol) ||
    u.username ||
    u.password
  )
    throw Error("Use an HTTP(S) or socket URL without credentials.");
  return u;
}
export function download(name, content) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    content instanceof Blob
      ? content
      : new Blob([pretty(content)], { type: "text/plain" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function db(space) {
  const key = (name) => "toolbox/" + encode(space.name) + "/" + name;
  return {
    load: async (name, alt = []) => (await get(key(name))) ?? alt,
    store: (name, value) => set(key(name), value),
  };
}
export async function clearDB() {
  for (const k of await keys())
    if (String(k).startsWith("toolbox/")) await del(k);
}
export class SiteAccessRequired extends Error {
  constructor(tabId) {
    super("DevDock needs access to this tab.");
    this.tabId = tabId;
  }
}
export async function currentSite() {
  if (!globalThis.chrome?.runtime?.id)
    throw Error("Install the extension to inspect tabs.");
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!t?.id) throw Error("Open a website in this window first.");
  if (!t.url)
    throw Error(
      "Chrome has not shared the current address. Check extension permissions.",
    );
  const { hostname: host, protocol, pathname } = new URL(t.url);
  if (
    !["http:", "https:"].includes(protocol) ||
    host === "chromewebstore.google.com" ||
    (host === "chrome.google.com" && pathname.startsWith("/webstore"))
  )
    throw Error(
      "Chrome blocks inspection here. Switch to a regular HTTP or HTTPS website.",
    );
  if (
    (localStorage.excluded || "")
      .split(/[\s,]+/)
      .some((x) => x && (host === x || host.endsWith("." + x)))
  )
    throw Error("This site is excluded in Privacy.");
  return t;
}
export function sitePattern(t) {
  const { protocol, hostname } = new URL(t.url);
  return protocol + "//" + hostname + "/*";
}
export async function tab() {
  const t = await currentSite();
  if (!(await chrome.permissions.contains({ origins: [sitePattern(t)] }))) {
    // Toolbar and context menu actions may have given temporary activeTab access.
    try {
      await chrome.scripting.executeScript({
        target: { tabId: t.id },
        func: () => true,
      });
    } catch {
      throw new SiteAccessRequired(t.id);
    }
  }
  return t;
}
export async function run(func, ...args) {
  const t = await tab();
  const [res] = await chrome.scripting.executeScript({
    target: { tabId: t.id },
    func,
    args,
  });
  if (res.result === undefined)
    throw Error("The page restricted this operation.");
  return res.result;
}
export function ui(ctx) {
  const { view, el, btn, bar, input, toast, space, signal } = ctx;
  const add = (...items) => view.append(...items);
  const p = (x) => el("p", "", x);
  const field = (placeholder, value = "") => {
    const n = el("textarea");
    n.placeholder = placeholder;
    n.setAttribute("aria-label", placeholder);
    n.value = value;
    n.spellcheck = false;
    return n;
  };
  const select = (label, items) => {
    const n = el("select");
    n.setAttribute("aria-label", label);
    for (const key of items) n.add(new Option(key, key));
    return n;
  };
  const group = (title, ...items) => {
    const d = el("details");
    const inner = el("section", "stack");
    inner.append(...items);
    d.append(el("summary", "", title), inner);
    return d;
  };
  const button = (name, fn) => btn(name, fn, "outline");
  const result = el("div", "result");
  let last = "";
  function structuredPreview(value) {
    const root = el("div", "structured-preview");
    const headers =
      value && typeof value === "object" && value.responseHeaders
        ? value.responseHeaders
        : {};
    const contentType =
      Object.entries(headers).find(
        ([key]) => key.toLowerCase() === "content-type",
      )?.[1] || "";
    const htmlBody =
      value &&
      typeof value === "object" &&
      typeof value.responseBody === "string" &&
      (String(contentType).toLowerCase().includes("text/html") ||
        /^\s*(?:<!doctype html|<html|<head|<body)/i.test(
          value.responseBody,
        ));
    if (htmlBody) {
      const summary = el("div", "response-summary");
      summary.append(
        el("div", "response-metric", "Status " + value.httpStatus),
        el("div", "response-metric", "Time " + value.responseTime + " ms"),
        el("div", "response-metric", "Size " + value.responseSize + " B"),
      );
      const preview = el("iframe", "response-html-preview");
      preview.title = "HTML response preview";
      preview.sandbox = "";
      preview.referrerPolicy = "no-referrer";
      preview.srcdoc = value.responseBody;
      const headerDetails = el("details", "response-headers");
      headerDetails.append(
        el("summary", "", "Response headers"),
        el("pre", "", json(headers)),
      );
      root.append(summary, preview, headerDetails);
    }
    const images = [];
    const collect = (x) => {
      if (!x || typeof x !== "object") return;
      if (Array.isArray(x)) {
        for (const item of x) collect(item);
        return;
      }
      const src =
        typeof x.src === "string" && /^https?:\/\//i.test(x.src)
          ? x.src
          : typeof x.url === "string" &&
              /\.(?:avif|gif|jpe?g|png|svg|webp)(?:[?#]|$)/i.test(x.url)
            ? x.url
            : null;
      if (src && !images.includes(src)) images.push(src);
      for (const item of Object.values(x)) collect(item);
    };
    collect(value);
    async function imageBlob(src) {
      if (
        globalThis.chrome?.permissions?.request &&
        !(await chrome.permissions.request({
          origins: [new URL(src).origin + "/*"],
        }))
      )
        throw Error("Download permission declined.");
      const response = await fetch(src, { credentials: "omit" });
      if (!response.ok)
        throw Error("Image download failed (" + response.status + ").");
      return response.blob();
    }
    async function saveImage(src) {
      const blob = await imageBlob(src);
      const url = new URL(src);
      const name =
        url.pathname.split("/").pop()?.replace(/[^\w.-]+/g, "-") || "image";
      const ext = blob.type.split("/")[1]?.replace("jpeg", "jpg") || "bin";
      download(name.includes(".") ? name : name + "." + ext, blob);
    }
    const primitive = (x) => {
      if (x === null) return el("span", "structured-null", "null");
      if (typeof x === "string" && /^https?:\/\//i.test(x)) {
        const link = el("a", "structured-url", x);
        link.href = x;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        return link;
      }
      return el("span", "", String(x));
    };
    const render = (x) => {
      if (x === null || typeof x !== "object") return primitive(x);
      if (Array.isArray(x)) {
        const list = el("div", "structured-list");
        for (const item of x) {
          const card = el("div", "structured-card");
          card.append(render(item));
          list.append(card);
        }
        return list;
      }
      const card = el("div", "structured-card");
      const src =
        typeof x.src === "string" && /^https?:\/\//i.test(x.src)
          ? x.src
          : typeof x.url === "string" && /\.(?:avif|gif|jpe?g|png|svg|webp)(?:[?#]|$)/i.test(x.url)
            ? x.url
            : null;
      if (src) {
        const wrap = el("div", "structured-image-wrap");
        const image = el("img", "structured-image");
        image.src = src;
        image.alt = typeof x.alt === "string" ? x.alt : "Preview";
        image.onerror = () => image.remove();
        const save = btn("", () => saveImage(src), "image-download");
        save.setAttribute("aria-label", "Download image");
        save.title = "Download image";
        save.append(createElement(Download));
        wrap.append(image, save);
        card.append(wrap);
      }
      const fields = el("div", "structured-fields");
      for (const [key, item] of Object.entries(x)) {
        const row = el("div", "structured-field");
        row.append(el("small", "structured-key", key), render(item));
        fields.append(row);
      }
      card.append(fields);
      return card;
    };
    if (!htmlBody) root.append(render(value));
    if (images.length) {
      const all = btn(
        "Download all images",
        async () => {
          const origins = [
            ...new Set(images.map((src) => new URL(src).origin)),
          ];
          if (
            globalThis.chrome?.permissions?.request &&
            !(await chrome.permissions.request({
              origins: origins.map((origin) => origin + "/*"),
            }))
          )
            throw Error("Download permission declined.");
          for (const src of images) await saveImage(src);
          toast("Downloaded " + images.length + " images");
        },
        "outline",
      );
      root.append(all);
    }
    const raw = el("pre", "raw-json", last);
    raw.hidden = true;
    const toggle = button("Show JSON");
    toggle.onclick = () => {
      raw.hidden = !raw.hidden;
      toggle.textContent = raw.hidden ? "Show JSON" : "Hide JSON";
    };
    root.append(bar(toggle), raw);
    return root;
  }
  function show(x) {
    if (x === undefined || signal.aborted) return;
    last = pretty(x);
    const structured =
      !(x instanceof Node) && x !== null && typeof x === "object";
    result.replaceChildren(
      x instanceof Node
        ? x
        : structured
          ? structuredPreview(x)
          : el("pre", "", last),
    );
    if (!(x instanceof Node))
      result.append(
        bar(
          button("Copy result", async () => {
            await navigator.clipboard.writeText(last);
            toast("Copied");
          }),
          button("Download", () => download("result.txt", last)),
        ),
      );
    view.append(result);
    result.scrollIntoView({ block: "nearest" });
  }
  view.parentElement.addEventListener("restore-output", (e) => show(e.detail), {
    signal,
  });
  const act = (name, fn) =>
    btn(
      name,
      async () => {
        result.remove();
        show(await fn());
      },
      "primary",
    );
  function repeat(fn, ms) {
    if (signal.aborted) return () => {};
    const timer = setInterval(() => {
      if (!document.hidden)
        Promise.resolve()
          .then(fn)
          .catch((err) => {
            clearInterval(timer);
            if (!signal.aborted) toast("Refresh paused. " + err.message);
          });
    }, ms);
    signal.addEventListener("abort", () => clearInterval(timer));
    return () => clearInterval(timer);
  }
  return {
    ...ctx,
    ...db(space),
    p,
    add,
    field,
    select,
    group,
    button,
    show,
    act,
    repeat,
  };
}

export async function prune(history) {
  const cutoff = Date.now() - 86400000 * Number(localStorage.days || 7);
  for (const k of await keys()) {
    if (!/^toolbox\/[^/]+\/(requests|chat)$/.test(k)) continue;
    if (!history) {
      await del(k);
      continue;
    }
    const records = await get(k);
    if (Array.isArray(records)) {
      const kept = records.filter((r) => r.time >= cutoff);
      if (kept.length !== records.length) await set(k, kept);
    }
  }
}
