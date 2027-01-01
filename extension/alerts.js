import { approve } from "./confirmations.js";
// Watches are session-only, explicitly enabled and limited to one target of each kind.
export const watchKey = (kind) => "watch:" + kind;
export async function checkWatches(browser, origin, now = Date.now()) {
  const storage = browser.storage.session;
  const keys = ["guest-mail", "temp-mail", "webhook"].map(watchKey);
  const entries = Object.entries(await storage.get(keys));
  if (!entries.length) {
    await browser.alarms.clear("inbox-watch");
    return;
  }
  const allowed = await browser.permissions.contains({
    permissions: ["notifications"],
  });
  for (const [key, watch] of entries) {
    const stillCurrent = async () =>
      (await storage.get(key))[key]?.id === watch.id;
    const remove = async () => {
      if (await stillCurrent()) await storage.remove(key);
    };
    if (!allowed || watch.until <= now) {
      await remove();
      continue;
    }
    if (watch.next > now) continue;
    const webhook = key === watchKey("webhook");
    const path = webhook
      ? "test-urls/" + encodeURIComponent(watch.endpoint) + "/requests"
      : key.slice(6) +
        "/messages?" +
        new URLSearchParams({ ...watch.credentials, limit: "100" });
    try {
      const response = await fetch(origin + "/api/" + path, {
        credentials: "include",
        cache: "no-store",
        redirect: "manual",
        signal: AbortSignal.timeout(15000),
      });
      if (
        response.type === "opaqueredirect" ||
        [401, 403, 404].includes(response.status)
      ) {
        await remove();
        continue;
      }
      if (!response.ok) throw Error();
      const result = await response.json();
      const ids = (webhook ? result.requests : result.messages).map(
        (r) => r._id || r.id,
      );
      if (!(await stillCurrent())) continue;
      if (ids.some((id) => !watch.ids.includes(id)))
        await browser.notifications.create({
          type: "basic",
          title: "DevDock",
          message: webhook ? "New webhook request" : "New temporary email",
          iconUrl: "icon.png",
        });
      if (await stillCurrent())
        await storage.set({ [key]: { ...watch, ids, next: 0, failures: 0 } });
    } catch {
      if (!(await stillCurrent())) continue;
      const failures = (watch.failures || 0) + 1;
      if (failures >= 5) await remove();
      else
        await storage.set({
          [key]: { ...watch, failures, next: now + 60000 * 2 ** failures },
        });
    }
  }
}
export function watchButton(c, kind, snapshot) {
  const key = watchKey(kind);
  const refresh = async () => {
    const current = (await chrome.storage.session.get(key))[key];
    control.textContent = current
      ? "Stop " + kind + " alerts"
      : "Enable " + kind + " alerts";
  };
  const control = c.button("Enable " + kind + " alerts", async () => {
    if (localStorage.localOnly) throw Error("Local-only mode is enabled");
    if (control.textContent.startsWith("Stop")) {
      await chrome.storage.session.remove(key);
      await refresh();
      return;
    }
    if (!(await chrome.permissions.request({ permissions: ["notifications"] })))
      throw Error("Allow notifications to enable alerts.");
    const current = snapshot();
    if (!current?.ids) throw Error("Load the inbox first.");
    if (
      !approve(
        "alerts:" + kind,
        "Check once per minute for up to 24 hours, including while the panel is closed? Chrome keeps the mailbox credentials and item IDs in session memory.",
      )
    )
      return;
    await chrome.storage.session.set({
      [key]: {
        ...current,
        id: crypto.randomUUID(),
        until: Math.min(Date.now() + 86400000, current.until || Infinity),
      },
    });
    await chrome.alarms.create("inbox-watch", { periodInMinutes: 1 });
    await refresh();
  });
  refresh();
  return control;
}
