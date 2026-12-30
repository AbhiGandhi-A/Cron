chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
chrome.runtime.onInstalled.addListener(() => {
  for (const [id, title] of [
    ["json", "Format selected JSON"],
    ["convert", "Convert selected text"],
  ]) {
    chrome.contextMenus.create({ id, title, contexts: ["selection"] });
  }
});
chrome.contextMenus.onClicked.addListener(
  async ({ menuItemId, selectionText }, tab) => {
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

import {checkWatches} from './alerts.js'
chrome.alarms.onAlarm.addListener(alarm=>{
 if(alarm.name==='inbox-watch')return checkWatches(chrome,WEBSITE)
})
