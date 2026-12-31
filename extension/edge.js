// Injected in Chrome's isolated world. Keep this function self-contained.
export function mountEdge(key, preview = false) {
  const old = globalThis.__toolboxEdge;
  if (old?.key === key && old.host.isConnected) return;
  old?.remove();
  const host = document.createElement("div");
  for (const [property, value] of Object.entries({
    all: "initial",
    position: "fixed",
    top: "50%",
    right: "0",
    left: "auto",
    bottom: "auto",
    width: "52px",
    height: "40px",
    transform: "translateY(-50%)",
    "z-index": "2147483647",
    display: "block",
    visibility: "visible",
    opacity: "1",
    "pointer-events": "auto",
  }))
    host.style.setProperty(property, value, "important");
  const root = host.attachShadow({ mode: "closed" });
  const style = new CSSStyleSheet();
  style.replaceSync(
    [
      "button{border:0;display:flex;align-items:center;justify-content:center;gap:4px;color:white;width:100%;height:100%;border-radius:12px 0 0 12px;cursor:pointer;background:linear-gradient(135deg,#3730a3 0%,#4f46e5 58%,#6366f1 100%);box-shadow:-2px 6px 20px rgba(49,46,129,.36),inset 0 1px 0 rgba(255,255,255,.28);transition:transform .18s cubic-bezier(.22,1,.36,1),filter .18s;animation:slide .28s cubic-bezier(.22,1,.36,1) both}",
      "button:hover{filter:brightness(1.1);transform:scale(1.06);transform-origin:right}",
      "button:focus-visible{outline:3px solid #a5b4fc;outline-offset:2px}",
      "button:active{filter:brightness(.94)}",
      "@keyframes slide{from{translate:110% 0;opacity:.3}}",
      "@media(prefers-reduced-motion:reduce){button{transition:none;animation:none}}",
    ].join("\n"),
  );
  root.adoptedStyleSheets = [style];
  const button = document.createElement("button");
  button.title = "Reopen Developer Toolbox";
  button.setAttribute("aria-label", button.title);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 40 24");
  svg.setAttribute("width", "40");
  svg.setAttribute("height", "24");
  for (const [path, weight] of [
    ["M8 8l-4 4 4 4", 1.6],
    ["M22 7l-5 5 5 5m10-10 5 5-5 5M29 5l-4 14", 2.1],
  ]) {
    const p = document.createElementNS(svg.namespaceURI, "path");
    for (const [attr, value] of Object.entries({
      d: path,
      stroke: "currentColor",
      fill: "none",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "stroke-width": weight,
    }))
      p.setAttribute(attr, value);
    svg.append(p);
  }
  button.append(svg);
  root.append(button);
  document.documentElement.append(host);
  function remove() {
    host.remove();
    if (!preview && chrome.runtime?.id)
      chrome.runtime.onMessage.removeListener(changed);
    delete globalThis.__toolboxEdge;
  }
  function changed(message) {
    if (message.type === "remove-edge" && message.key === key) remove();
  }
  globalThis.__toolboxEdge = { host, key, remove };
  if (!preview) chrome.runtime.onMessage.addListener(changed);
  button.onclick = async (event) => {
    if (!event.isTrusted || button.disabled) return;
    button.disabled = true;
    if (preview) {
      remove();
      window.dispatchEvent(new Event("toolbox-restore"));
      return;
    }
    try {
      const result = await chrome.runtime.sendMessage({ type: "open-toolbox" });
      if (!result?.ok) throw Error();
      remove();
    } catch {
      button.disabled = false;
      button.title = "Click the Developer Toolbox toolbar icon to reopen";
    }
  };
}
