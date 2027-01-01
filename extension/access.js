import { createElement, LockKeyhole } from "lucide";
import { api, allowSessionRetry } from "./backend.js";

// Render only inert controls behind the card. Never load account data for a preview.
export function lockedFeature({ el, btn, go }, title, preview, description) {
  const shell = el("div", "locked-feature");
  const background = preview || el("div", "stack");
  if (!preview) {
    for (const text of ["", "", "", ""])
      background.append(el("div", "preview-line", text));
  }
  background.inert = true;
  background.setAttribute("aria-hidden", "true");
  background.classList.add("locked-preview");
  const card = el("section", "access-card");
  card.setAttribute("aria-label", title + " access");
  const badge = el("span", "access-lock");
  badge.append(createElement(LockKeyhole));
  const actions = el("div", "access-actions");
  actions.append(
    btn("Sign in", () => go("account"), "primary"),
    btn("Sign up", () => go("account", "register"), "outline"),
  );
  card.append(
    badge,
    el("strong", "", title),
    el(
      "p",
      "",
      description || "Sign in or create an account to use this tool.",
    ),
    actions,
  );
  shell.append(background, card);
  return shell;
}

export async function accountFeature(c, title, render) {
  const slot = c.el("div", "stack");
  c.add(slot);
  const check = async () => {
    if (localStorage.localOnly) {
      slot.replaceChildren(
        c.p("Local-only mode is enabled."),
        c.button("Privacy", () => c.go("privacy")),
      );
      return;
    }
    slot.replaceChildren(c.p("Checking account…"));
    try {
      const session = await api("auth/session");
      if (c.signal.aborted) return;
      const controls = c.el("div", "stack");
      render({ ...c, add: (...nodes) => controls.append(...nodes) });
      slot.replaceChildren(
        session?.user ? controls : lockedFeature(c, title, controls),
      );
    } catch (error) {
      if (!c.signal.aborted)
        slot.replaceChildren(
          c.p(error.message),
          c.button("Retry", () => {
            allowSessionRetry();
            return check();
          }),
        );
    }
  };
  await check();
}
