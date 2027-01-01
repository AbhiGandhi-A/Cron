import { approve } from "./confirmations.js";
import { api, sessionAction, allowSessionRetry } from "./backend.js";

export function account({
  view,
  el,
  input,
  btn,
  go,
  installed,
  signal,
  register = false,
}) {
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
  const content = el("div", "stack account-content");
  view.append(
    status,
    content,
    btn(
      "Refresh session",
      () => {
        allowSessionRetry();
        go("account", register ? "register" : "");
      },
      "outline",
    ),
  );

  function form(register = false, address = "") {
    const name = input("Full name"),
      email = input("Email"),
      password = input("Password");
    email.type = "email";
    email.value = address;
    name.autocomplete = "name";
    const issue = el("p", "account-error");
    issue.setAttribute("role", "alert");
    issue.hidden = true;
    function invalid(field, message) {
      field.setAttribute("aria-invalid", "true");
      issue.textContent = message;
      issue.hidden = false;
      field.focus();
    }
    email.autocomplete = "username";
    password.type = "password";
    password.autocomplete = register ? "new-password" : "current-password";
    const submit = btn(
      register ? "Create account" : "Sign in",
      async () => {
        issue.hidden = true;
        for (const field of [name, email, password])
          field.removeAttribute("aria-invalid");
        const fullName = name.value.trim();
        const address = email.value.trim().toLowerCase();
        const secret = password.value;
        if (
          register &&
          (!fullName ||
            fullName.length > 100 ||
            /[\u0000-\u001F\u007F]/u.test(fullName))
        )
          return invalid(
            name,
            "Enter a name between 1 and 100 characters without control characters.",
          );
        if (
          address.length > 255 ||
          !/^(?!\.)(?!.*\.\.)[a-z0-9_'+.\-]*[a-z0-9_+\-]@(?:[a-z0-9][a-z0-9\-]*\.)+[a-z]{2,}$/i.test(
            address,
          )
        )
          return invalid(
            email,
            "Enter a valid email address, such as name@example.com.",
          );
        if (register && (secret.length < 12 || secret.length > 128))
          return invalid(
            password,
            "Use 12 to 128 characters for your password.",
          );
        if (!secret || secret.length > 128)
          return invalid(
            password,
            "Enter your password (up to 128 characters).",
          );
        password.value = "";
        toggle.disabled = true;
        let created = false;
        try {
          if (register) {
            await api("auth/register", {
              name: fullName,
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
          await refresh(true, address);
        } catch (error) {
          if (signal.aborted) return;
          if (
            created ||
            (register && /email already registered/i.test(error.message))
          ) {
            form(false, address);
            status.textContent = created
              ? "Account created. Sign in to continue."
              : "This email is already registered. Sign in with your existing password.";
          } else {
            issue.textContent = error.message;
            issue.hidden = false;
          }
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
        form(!register, email.value.trim());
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
      ...(register
        ? [el("small", "", "Password must be 12 to 128 characters.")]
        : []),
      issue,
      submit,
      toggle,
    );
  }
  async function refresh(afterLogin = false, address = "") {
    const session = await api("auth/session");
    if (signal.aborted) return;
    if (!session.user) {
      status.textContent = afterLogin
        ? "Session unavailable. Check Chrome cookie and site access settings."
        : register
          ? "Create your DevDock account"
          : "Guest mode";
      form(!afterLogin && register, address);
      return;
    }
    const { name, email } = session.user;
    status.replaceChildren();
    if (name?.trim()) status.append(el("strong", "profile-name", name.trim()));
    status.append(el("span", "", "Signed in as " + (email || name)));
    content.replaceChildren(
      btn("API Tester", () => go("api"), "outline"),
      btn("Webhooks & Mock APIs", () => go("hooks"), "outline"),
      btn("Issues & Debugging", () => go("issues"), "outline"),
      btn(
        "Sign out",
        async () => {
          if (
            !approve(
              "sign-out",
              "Sign out of the shared website and extension session?",
            )
          )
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
