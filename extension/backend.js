export async function api(path, body, method = body ? "POST" : "GET") {
  if (localStorage.localOnly) throw Error("Local-only mode is enabled");
  const response = await fetch(WEBSITE + "/api/" + path, {
    method,
    credentials: "include",
    cache: "no-store",
    redirect: "error",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw Error(
      "Service unavailable or sign-in required. Check Account in the extension.",
    );
  });
  if (response.status === 401)
    throw Error("Sign in under Account to use this tool.");
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Website request failed");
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
}
