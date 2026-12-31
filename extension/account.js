import { api, sessionAction } from "./backend.js";

export function account({ view, el, input, btn, go, installed, signal }) {
  if (!installed || localStorage.localOnly) {
    view.append(
      el(
        "p",
        "",
        installed
          ? "Disable local-only mode in Privacy to access your account."
          : "Install the extension to sign in or create an account.",
      ),
    );
    return;
  }
  const status = el("p", "", "Checking session…");
  status.setAttribute("role", "status");
  const content = el("div", "stack");
  view.append(
    status,
    content,
    btn("Refresh session", () => go("account"), "outline"),
  );

  function form(register = false) {
    const name = input("Full name"),
      email = input("Email"),
      password = input("Password");
    email.type = "email";
    email.autocomplete = "username";
    password.type = "password";
    password.autocomplete = register ? "new-password" : "current-password";
    const submit = btn(
      register ? "Create account" : "Sign in",
      async () => {
        if (!email.value || !email.checkValidity() || !password.value)
          throw Error("Enter a valid email and password.");
        const address = email.value.trim();
        const secret = password.value;
        password.value = "";
        toggle.disabled = true;
        let created = false;
        try {
          if (register) {
            await api("auth/register", {
              name: name.value.trim(),
              email: address,
              password: secret,
            });
            created = true;
          }
          if (signal.aborted) return;
          await sessionAction("callback/credentials", {
            email: address,
            password: secret,
          });
          if (!signal.aborted) await refresh(true);
        } catch (error) {
          if (created) form();
          status.textContent = created
            ? "Account created. Sign in to continue."
            : error.message;
        } finally {
          toggle.disabled = false;
        }
      },
      "primary",
    );
    const toggle = btn(
      register ? "Back to sign in" : "Create account",
      () => {
        status.textContent = register
          ? "Sign in"
          : "Use at least 12 characters for your password.";
        form(!register);
      },
      "outline",
    );
    password.onkeydown = (event) => {
      if (event.key === "Enter") submit.click();
    };
    content.replaceChildren(
      ...(register ? [name] : []),
      email,
      password,
      submit,
      toggle,
    );
  }
  async function refresh(afterLogin = false) {
    const session = await api("auth/session");
    if (signal.aborted) return;
    if (!session.user) {
      status.textContent = afterLogin
        ? "Session unavailable. Check Chrome cookie and site access settings."
        : "Guest mode";
      form();
      return;
    }
    status.textContent =
      "Signed in as " + (session.user.email || session.user.name);
    content.replaceChildren(
      btn("API Tester", () => go("api"), "outline"),
      btn("Webhooks & Mock APIs", () => go("hooks"), "outline"),
      btn("Issues & Debugging", () => go("issues"), "outline"),
      btn(
        "Sign out",
        async () => {
          if (!confirm("Sign out of the shared website and extension session?"))
            return;
          await sessionAction("signout");
          if (!signal.aborted) go("account");
        },
        "outline",
      ),
    );
  }
  refresh().catch((error) => {
    status.textContent = error.message;
  });
}
