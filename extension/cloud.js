import { approve } from "./confirmations.js";
import { db, redact, json, remote, http, download } from "./shared.js";
export function cloudControls({
  view,
  space,
  btn,
  input,
  el,
  installed,
  toast,
  state,
  save,
  go,
  find,
}) {
  const { load, store } = db(space);
  const box = el("details"),
    content = el("section", "stack");
  box.append(el("summary", "", "Sharing, sync & backup"), content);
  view.append(box);
  const action = (label, fn) => btn(label, fn, "outline");
  if (installed) {
    content.append(
      action("Sync theme & favorites to Chrome", async () => {
        remote();
        await chrome.storage.sync.set({
          toolbox: { dark: state.dark, favorites: space.favorites },
        });
        toast("Synced");
      }),
      action("Restore Chrome preferences", async () => {
        remote();
        const { toolbox } = await chrome.storage.sync.get("toolbox");
        if (!toolbox) throw Error("No synced settings");
        space.favorites = toolbox.favorites.filter(find);
        state.dark = toolbox.dark;
        save();
        location.reload();
      }),
    );
  }
  const origin = input(
    "Extension Vercel URL",
    installed ? "" : location.origin,
  );
  const secret = input("Personal upload token");
  secret.type = "password";
  const text = el("textarea");
  text.placeholder = "Review text before sharing";
  const file = input("File up to 1 MiB");
  file.type = "file";
  const hours = el("select");
  for (const n of [1, 24, 168, 720]) hours.add(new Option(n + " hours", n));
  const link = input("Share URL");
  link.readOnly = false;
  const snapshot = async () => ({
    name: space.name,
    notes: space.notes,
    favorites: space.favorites,
    collection: await load("collection"),
    snippets: await load("snippets"),
    templates: await load("templates"),
    tasks: await load("tasks"),
    bookmarks: await load("bookmarks"),
    environments: await load("environments"),
    profiles: await load("profiles"),
  });
  const preview = (fn) => async () => {
    file.value = "";
    const value = redact(await fn());
    text.value = typeof value === "string" ? value : json(value);
  };
  async function endpoint() {
    remote();
    const u = http(origin.value);
    if (u.protocol !== "https:")
      throw Error("Use the HTTPS extension deployment.");
    if (
      installed &&
      !(await chrome.permissions.request({ origins: [u.origin + "/*"] }))
    )
      throw Error("Host permission declined");
    return u.origin + "/api/share";
  }
  async function send(remove) {
    const url = await endpoint();
    if (!secret.value)
      throw Error("Enter your personal deployment upload token.");
    const target = new URL(remove ? link.value : url);
    if (
      remove &&
      (target.origin !== new URL(url).origin ||
        target.pathname !== "/api/share")
    )
      throw Error("Invalid share URL");
    const data = file.files[0] || new Blob([text.value]);
    if (!remove && (data.size > 1048576 || !data.size))
      throw Error("Choose 1 byte to 1 MiB.");
    if (!remove && !file.files.length && redact(text.value) !== text.value) {
      text.value = redact(text.value);
      throw Error("Possible secrets masked. Review and try again.");
    }
    if (
      !approve(
        remove ? "revoke" : file.files.length ? "share-file" : "share-text",
        (remove ? "Revoke link at " : "Send to ") +
          url +
          (remove
            ? ""
            : "? Anyone with the link can download this. Files are not redacted."),
        url,
        remove,
      )
    )
      return;
    const encoded = remove
      ? ""
      : await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result.split(",")[1]);
          r.onerror = reject;
          r.readAsDataURL(data);
        });
    const res = await fetch(remove ? target : url, {
      method: remove ? "DELETE" : "POST",
      redirect: "error",
      credentials: "omit",
      headers: {
        Authorization: "Bearer " + secret.value,
        "Content-Type": "application/json",
      },
      body: remove ? undefined : json({ data: encoded, hours: +hours.value }),
    });
    if (!res.ok) throw Error("Sharing unavailable (" + res.status + ")");
    if (remove) {
      link.value = "";
      toast("Link revoked");
    } else link.value = url + "?id=" + (await res.json()).id;
  }
  content.append(
    el(
      "p",
      "",
      "Optional personal deployment. Use a private Blob store. Links expire, but stored bytes remain until removed. Never share credentials.",
    ),
    origin,
    secret,
    action(
      "Prepare notes",
      preview(() => space.notes),
    ),
    action(
      "Prepare API collection",
      preview(() => load("collection")),
    ),
    action("Prepare workspace backup", preview(snapshot)),
    action("Download workspace backup", async () =>
      download("workspace.json", redact(await snapshot())),
    ),
    action(
      "Prepare snippets",
      preview(() => load("snippets")),
    ),
    action(
      "Prepare API docs",
      preview(async () =>
        (await load("collection"))
          .map((x) => "## " + x.name + "\n" + x.method + " " + x.url)
          .join("\n\n"),
      ),
    ),
    text,
    action("Save as local API template", async () => {
      const item = JSON.parse(text.value);
      if (!item.method || !item.url)
        throw Error("Enter a request object with method and url.");
      await store("templates", [redact(item), ...(await load("templates"))]);
      toast("Saved");
    }),
    action(
      "Prepare templates",
      preview(() => load("templates")),
    ),
    file,
    hours,
    action("Share file or text", () => send(false)),
    link,
    action("Copy share URL", async () => {
      await navigator.clipboard.writeText(link.value);
      toast("Copied");
    }),
    action("Revoke link", () => send(true)),
    action("Import API templates from text", async () => {
      const data = JSON.parse(text.value);
      if (
        !Array.isArray(data) ||
        !data.every(
          (r) => typeof r?.method === "string" && typeof r.url === "string",
        )
      )
        throw Error("Expected an array of request templates.");
      await store("templates", [...redact(data), ...(await load("templates"))]);
      toast("Imported");
    }),
    action("Restore workspace from downloaded file", async () => {
      if (!file.files[0]) throw Error("Choose a workspace file first.");
      const data = JSON.parse(await file.files[0].text());
      if (!data || typeof data !== "object") throw Error("Invalid backup");
      for (const key of ["bookmarks", "environments", "profiles"])
        if (!Object.hasOwn(data, key)) data[key] = [];
      if (
        !Array.isArray(data.bookmarks) ||
        !data.bookmarks.every((x) => typeof x === "string" && http(x)) ||
        !Array.isArray(data.environments) ||
        !data.environments.every(
          (x) =>
            typeof x?.name === "string" && x.vars && typeof x.vars === "object",
        ) ||
        !Array.isArray(data.profiles) ||
        !data.profiles.every(
          (x) =>
            typeof x?.name === "string" &&
            Array.isArray(x.data) &&
            typeof x.template === "string",
        )
      )
        throw Error("Invalid workspace contents");
      if (
        typeof data.notes !== "string" ||
        !["snippets", "collection", "templates", "tasks"].every((k) =>
          Array.isArray(data[k]),
        )
      )
        throw Error("Invalid backup");
      if (
        !data.tasks.every((x) => typeof x === "string") ||
        !data.snippets.every(
          (x) => typeof x?.name === "string" && typeof x?.text === "string",
        ) ||
        ![...data.collection, ...data.templates].every(
          (x) => typeof x?.method === "string" && typeof x?.url === "string",
        )
      )
        throw Error("Invalid workspace records");
      if (
        !approve(
          "restore-backup",
          "Replace saved workspace data with this backup? Request history and AI conversations stay on this device.",
          "",
          true,
        )
      )
        return;
      space.notes = data.notes;
      if (Array.isArray(data.favorites))
        space.favorites = data.favorites.filter(find);
      save();
      for (const k of [
        "snippets",
        "collection",
        "templates",
        "tasks",
        "environments",
        "profiles",
        "bookmarks",
      ])
        await store(k, redact(data[k]));
      go("");
    }),
  );
}
