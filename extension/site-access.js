import { currentSite, sitePattern } from "./shared.js";

export function installSiteAccess({ el, btn, signal, toast }) {
  let current,
    epoch = 0;
  const card = el("section", "site-strip");
  const label = el("span");
  label.setAttribute("role", "status");
  const grant = btn(
    "Grant site access",
    async () => {
      // The permission prompt must run directly inside the button gesture.
      const target = current;
      if (!target) return;
      try {
        const allowed = await chrome.permissions.request({
          origins: [sitePattern(target)],
        });
        if (signal.aborted) return;
        await refresh();
        toast(
          allowed
            ? "Access saved for " + new URL(target.url).hostname
            : "Access declined. You can try again here.",
        );
      } catch (error) {
        if (!signal.aborted)
          toast(error.message || "Chrome could not grant access to this site.");
      }
    },
    "primary",
  );
  card.append(label, grant);
  card.hidden = true;
  async function refresh(force = false) {
    const version = ++epoch;
    try {
      const target = await currentSite();
      const granted = await chrome.permissions.contains({
        origins: [sitePattern(target)],
      });
      if (signal.aborted || version !== epoch) return;
      current = target;
      const { host, origin } = new URL(target.url);
      label.textContent = host;
      label.title = origin;
      card.classList.toggle("allowed", granted);
      card.hidden = false;
      grant.hidden = granted;
      grant.title = "Allow DevDock on " + origin + " across visits and tools";
      if (force && !granted) grant.focus();
    } catch (error) {
      if (signal.aborted || version !== epoch) return;
      current = null;
      card.hidden = true;
      if (force) toast(error.message);
    }
  }
  const changed = () => void refresh();
  const updated = (_id, change, t) => {
    if (t.active && (change.url || change.status === "complete")) changed();
  };
  for (const [event, listener] of [
    [chrome.tabs.onActivated, changed],
    [chrome.tabs.onUpdated, updated],
    [chrome.permissions.onAdded, changed],
    [chrome.permissions.onRemoved, changed],
  ]) {
    event.addListener(listener);
    signal.addEventListener("abort", () => event.removeListener(listener), {
      once: true,
    });
  }
  refresh.card = card;
  return refresh;
}
