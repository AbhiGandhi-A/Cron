import { mountEdge } from "./edge.js";
import { tab, redact } from "./shared.js";
const panel = document.querySelector("#panel");
const keyFor = (id) => "minimized:" + id;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function animate(closing) {
  if (reduced()) return;
  return panel.animate(
    [
      { transform: "translateX(0)", opacity: 1 },
      { transform: "translateX(100%)", opacity: 0 },
    ],
    {
      duration: closing ? 195 : 265,
      direction: closing ? "normal" : "reverse",
      easing: "cubic-bezier(.35,0,.25,1)",
      fill: closing ? "forwards" : "none",
    },
  );
}
function inputs() {
  return [
    ...panel.querySelectorAll("main input, main textarea, main select"),
  ].filter((x) => !["file", "password", "hidden"].includes(x.type));
}
function safeText(value) {
  return value.length <= 250000 && redact(value) === value ? value : null;
}
export async function minimize({ installed, page, main, query, workspace }) {
  if (!installed) {
    await animate(true)?.finished;
    panel.hidden = true;
    mountEdge("preview", true);
    window.addEventListener(
      "toolbox-restore",
      () => {
        panel.getAnimations().forEach((a) => a.cancel());
        panel.hidden = false;
        animate(false);
        panel.querySelector('[aria-label="Minimize DevDock"]')?.focus();
      },
      { once: true },
    );
    return;
  }
  if (!chrome.sidePanel?.close)
    throw Error("Minimizing the panel requires Chrome 141 or newer.");
  const active = await tab();
  const key = keyFor(active.windowId);
  const remember =
    page && !["settings", "account", "privacy", "mail"].includes(page);
  const state = {
    tabId: active.id,
    workspace,
    page,
    query: safeText(query),
    scroll: main.scrollTop,
    fields: remember
      ? inputs().map((i) => [i.getAttribute("aria-label"), safeText(i.value)])
      : [],
    opened: [...main.querySelectorAll("details")].map((d) => d.open),
    result: ["json", "convert", "code"].includes(page)
      ? safeText(main.querySelector(".result > pre")?.textContent || "")
      : null,
  };
  await chrome.storage.session.set({ [key]: state });
  let animation;
  try {
    await chrome.scripting.executeScript({
      target: { tabId: active.id },
      func: mountEdge,
      args: [key],
    });
    animation = animate(true);
    await animation?.finished;
    await chrome.sidePanel.close({ windowId: active.windowId });
  } catch (err) {
    await chrome.storage.session.remove(key);
    throw err;
  } finally {
    animation?.cancel();
  }
}
export async function restore(win, workspace, navigate, main) {
  const key = keyFor(win.id);
  const state = (await chrome.storage.session.get(key))[key];
  if (!state) return;
  await chrome.storage.session.remove(key);
  if (state.workspace !== workspace) return;
  navigate(state.page, state.query || "");
  const fields = inputs();
  state.fields.forEach(([label, value], index) => {
    if (value != null && fields[index]?.getAttribute("aria-label") === label)
      fields[index].value = value;
  });
  main
    .querySelectorAll("details")
    .forEach((d, i) => (d.open = !!state.opened[i]));
  if (state.result)
    main.dispatchEvent(
      new CustomEvent("restore-output", { detail: state.result }),
    );
  main.scrollTop = state.scroll;
  animate(false);
}
