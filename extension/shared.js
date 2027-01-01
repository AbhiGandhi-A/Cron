import { get, set, del, keys } from "idb-keyval";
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
  function show(x) {
    if (x === undefined || signal.aborted) return;
    last = pretty(x);
    result.replaceChildren(x instanceof Node ? x : el("pre", "", last));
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
