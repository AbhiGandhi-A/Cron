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
      "Website unavailable or sign-in required. Open the website link and try again.",
    );
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Website request failed");
  return data;
}
