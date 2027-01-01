import { installHelp } from "./help.js";
import {
  resetApprovals,
  toggleChanges,
  rememberChanges,
} from "./confirmations.js";
import { lockedFeature } from "./access.js";
import {
  SignInRequired,
  api,
  observeUser,
  resetSession,
  allowSessionRetry,
} from "./backend.js";
import { account } from "./account.js";
import { minimize, restore } from "./minimize.js";
import {
  createElement,
  CodeXml,
  Sun,
  Moon,
  Settings,
  Search,
  Mail,
  ArrowRightLeft,
  Braces,
  Activity,
  Terminal,
  Webhook,
  Bug,
  Database,
  MousePointer2,
  Layers,
  ShieldCheck,
  Sparkles,
  ChevronRight,
  ChevronDown,
  UserRound,
  ArrowLeft,
  Star,
  Clock,
  Download,
} from "lucide";
import { installSiteAccess } from "./site-access.js";
import { SiteAccessRequired, clearDB, prune, db } from "./shared.js";
import { cloudControls } from "./cloud.js";
let controller, siteAccess;
import { renderTool } from "./tools.js";

const tools = [
  [
    "mail",
    "Temporary Email",
    Mail,
    "Temp Mail",
    "inbox otp verification autofill disposable",
  ],
  [
    "api",
    "API Tester",
    ArrowRightLeft,
    null,
    "request http rest graphql curl websocket postman openapi localhost collections assertions sse",
  ],
  [
    "network",
    "Network Inspector",
    Activity,
    "Network",
    "resources performance xhr fetch waterfall console har errors",
  ],
  [
    "console",
    "Live Console",
    Terminal,
    "Console",
    "errors javascript exceptions groq logs debug",
  ],
  ["hooks", "Webhooks & Mock APIs", Webhook, "Webhooks", "test urls generator"],
  ["issues", "Issues & Debugging", Bug, "Issues", "errors"],
  [
    "json",
    "JSON Studio",
    Braces,
    null,
    "format validate minify typescript schema java python dart csv yaml xml zod jsonpath compare repair tree",
  ],
  [
    "convert",
    "Converters",
    ArrowRightLeft,
    null,
    "url base64 hash sha timestamp regex jwt user agent color unicode unit qr uuid password",
  ],
  [
    "data",
    "Test Data & Autofill",
    Database,
    "Test Data",
    "fake sql seed form profiles products uuid password",
  ],
  [
    "code",
    "Code & Snippets",
    CodeXml,
    "Snippets",
    "notes markdown sql formatter csv reference clipboard calculator git tasks",
  ],
  [
    "frontend",
    "Frontend Inspector",
    MousePointer2,
    "Inspector",
    "fonts colors css selector svg grid xpath gradient flex tailwind",
  ],
  [
    "storage",
    "Browser Storage",
    Layers,
    "Storage",
    "local session cookies indexeddb cache bookmark tabs",
  ],
  [
    "quality",
    "Website Quality",
    ShieldCheck,
    "Quality",
    "seo headings images accessibility alt contrast pwa robots sitemap performance",
  ],
  [
    "ai",
    "AI Assistant",
    Sparkles,
    "AI Assistant",
    "groq chat explain code test",
  ],
];
const descriptions = {
  console: "Watch page errors & get Groq suggestions",
  mail: "Disposable inbox, OTP codes & autofill",
  api: "REST, GraphQL, cURL, Postman & OpenAPI",
  network: "Capture requests, timings & HAR export",
  hooks: "Inspect incoming events & mock endpoints",
  issues: "Review failures, notes & retry configs",
  json: "Format, repair, diff & generate types",
  convert: "Base64, URL, JWT, hash, QR & regex",
  data: "Fake records, profiles & SQL/CSV export",
  code: "Snippets, Markdown, formatter & tasks",
  frontend: "Inspect styles, assets, CSS & layout",
  storage: "Cookies, storage, caches & page tabs",
  quality: "SEO, axe audit, contrast & Web Vitals",
  ai: "Explain code, debug issues & create APIs",
};
function iconBadge(id, image, size = "") {
  const wrap = el("span", "tool-icon" + (size ? " " + size : ""));
  wrap.dataset.tool = id;
  wrap.setAttribute("aria-hidden", "true");
  wrap.append(icon(image));
  return wrap;
}
const titles = {
  settings: "Settings",
  privacy: "Privacy",
  workspace: "Workspaces",
  account: "Account",
};
const find = (id) => tools.find((t) => t[0] === id);
const fresh = () => ({
  favorites: ["mail", "api", "json", "network"],
  recent: [],
  notes: "",
});
const key = "toolbox.v1";
let state = JSON.parse(localStorage.getItem(key) || "null") || {
  dark: false,
  history: true,
  active: 0,
  spaces: [{ name: "Workspace", ...fresh() }],
};
prune(state.history).catch(() => toast("History cleanup unavailable"));
const space = () => state.spaces[state.active];
const header = document.querySelector("header"),
  main = document.querySelector("main");
const footer = document.querySelector("footer"),
  notice = document.querySelector("#notice");
const installed = !!globalThis.chrome?.runtime?.id;
let page = "",
  query = "",
  cursor = 0,
  visible = [],
  timer;
function save() {
  localStorage.setItem(key, JSON.stringify(state));
}
function toast(message) {
  notice.textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => (notice.textContent = ""), 3500);
}
function el(tag, cls = "", text = "") {
  const n = document.createElement(tag);
  n.className = cls;
  n.textContent = text;
  return n;
}
function icon(node) {
  return createElement(node);
}
function btn(label, action, cls = "", image) {
  const b = el("button", cls, label);
  if (image) b.prepend(icon(image));
  b.onclick = async () => {
    b.disabled = true;
    try {
      await action();
    } catch (e) {
      if (e instanceof SiteAccessRequired && b.isConnected) {
        siteAccess ??= installSiteAccess({
          header,
          el,
          btn,
          signal: controller.signal,
          toast,
        });
        if (!siteAccess.card.isConnected) header.append(siteAccess.card);
        await siteAccess(true);
      } else if (e instanceof SignInRequired && b.isConnected) {
        if (!main.querySelector(".signin-required")) {
          const prompt = lockedFeature({ el, btn, go }, "Sign in required");
          prompt.classList.add("signin-required");
          main.prepend(prompt);
        }
        main.scrollTop = 0;
      } else toast(e.message || "This operation could not be completed.");
    } finally {
      b.disabled = false;
    }
  };
  return b;
}
function symbol(image, label, action) {
  const b = btn("", action, "", image);
  b.title = label;
  b.setAttribute("aria-label", label);
  return b;
}
function input(placeholder, value = "") {
  const i = el("input");
  i.placeholder = placeholder;
  i.value = value;
  i.setAttribute("aria-label", placeholder);
  return i;
}
function bar(...nodes) {
  const n = el("div", "bar");
  n.append(...nodes);
  return n;
}
function settings() {
  return symbol(Settings, "Settings", () => go("settings"));
}
function renderHeader() {
  const toggle = symbol(state.dark ? Moon : Sun, "Switch theme", () => {
    state.dark = !state.dark;
    save();
    theme();
    renderHeader();
  });
  toggle.className = "switch";
  toggle.append(el("span"));
  const brand = symbol(CodeXml, "Home", () => go(""));
  brand.className = "brand";
  const collapse = symbol(ChevronDown, "Minimize DevDock", () =>
    minimize({ installed, page, main, query, workspace: space().name }),
  );
  collapse.className = "collapse";
  header.replaceChildren(
    bar(brand, el("h1", "", "DevDock"), toggle, collapse, settings()),
  );
  if (installed && siteAccess) header.append(siteAccess.card);
  if (page) return;
  const search = el("label", "search"),
    field = input("Search tools...", query);
  field.type = "search";
  field.oninput = () => {
    query = field.value;
    cursor = 0;
    home();
  };
  search.append(
    icon(Search),
    field,
    el("kbd", "", navigator.platform.includes("Mac") ? "⌘ K" : "Ctrl K"),
  );
  header.append(search);
}
function theme() {
  document.documentElement.classList.toggle("dark", state.dark);
}
let profile;
function updateAccountLabel() {
  const button = footer.querySelector(".account");
  if (!button) return;
  const label = button.querySelector("span");
  const display = profile?.name?.trim() || profile?.email;
  const text = localStorage.localOnly
    ? "Local only"
    : display ||
      (profile === null || !installed ? "Account / Sign in" : "Account");
  const animate = !!label.textContent;
  if (label.textContent !== text) {
    label.textContent = text;
    button.classList.toggle("signed-in", !!display && !localStorage.localOnly);
    button.title = text;
    if (
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      animate &&
      button.isConnected &&
      document.hasFocus()
    )
      label.animate(
        [
          { opacity: 0, transform: "translateY(3px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 180, easing: "ease-out" },
      );
  }
}
observeUser((user) => {
  profile = user;
  updateAccountLabel();
});
async function syncAccount() {
  if (!installed || localStorage.localOnly) return;
  const previous = profile;
  try {
    await api("auth/session");
    if (previous === undefined || localStorage.localOnly) return;
    const changed =
      (previous?.id || previous?.email) !== (profile?.id || profile?.email);
    if (changed && page === "api") {
      main.querySelector(".signin-required")?.remove();
      main.dispatchEvent(new Event("session-change"));
    } else if (
      (changed && ["hooks", "issues", "ai", "mail"].includes(page)) ||
      (page === "account" && (changed || previous?.name !== profile?.name))
    )
      go(page);
  } catch {
    // An unreachable server cannot confirm whether a session has ended.
  }
}
function renderFooter() {
  const selector = btn("", () => go("workspace"), "outline", Layers);
  selector.append(
    el("span", "", (space().private ? "Private · " : "") + space().name),
    icon(ChevronDown),
  );
  const account = btn("", () => go("account"), "account", UserRound);
  account.append(el("span"));
  footer.replaceChildren(
    bar(
      selector,
      btn("Privacy", () => go("privacy"), "", ShieldCheck),
      account,
    ),
  );
  updateAccountLabel();
}
function home() {
  main.replaceChildren();
  const match = query.trim().toLowerCase();
  visible = tools.filter(([id, name, , short, keywords]) =>
    [name, short, keywords, id].join(" ").toLowerCase().includes(match),
  );
  if (!match && space().favorites.length) {
    const grid = el("div", "grid");
    for (const id of space().favorites) {
      const [, name, image, short] = find(id);
      const labelText = short || name;
      const card = btn("", () => go(id), "");
      card.setAttribute("aria-label", labelText);
      const label = el("span", "fav-label", labelText);
      card.append(iconBadge(id, image, "sm"), label);
      grid.append(card);
    }
    const heading = el("h2", "favorites", "Favorites");
    heading.prepend(icon(Star));
    heading.append(
      el("span", "section-count", String(space().favorites.length)),
    );
    main.append(heading, grid);
  }
  const sections = ["Development", "Utilities", "Website tools", "Assistant"];
  let last, groupCard;
  visible.forEach(([id, name, image], i) => {
    const idx = tools.indexOf(find(id)),
      group = sections[idx < 6 ? 0 : idx < 10 ? 1 : idx < 13 ? 2 : 3];
    if (group !== last) {
      const count = visible.filter(([vid]) => {
        const vidx = tools.indexOf(find(vid));
        return (
          sections[vidx < 6 ? 0 : vidx < 10 ? 1 : vidx < 13 ? 2 : 3] === group
        );
      }).length;
      const heading = el("h2", "section-head", group);
      heading.append(el("span", "section-count", String(count)));
      groupCard = el("div", "group-card");
      main.append(heading, groupCard);
    }
    last = group;
    const row = btn(
      "",
      () => go(id),
      "row tool" + (i === cursor ? " selected" : ""),
    );
    row.setAttribute("aria-label", name);
    const meta = el("span", "tool-meta");
    meta.append(el("span", "tool-name", name));
    const desc = el("span", "tool-desc", descriptions[id] || "");
    desc.setAttribute("aria-hidden", "true");
    meta.append(desc);
    row.append(iconBadge(id, image), meta, icon(ChevronRight));
    groupCard.append(row);
  });
  if (!visible.length) {
    const empty = el("div", "empty-state");
    empty.append(
      icon(Search),
      el("p", "", "No matching tools. Try “JSON” or “email”."),
    );
    main.append(empty);
  }
  if (!match && state.history && space().recent.length) {
    const heading = el("h2", "section-head", "Recent tools");
    heading.append(el("span", "section-count", String(space().recent.length)));
    const recentCard = el("div", "group-card recent-card");
    for (const id of space().recent) {
      const row = btn(find(id)[1], () => go(id), "row", Clock);
      row.append(icon(ChevronRight));
      recentCard.append(row);
    }
    main.append(heading, recentCard);
  }
}
function go(id, selection = "") {
  if (id && !find(id) && !Object.hasOwn(titles, id)) return;
  controller?.abort();
  controller = new AbortController();
  siteAccess = null;
  if (page === "" && id) query = "";
  page = id;
  cursor = 0;
  const tool = find(id);
  if (tool && state.history && !space().private) {
    space().recent = [id, ...space().recent.filter((x) => x !== id)].slice(
      0,
      5,
    );
    save();
  }
  if (
    installed &&
    ["", "quality", "frontend", "storage", "network", "console", "ai"].includes(
      id,
    )
  ) {
    siteAccess = installSiteAccess({
      header,
      el,
      btn,
      signal: controller.signal,
      toast,
    });
    siteAccess();
  }
  renderHeader();
  renderFooter();
  main.scrollTop = 0;
  main.classList.remove("enter");
  void main.offsetWidth;
  main.classList.add("enter");
  if (!id) {
    home();
    return;
  }
  const back = symbol(ArrowLeft, "Back to tools", () => go(""));
  back.className = "back-btn";
  const top = el("div", "tool-header");
  top.append(back);
  if (tool) top.append(iconBadge(id, tool[2], "sm"));
  top.append(el("h1", "", tool?.[1] || titles[id]));
  if (tool) {
    const star = symbol(Star, "Add favorite", () => {
      const fav = space().favorites;
      space().favorites = fav.includes(id)
        ? fav.filter((x) => x !== id)
        : [...fav, id];
      save();
      updateStar();
    });
    star.className = "star-btn";
    function updateStar() {
      const pinned = space().favorites.includes(id);
      star.title = pinned ? "Remove favorite" : "Add favorite";
      star.setAttribute("aria-label", star.title);
      star.classList.toggle("pinned", pinned);
      star.firstChild.style.fill = pinned ? "currentColor" : "none";
    }
    updateStar();
    top.append(star);
  }
  installHelp({ id, main, top, signal: controller.signal, btn, el });
  const view = el("section", "stack");
  main.replaceChildren(el("div", "stack"), view);
  main.firstChild.append(top);
  if (tool) {
    renderTool(id, {
      view,
      signal: controller.signal,
      state: { ...state, history: state.history && !space().private },
      el,
      btn,
      bar,
      input,
      toast,
      space: space(),
      save,
      selection,
      installed,
      go,
    });
  } else if (id === "account") {
    account({
      view,
      el,
      input,
      btn,
      go,
      installed,
      register: selection === "register",
      signal: controller.signal,
    });
  } else if (id === "workspace") {
    for (const [index, s] of state.spaces.entries()) {
      view.append(
        btn(
          s.name + (state.active === index ? " ✓" : ""),
          () => {
            state.active = index;
            save();
            go("");
          },
          "outline",
        ),
      );
    }
    view.append(
      btn(
        space().private
          ? "Resume history in this workspace"
          : "Make this workspace private",
        async () => {
          const current = space();
          current.private = !current.private;
          if (current.private) {
            current.recent = [];
            await db(current).store("requests", []);
            await db(current).store("chat", []);
          }
          save();
          go("workspace");
        },
        "outline",
      ),
      el(
        "small",
        "",
        "Private mode clears and disables automatic history for this workspace. Explicit saves remain.",
      ),
    );
    const name = input("New workspace name");
    name.maxLength = 40;
    view.append(
      name,
      btn(
        "Create workspace",
        () => {
          if (
            !name.value.trim() ||
            state.spaces.some((s) => s.name === name.value.trim())
          )
            throw Error("Enter a unique name.");
          state.active =
            state.spaces.push({ name: name.value.trim(), ...fresh() }) - 1;
          save();
          go("");
        },
        "primary",
      ),
      el(
        "p",
        "",
        "Favorites, recent tools and notes are separate for each workspace. Website accounts are shared.",
      ),
    );
  } else if (id === "privacy") {
    const excluded = input(
      "Excluded domains, comma separated",
      localStorage.excluded || "",
    );
    const days = input("History retention days", localStorage.days || "7");
    days.type = "number";
    days.min = 1;
    days.max = 365;
    const policy = el("a", "outline", "DevDock privacy policy");
    policy.href = "https://devdock-extension.vercel.app/privacy.html";
    policy.target = "_blank";
    policy.rel = "noopener noreferrer";
    view.append(policy);
    view.append(
      btn(
        "Local-only mode " + (localStorage.localOnly ? "on" : "off"),
        async () => {
          if (localStorage.localOnly) {
            localStorage.removeItem("localOnly");
            syncAccount();
          } else {
            localStorage.localOnly = "yes";
            resetSession();
            if (installed) {
              await chrome.storage.session.remove([
                "watch:guest-mail",
                "watch:temp-mail",
                "watch:webhook",
              ]);
              await chrome.alarms.clear("inbox-watch");
            }
          }
          go(id);
        },
        "outline",
      ),
      el("h2", "", "Confirmations"),
      el(
        "small",
        "",
        "Approvals are saved in this browser. Site tools remember each origin separately. Chrome controls its own permission prompts.",
      ),
      btn(
        "Remember destructive actions " + (rememberChanges() ? "on" : "off"),
        () => {
          toggleChanges();
          go("privacy");
        },
        "outline",
      ),
      el(
        "small",
        "",
        "When enabled, approving a delete, overwrite, retry or key rotation once allows future actions of the same type without asking.",
      ),
      btn(
        "Reset remembered approvals",
        () => {
          resetApprovals();
          go("privacy");
          toast("Approvals cleared. DevDock will ask again.");
        },
        "outline",
      ),
      el("small", "", "Block page tools on these hosts"),
      excluded,
      el("small", "", "Request and AI history retention in days"),
      days,
      btn(
        "Save privacy settings",
        () => {
          localStorage.excluded = excluded.value.toLowerCase();
          localStorage.days = Math.min(
            365,
            Math.max(1, Number(days.value) || 7),
          );
          prune(state.history);
          toast("Saved");
        },
        "outline",
      ),
    );
    if (installed)
      view.append(
        btn(
          "Stop all background alerts",
          async () => {
            await chrome.storage.session.remove([
              "watch:guest-mail",
              "watch:temp-mail",
              "watch:webhook",
            ]);
            await chrome.alarms.clear("inbox-watch");
            toast("Alerts stopped");
          },
          "outline",
        ),
        btn(
          "Manage extension permissions",
          () =>
            chrome.tabs.create({
              url: "chrome://extensions/?id=" + chrome.runtime.id,
            }),
          "outline",
        ),
      );

    view.append(
      el(
        "p",
        "",
        "History includes recent tools, sanitized requests and AI messages. Turn it off for private use. Explicit saves persist. Local-only mode stops integrated cloud calls.",
      ),
      btn(
        "Save tool, request and AI history " + (state.history ? "on" : "off"),
        () => {
          state.history = !state.history;
          prune(state.history);
          if (!state.history) state.spaces.forEach((s) => (s.recent = []));
          save();
          go(id);
        },
        "outline",
      ),
      btn(
        "Clear local data",
        async () => {
          if (confirm("Delete all local workspaces, notes and preferences?")) {
            await clearDB();
            resetApprovals();
            for (const name of [key, "localOnly", "excluded", "days"])
              localStorage.removeItem(name);
            if (installed) await chrome.storage.session.clear();
            location.reload();
          }
        },
        "outline",
      ),
    );
  } else {
    view.append(
      btn(
        "Switch to " + (state.dark ? "light" : "dark") + " theme",
        () => {
          state.dark = !state.dark;
          theme();
          save();
          go(id);
        },
        "outline",
      ),
      btn("Manage workspaces", () => go("workspace"), "outline"),
      btn("Privacy", () => go("privacy"), "outline"),
    );
    preferences(view);
    cloudControls({
      view,
      space: space(),
      btn,
      input,
      el,
      installed,
      toast,
      state,
      save,
      go,
      find,
    });
    if (!installed) {
      const download = el("a", "primary", "Download Chrome extension");
      download.href = "devdock.zip";
      download.download = "devdock.zip";
      download.prepend(icon(Download));
      view.append(
        download,
        el(
          "p",
          "",
          "Unzip the download. In chrome://extensions, enable Developer mode and choose Load unpacked. Select the extracted folder.",
        ),
      );
    }
    view.append(
      el(
        "p",
        "",
        "Ctrl / ⌘ K opens search. Use ↑ and ↓ to select a tool, Enter to open and Esc to return.",
      ),
    );
  }
}
function preferences(view) {
  const file = input("Import preferences");
  file.type = "file";
  file.accept = ".json";
  file.onchange = async () => {
    try {
      const selected = file.files[0];
      if (!selected) return;
      if (selected.size > 100000) throw Error();
      const { dark, history, favorites } = JSON.parse(await selected.text());
      if (
        typeof dark !== "boolean" ||
        typeof history !== "boolean" ||
        !Array.isArray(favorites) ||
        !favorites.every(find)
      )
        throw Error();
      state.dark = dark;
      state.history = history;
      space().favorites = [...new Set(favorites)];
      prune(history);
      if (!history) state.spaces.forEach((s) => (s.recent = []));
      save();
      theme();
      go("settings");
      toast("Preferences imported");
    } catch {
      toast("Choose a valid toolbox preferences file.");
    }
  };
  view.append(
    btn(
      "Export preferences",
      () => {
        const a = el("a");
        a.download = "toolbox-preferences.json";
        a.href =
          "data:application/json;charset=utf-8," +
          encodeURIComponent(
            JSON.stringify({
              dark: state.dark,
              history: state.history,
              favorites: space().favorites,
            }),
          );
        a.click();
      },
      "outline",
    ),
    el("small", "", "Import theme, history preference and favorites"),
    file,
  );
}
document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    go("");
    header.querySelector("input").select();
  } else if (event.key === "Escape" && main.classList.contains("explaining")) {
    main.querySelector(".help-toggle").click();
  } else if (event.key === "Escape") {
    query = "";
    go("");
  } else if (!page && event.target.matches("input") && visible.length) {
    if (event.key === "Enter") go(visible[cursor][0]);
    if (["ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      cursor =
        (cursor + (event.key === "ArrowUp" ? -1 : 1) + visible.length) %
        visible.length;
      main.querySelector(".selected").classList.remove("selected");
      const row = main.querySelectorAll(".tool")[cursor];
      row.classList.add("selected");
      row.scrollIntoView({ block: "nearest" });
    }
  }
});
theme();
go("");
if (installed) {
  syncAccount();
  let focusTimer;
  function scheduleSync() {
    clearTimeout(focusTimer);
    focusTimer = setTimeout(() => {
      if (!document.hidden) syncAccount();
    }, 350);
  }
  window.addEventListener("focus", scheduleSync);
  window.addEventListener("online", () => {
    allowSessionRetry();
    scheduleSync();
  });
  window.addEventListener("pagehide", () => controller?.abort());
  chrome.windows.getCurrent().then(async (win) => {
    await restore(
      win,
      space().name,
      (id, search) => {
        query = search;
        go(id);
      },
      main,
    );
    const key = "selection" + win.id;
    function consume(data) {
      if (!data) return;
      chrome.storage.session.remove(key);
      go(data.id, data.value);
    }
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "session") consume(changes[key]?.newValue);
    });
    consume((await chrome.storage.session.get(key))[key]);
  });
}
