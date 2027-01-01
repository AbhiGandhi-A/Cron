import { tab, redact } from "./shared.js";

// Inspect the top document only. No form values, page text, full URLs or cookies.
function inspectPage(origin) {
  if (location.origin !== origin) return null;
  const count = (selector) => document.querySelectorAll(selector).length;
  const nav = performance.getEntriesByType("navigation")[0];
  const resources = performance.getEntriesByType("resource");
  return {
    since: performance.timeOrigin,
    site: location.origin,
    title: document.title.slice(0, 120),
    hasDescription: !!document
      .querySelector("meta[name=description]")
      ?.content?.trim(),
    hasLanguage: !!document.documentElement.lang,
    hasViewport: !!document.querySelector("meta[name=viewport]"),
    fragmentTarget: location.hash
      ? !!document.getElementById(location.hash.slice(1))
      : null,
    h1Count: count("h1"),
    images: document.images.length,
    missingAlt: count("img:not([alt])"),
    failedImages: [...document.images].filter(
      (x) => x.complete && x.currentSrc && !x.naturalWidth,
    ).length,
    buttonsWithoutLabels: [...document.querySelectorAll("button")].filter(
      (x) =>
        !x.textContent.trim() &&
        !x.hasAttribute("aria-label") &&
        !x.hasAttribute("aria-labelledby") &&
        !x.title &&
        !x.querySelector("img[alt]"),
    ).length,
    horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
    loadMs: nav?.loadEventEnd ? Math.round(nav.loadEventEnd) : null,
    resources: resources.length,
    slowResources: resources.filter((r) => r.duration > 1000).length,
    observedHttpFailures: resources
      .filter((r) => r.responseStatus >= 400)
      .slice(-10)
      .map((r) => r.responseStatus),
  };
}
function recentFailures(tabId, since) {
  return new Promise((resolve) => {
    const port = chrome.runtime.connect({ name: "devdock-errors:" + tabId });
    const timer = setTimeout(() => finish(null), 1200);
    function finish(result) {
      clearTimeout(timer);
      port.disconnect();
      resolve(result);
    }
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      clearTimeout(timer);
      resolve(null);
    });
    port.onMessage.addListener((rows) =>
      finish([...new Set(rows.map((row) => row.text))].slice(-8)),
    );
    port.postMessage({ since });
  });
}
export async function pageReport() {
  const t = await tab(),
    origin = new URL(t.url).origin;
  const [result] = await chrome.scripting.executeScript({
    target: { tabId: t.id },
    func: inspectPage,
    args: [origin],
  });
  if (!result?.result) throw Error("The site changed. Try again.");
  const { since, ...data } = result.result;
  data.title = redact(data.title).replace(
    /https?:\/\/\S+|\S+@\S+|[\w-]{25,}/gi,
    "[hidden]",
  );
  data.devToolsFailures = await recentFailures(t.id, since);
  const current = await tab();
  if (current.id !== t.id || current.url !== t.url)
    throw Error("The active page changed. Try again.");
  return data;
}
export function asksAboutPage(text) {
  return (
    /\b(?:this|current|active|open|my)\s+(?:(?:current|active|open)\s+)?(?:web\s*site|web\s*page|site|page|tab)\b/i.test(
      text,
    ) ||
    /\b(?:analy[sz]e|inspect|audit|check|debug|scan)\s+(?:the\s+)?(?:website|webpage|page|site|tab)\b/i.test(
      text,
    )
  );
}
