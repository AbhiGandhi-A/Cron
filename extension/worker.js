chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "grant-tab",
    title: "Allow DevDock on this tab",
    contexts: ["page"],
    documentUrlPatterns: ["https://*/*", "http://*/*"],
  });
  for (const [id, title] of [
    ["json", "Format selected JSON"],
    ["convert", "Convert selected text"],
  ]) {
    chrome.contextMenus.create({ id, title, contexts: ["selection"] });
  }
});
chrome.contextMenus.onClicked.addListener(
  async ({ menuItemId, selectionText }, tab) => {
    if (menuItemId === "grant-tab" && tab) {
      // A user-invoked context menu action grants Chrome's temporary activeTab permission.
      await chrome.sidePanel.open({ windowId: tab.windowId });
      chrome.runtime
        .sendMessage({ type: "tab-granted", windowId: tab.windowId })
        .catch(() => {});
      return;
    }
    if (!selectionText || !tab) return;
    const opening = chrome.sidePanel.open({ windowId: tab.windowId });
    await chrome.storage.session.set({
      ["selection" + tab.windowId]: {
        id: menuItemId,
        value: selectionText.slice(0, 100000),
      },
    });
    await opening;
  },
);

import { checkWatches } from "./alerts.js";
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "inbox-watch") return checkWatches(chrome, WEBSITE);
});

// Open synchronously in the user gesture from the edge button.
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (
    message.type !== "open-toolbox" ||
    sender.id !== chrome.runtime.id ||
    !sender.tab ||
    sender.frameId !== 0
  )
    return;
  chrome.sidePanel.open({ windowId: sender.tab.windowId }).then(
    () => reply({ ok: true }),
    () => reply({ ok: false }),
  );
  return true;
});
chrome.tabs.onRemoved.addListener(async (tabId, { windowId }) => {
  const key = "minimized:" + windowId;
  if ((await chrome.storage.session.get(key))[key]?.tabId === tabId)
    await chrome.storage.session.remove(key);
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "session") return;
  for (const [key, { oldValue }] of Object.entries(changes)) {
    if (key.startsWith("minimized:") && oldValue?.tabId != null) {
      chrome.tabs
        .sendMessage(oldValue.tabId, { type: "remove-edge", key })
        .catch(() => {});
    }
  }
});
