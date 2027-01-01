import { tab, SiteAccessRequired } from "./shared.js";

export function installSiteAccess({ main, el, btn, signal, toast }) {
  const card = el("section", "stack site-access");
  const status = el("p");
  status.setAttribute("role", "status");
  let current,
    epoch = 0;
  const request = btn(
    "Grant site access",
    async () => {
      const id = current;
      try {
        await chrome.permissions.addHostAccessRequest({ tabId: id });
        if (current === id)
          status.textContent =
            "Approve DevDock in Chrome’s Extensions menu beside the address bar. Chrome will remember this site. If no request appears, use the right-click option below.";
      } catch {
        status.textContent =
          "Chrome couldn’t show the request. Right-click a blank area of the website and choose Allow DevDock on this tab.";
      }
    },
    "primary",
  );
  const check = btn("Check access", () => refresh(true, true), "outline");
  const hint = el(
    "p",
    "",
    "For temporary access, right-click a blank part of the page and choose “Allow DevDock on this tab”. Chrome internal pages and the Chrome Web Store cannot be inspected.",
  );
  async function refresh(scroll = false, manual = false) {
    const version = ++epoch;
    try {
      await tab();
      if (signal.aborted || epoch !== version) return;
      if (card.isConnected || manual)
        toast("Site access available. Choose your tool again.");
      card.remove();
      current = undefined;
    } catch (error) {
      if (signal.aborted || epoch !== version) return;
      const grantable = error instanceof SiteAccessRequired;
      current = error.tabId;
      status.textContent = grantable
        ? "Allow DevDock to inspect the current website. Switch sites to change the target."
        : error.message;
      request.hidden = !grantable || !chrome.permissions.addHostAccessRequest;
      hint.hidden = !grantable;
      card.replaceChildren(
        el("strong", "", "Page access"),
        status,
        request,
        hint,
        check,
      );
      if (!card.isConnected) main.firstElementChild.after(card);
      if (scroll) main.scrollTop = 0;
    }
  }
  const changed = () => {
    void refresh();
  };
  const updated = (id, change, t) => {
    if (t.active && change.status === "complete") changed();
  };
  const message = (m) => {
    if (m.type === "tab-granted") changed();
  };
  for (const [event, cb] of [
    [chrome.tabs.onActivated, changed],
    [chrome.tabs.onUpdated, updated],
    [chrome.permissions.onAdded, changed],
    [chrome.permissions.onRemoved, changed],
    [chrome.runtime.onMessage, message],
  ]) {
    event.addListener(cb);
    signal.addEventListener("abort", () => event.removeListener(cb), {
      once: true,
    });
  }
  return refresh;
}
