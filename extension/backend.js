// Generated records can retain the deployment origin used when they were created.
export function publicApiUrl(value) {
  if (typeof value !== "string") return value;
  return value.replace(
    /^https:\/\/(?:cronjobs\.site|cron-job-free\.vercel\.app)(?=\/api\/public\/api_[a-f0-9]{32}(?:[/?#]|$))/i,
    "https://cronjobfree.vercel.app",
  );
}

export class SignInRequired extends Error {
  constructor() {
    super("Sign in under Account to use this tool.");
  }
}

// Share only a pending session check. Never persist profile details in tool storage.
let pendingSession,
  retryAfter = 0,
  lastFailure,
  onUser = () => {};
export function observeUser(listener) {
  onUser = listener;
}
export function allowSessionRetry() {
  retryAfter = 0;
  lastFailure = undefined;
}
export function resetSession() {
  allowSessionRetry();
  pendingSession = undefined;
  onUser(null);
}
function session() {
  if (Date.now() < retryAfter && lastFailure) throw lastFailure;
  if (!pendingSession) {
    const pending = request("auth/session")
      .then((data) => {
        if (pendingSession !== pending || localStorage.localOnly) return {};
        onUser(data?.user || null);
        return data || {};
      })
      .catch((error) => {
        if (pendingSession === pending) {
          lastFailure = error;
          retryAfter = Date.now() + 30000;
        }
        throw error;
      })
      .finally(() => {
        if (pendingSession === pending) pendingSession = undefined;
      });
    pendingSession = pending;
  }
  return pendingSession;
}
export async function api(path, body, method = body ? "POST" : "GET") {
  if (localStorage.localOnly) throw Error("Local-only mode is enabled");
  if (path === "auth/session") return session();
  return request(path, body, method);
}
async function request(path, body, method = "GET") {
  if (localStorage.localOnly) throw Error("Local-only mode is enabled");
  const protectedRoute = !/^(auth|guest-mail)(\/|\?|$)/.test(path);
  if (protectedRoute && !(await api("auth/session"))?.user) {
    throw new SignInRequired();
  }
  const signal =
    path === "auth/session" ? AbortSignal.timeout(10000) : undefined;
  const response = await fetch(WEBSITE + "/api/" + path, {
    signal,
    method,
    credentials: "include",
    cache: "no-store",
    redirect: "manual",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    if (signal?.aborted)
      throw Error(
        "Session check timed out. Check your connection, then select Refresh session in Account.",
      );
    throw Error(
      "Cannot connect to " +
        new URL(WEBSITE).host +
        ". Open the site in Chrome to check for network or certificate errors. Do not bypass security warnings.",
    );
  });
  // A session can expire between the check and the protected request.
  // Never forward a request body to a login page.
  const redirected =
    response.type === "opaqueredirect" ||
    (response.status >= 300 && response.status < 400);
  if (protectedRoute && (redirected || response.status === 401)) {
    resetSession();
    throw new SignInRequired();
  }
  if (redirected)
    throw Error("Unexpected website redirect. Check the configured site.");
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw Error("Unexpected website response (HTTP " + response.status + ").");
  const data = await response.json().catch((error) => {
    if (signal?.aborted)
      throw Error(
        "Session check timed out. Check your connection, then select Refresh session in Account.",
      );
    throw error;
  });
  if (!response.ok) throw Error(data.error || "Website request failed");
  if (/^(generated-apis|ai\/create-api)(?:[/?]|$)/.test(path)) {
    for (const item of [data, data?.api, ...(data?.apis || [])]) {
      if (item?.publicUrl) item.publicUrl = publicApiUrl(item.publicUrl);
    }
  }
  return data;
}

export async function sessionAction(action, fields = {}) {
  const { csrfToken } = await api("auth/csrf");
  if (!csrfToken) throw Error("Session verification failed.");
  const response = await fetch(WEBSITE + "/api/auth/" + action, {
    method: "POST",
    credentials: "include",
    redirect: "error",
    cache: "no-store",
    body: new URLSearchParams({ ...fields, csrfToken, json: "true" }),
  });
  const data = await response.json();
  if (
    !response.ok ||
    !data.url ||
    new URL(data.url, WEBSITE).searchParams.has("error")
  )
    throw Error("Authentication failed. Check your details and try again.");
  allowSessionRetry();
  pendingSession = undefined;
  if (action === "signout") resetSession();
}
