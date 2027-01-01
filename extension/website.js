import { approve } from "./confirmations.js";
import { accountFeature, lockedFeature } from "./access.js";
import { watchButton, watchKey } from "./alerts.js";
import { generateRandomApi } from "./random-api.js";
import { api, SignInRequired } from "./backend.js";
import {
  json,
  parse,
  redact,
  encode,
  run,
  download,
  pretty,
  remote,
} from "./shared.js";
import { password } from "./studio.js";
import { fakerEN as faker } from "@faker-js/faker";
import { tab } from "./shared.js";

async function fill(value, otp) {
  if (
    !approve(
      otp ? "fill-code" : "fill-email",
      "Insert " +
        (otp ? "the verification code" : "the temporary email") +
        " into the active page?",
      (await tab()).url,
    )
  )
    return;
  const status = await run(
    (v, isOtp) => {
      const fields = [
        ...document.querySelectorAll(
          isOtp
            ? 'input[autocomplete="one-time-code"],input[name*="otp" i],input[name*="verification" i]'
            : "input[type=email],input[autocomplete=email]",
        ),
      ].filter(
        (i) =>
          i.getClientRects().length && !i.disabled && !i.readOnly && !i.value,
      );
      const list =
        isOtp &&
        fields.length === v.length &&
        fields.every((i) => i.maxLength === 1)
          ? fields
          : fields.slice(0, 1);
      list.forEach((i, k) => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        ).set.call(i, list.length > 1 ? v[k] : v);
        i.dispatchEvent(new Event("input", { bubbles: true }));
        i.dispatchEvent(new Event("change", { bubbles: true }));
      });
      return list.length;
    },
    value,
    otp,
  );
  if (!status) throw Error("No matching empty field on this page.");
}
function inbox(c) {
  const { add, el, button, btn, bar, input, repeat, toast, p, signal } = c;
  const boxView = el("div", "stack");
  let epoch = 0,
    stop = () => {},
    tick = () => {};
  async function open(guest, create = false) {
    stop();
    tick();
    const version = ++epoch;
    boxView.replaceChildren(p(create ? "Creating inbox…" : "Checking inbox…"));
    const root = guest ? "guest-mail" : "temp-mail";
    let data;
    try {
      data = await api(root, create ? {} : undefined);
    } catch (error) {
      if (signal.aborted || epoch !== version) return;
      boxView.replaceChildren(p(error.message));
      if (error instanceof SignInRequired) {
        boxView.replaceChildren(
          lockedFeature(
            c,
            "My inbox",
            null,
            "My inbox requires an account. Guest inbox works without signing in.",
          ),
        );
      } else if (!localStorage.localOnly) {
        const site = el("a", "outline", "Check website connection");
        site.href = WEBSITE;
        site.target = "_blank";
        site.rel = "noopener noreferrer";
        // Recheck first in case a create request succeeded before disconnecting.
        boxView.append(
          site,
          button("Retry inbox", () => open(guest)),
        );
      }
      return;
    }
    if (signal.aborted || epoch !== version) return;
    const box = create && !guest ? data : data.mailbox;
    boxView.replaceChildren();
    if (!box) {
      boxView.append(
        p("No active inbox."),
        btn("Create inbox", () => open(guest, true), "primary"),
      );
      return;
    }
    const { publicAddress, mailboxToken, expiresAt } = box;
    const credentials = guest ? {} : { publicAddress, mailboxToken };
    const query = new URLSearchParams(credentials);
    const watch = watchKey(root);
    const current = (await chrome.storage.session.get(watch))[watch];
    if (current) {
      if (
        create ||
        (!guest && current.credentials.publicAddress !== publicAddress)
      )
        await chrome.storage.session.remove(watch);
      else
        await chrome.storage.session.set({
          [watch]: { ...current, id: crypto.randomUUID(), credentials },
        });
    }
    let page = 1;
    const pager = el("div", "bar");
    const list = el("div", "stack"),
      detail = el("div", "stack"),
      filter = input("Search subject or sender"),
      clock = el("small"),
      identity = el("div", "stack");
    identity.hidden = true;
    const newIdentity = () => {
      const profile = {
        name: faker.person.fullName(),
        email: publicAddress,
        password: password(),
      };
      const render = el("pre", "", profile.name + " · " + publicAddress);
      identity.replaceChildren(
        render,
        bar(
          button("Copy password", () => copy(profile.password)),
          button("Fill registration", async () => {
            const target = await tab();
            if (
              !approve(
                "fill-registration",
                "Fill empty name, email and new-password fields at " +
                  new URL(target.url).origin +
                  "? The form will not be submitted.",
                target.url,
              )
            )
              return;
            const [result] = await chrome.scripting.executeScript({
              target: { tabId: target.id },
              func: (origin, profile) => {
                if (location.origin !== origin) return 0;
                let n = 0;
                for (const el of document.querySelectorAll(
                  "input:not([readonly]):not([disabled])",
                )) {
                  if (!el.getClientRects().length || el.value) continue;
                  const k =
                    el.autocomplete === "new-password"
                      ? "password"
                      : el.type === "email" || el.autocomplete === "email"
                        ? "email"
                        : el.type === "text" &&
                            (el.autocomplete === "name" || el.name === "name")
                          ? "name"
                          : null;
                  if (!k) continue;
                  Object.getOwnPropertyDescriptor(
                    HTMLInputElement.prototype,
                    "value",
                  ).set.call(el, profile[k]);
                  for (const event of ["input", "change"])
                    el.dispatchEvent(new Event(event, { bubbles: true }));
                  n++;
                }
                return n;
              },
              args: [new URL(target.url).origin, profile],
            });
            toast(result.result + " fields filled");
          }),
        ),
      );
      identity.hidden = false;
    };
    let messages = [],
      previous,
      loading = false;
    const count = () => {
      const seconds = Math.max(
        0,
        Math.ceil((Date.parse(expiresAt) - Date.now()) / 1000),
      );
      if (!Number.isFinite(seconds)) return;
      clock.textContent = seconds
        ? "Expires in " + Math.floor(seconds / 60) + "m " + (seconds % 60) + "s"
        : "Expired";
      if (!seconds) {
        stop();
        tick();
        boxView.replaceChildren(
          p("Inbox expired."),
          button("Start again", () => open(guest, true)),
        );
      }
    };
    const copy = async (v) => {
      await navigator.clipboard.writeText(v);
      toast("Copied");
    };
    async function read(m) {
      const path = root + "/messages/" + encode(m._id || m.id);
      const { message } = await api(path + "?" + query);
      if (epoch !== version || signal.aborted) return;
      const plain =
        message.textBody ||
        String(message.sanitizedHtmlBody || message.htmlBody || "").replace(
          /<[^>]+>/g,
          " ",
        );
      const text = [message.subject, plain].join("\n");
      const code =
        text.match(/(?:code|otp|pin|passcode)\D{0,25}(\d{4,8})\b/i)?.[1] ||
        text.match(/\b\d{6}\b/)?.[0];
      detail.replaceChildren(
        el("strong", "", message.from || m.from || ""),
        el("pre", "", plain || m.subject),
      );
      if (code)
        detail.append(
          bar(
            button("Copy " + code, () => copy(code)),
            button("Fill OTP", () => fill(code, true)),
          ),
        );
      for (const match of [
        ...new Set(
          (text + " " + (message.sanitizedHtmlBody || "")).match(
            /https?:\/\/[^\s<>"']+/gi,
          ),
        ),
      ].slice(0, 10)) {
        const href = match.replaceAll("&amp;", "&");
        detail.append(
          p(href),
          button("Copy link", () => copy(href)),
        );
      }
      detail.append(
        bar(
          button("Mark read", async () => {
            await api(path + "/read", credentials);
            m.isRead = true;
            render();
          }),
          button("Delete message", async () => {
            if (approve("delete-message", "Delete this message?", "", true)) {
              await api(path + "?" + query, undefined, "DELETE");
              detail.replaceChildren();
              await refresh();
            }
          }),
        ),
      );
      detail.scrollIntoView({ block: "nearest" });
    }
    function render() {
      list.replaceChildren();
      for (const m of messages.filter((m) =>
        (m.subject + " " + m.from)
          .toLowerCase()
          .includes(filter.value.toLowerCase()),
      )) {
        const b = button(m.subject || m.from || "Message", () => read(m));
        if (!m.isRead) b.classList.add("accent");
        list.append(b);
      }
      if (!list.childElementCount) list.append(p("No matching messages."));
    }
    async function refresh() {
      if (loading || epoch !== version || signal.aborted) return;
      loading = true;
      try {
        const data = await api(
          root +
            "/messages?" +
            query +
            (guest ? "" : "&") +
            "limit=100&page=" +
            page,
        );
        if (signal.aborted || epoch !== version) return;
        messages = data.messages || [];
        const ids = messages.map((x) => x._id || x.id);

        if (page === 1) previous = ids;
        pager.replaceChildren();
        const pages = Math.max(1, data.pagination?.totalPages || 1);
        if (page > 1)
          pager.append(
            button("Newer", () => {
              page--;
              detail.replaceChildren();
              return refresh();
            }),
          );
        if (pages > 1) pager.append(p(page + " / " + pages));
        if (page < pages)
          pager.append(
            button("Older", () => {
              page++;
              detail.replaceChildren();
              return refresh();
            }),
          );
        render();
      } finally {
        loading = false;
      }
    }
    filter.oninput = render;
    boxView.append(
      el("strong", "", publicAddress),
      clock,
      bar(
        button("Copy address", () => copy(publicAddress)),
        button("Fill email", () => fill(publicAddress, false)),
        button("New identity", newIdentity),
      ),
      identity,
      bar(
        button("Refresh", refresh),
        watchButton(c, root, () => ({
          credentials,
          ids: previous,
          until: Date.parse(expiresAt),
        })),
        button("Delete inbox", async () => {
          if (
            approve(
              "delete-inbox",
              "Delete the active mailbox and its mail?",
              "",
              true,
            )
          ) {
            await api(root, undefined, "DELETE");
            await chrome.storage.session.remove(watchKey(root));
            await open(guest);
          }
        }),
      ),
      filter,
      pager,
      list,
      detail,
    );
    stop = repeat(refresh, 20000);
    tick = repeat(count, 1000);
    count();
    await refresh();
  }
  add(
    bar(
      btn("Guest inbox", () => open(true), "primary"),
      button("My inbox", () => open(false)),
    ),
    p(
      "Refreshes every 20 seconds while visible. Optional alerts continue for up to 24 hours.",
    ),
    boxView,
  );
}
function hooks(c) {
  const {
    input,
    add,
    field,
    btn,
    bar,
    button,
    go,
    el,
    group,
    show,
    selection,
    repeat,
    select,
    toast,
  } = c;
  const name = input("Endpoint name"),
    result = el("section", "stack"),
    requests = el("section", "stack");
  const config = field("API configuration"),
    mode = select("Authentication", ["private", "public", "api-key", "bearer"]);
  const templates = {
    Users: [{ name: "Alex" }],
    Products: [{ sku: "SKU1", price: 12 }],
    Orders: [{ id: 1, total: 12 }],
    Posts: [{ title: "Hello" }],
  };
  const initial = {
    source: {
      type: "static",
      body: selection ? parse(selection) : { ok: true },
    },
    methods: ["GET"],
    rateLimit: { limit: 30, windowMs: 60000 },
    cors: { enabled: false, origins: [] },
  };
  config.value = json(initial);
  config.rows = 12;
  const cfg = () => ({
    ...parse(config.value),
    name: name.value,
    authMode: mode.value,
  });
  let stop = () => {},
    watchID = 0;
  async function listen(path) {
    stop();
    const version = ++watchID;
    let previous;
    async function update() {
      const { requests: rows } = await api(path + "/requests");
      if (version !== watchID || c.signal.aborted) return;
      const ids = rows.map((r) => r.id || r._id || r.createdAt);

      previous = ids;
      requests.replaceChildren(
        el("h2", "", "Requests · " + rows.length),
        watchButton(c, "webhook", () => ({
          endpoint: path.split("/")[1],
          ids: previous,
        })),
      );
      for (const r of rows)
        requests.append(
          group(
            r.method + " " + (r.receivedAt || r.createdAt || ""),
            el("pre", "", json(redact(r))),
            button("Open in tester", () =>
              go("api", {
                method: r.method,
                body: redact(r.body),
                headers: r.contentType ? { "Content-Type": r.contentType } : {},
                params: new URLSearchParams(
                  redact(r.queryParams || {}),
                ).toString(),
              }),
            ),
          ),
        );
    }
    await update();
    if (watchID === version) stop = repeat(update, 20000);
  }
  async function list(isApi) {
    stop();
    watchID++;
    requests.replaceChildren();
    const root = isApi ? "generated-apis" : "test-urls";
    const data = await api(root);
    result.replaceChildren();
    for (const item of data.apis || data.testUrls || []) {
      const path = root + "/" + encode(item.id || item._id);
      const url = item.publicUrl || WEBSITE + "/api/test/" + item.token;
      const actions = bar(
        button("Copy URL", async () => {
          await navigator.clipboard.writeText(url);
          toast("Copied");
        }),
        button(item.isActive ? "Pause" : "Enable", async () => {
          if (isApi) await api(path, { isActive: !item.isActive }, "PATCH");
          else await api(path + "/toggle", {});
          await list(isApi);
        }),
        button("Regenerate", async () => {
          if (
            approve(
              "rotate-endpoint",
              "Invalidate current access and regenerate?",
              "",
              true,
            )
          ) {
            show(await api(path + "/regenerate", {}));
            await list(isApi);
          }
        }),
        button("Delete", async () => {
          if (
            approve(
              isApi ? "delete-api" : "delete-hook",
              "Delete " + item.name + "?",
              "",
              true,
            )
          ) {
            await api(path, undefined, "DELETE");
            await list(isApi);
          }
        }),
      );
      if (isApi)
        actions.append(
          button("Edit", async () => {
            const { api: doc } = await api(path);
            name.value = doc.name;
            mode.value = doc.authMode || doc.auth?.mode || "private";
            const { source, methods, cors, rateLimit, response, description } =
              doc;
            config.value = json({
              source,
              methods,
              cors,
              rateLimit,
              response,
              description,
            });
            editor.open = true;
            editor.scrollIntoView();
            update.replaceChildren(
              button("Update " + doc.name, async () => {
                if (
                  approve(
                    "update-api",
                    "Apply configuration to " + doc.name + "?",
                    "",
                    true,
                  )
                ) {
                  show(await api(path, cfg(), "PATCH"));
                  update.replaceChildren();
                  await list(true);
                }
              }),
            );
          }),
        );
      else actions.append(button("Watch requests", () => listen(path)));
      if (isApi && item.publicUrl)
        actions.append(
          button("Test API", () =>
            go("api", {
              url,
              name: item.name,
              method: item.methods?.[0] || "GET",
            }),
          ),
        );
      result.append(group(item.name, el("pre", "", url), actions));
    }
    if (!result.childElementCount)
      result.append(el("p", "", "No endpoints yet."));
  }
  const update = el("div");
  const editor = group(
    "API generator",
    mode,
    bar(
      ...Object.keys(templates).map((k) =>
        button(k, () => {
          name.value = k;
          config.value = json({
            ...initial,
            source: { type: "static", body: templates[k] },
          });
        }),
      ),
    ),
    bar(
      button(
        "Proxy",
        () =>
          (config.value = json({
            ...initial,
            source: {
              type: "internal",
              method: "GET",
              url: "https://example.com",
            },
          })),
      ),
      button(
        "Collection",
        () =>
          (config.value = json({
            ...initial,
            source: {
              type: "collection",
              collection: "testurls",
              fields: ["name", "isActive"],
            },
          })),
      ),
    ),
    config,
    update,
    button("Create API", async () => {
      if (
        json(redact(cfg())) !== json(cfg()) &&
        !confirm(
          "This configuration appears to contain secrets. Check the data source and authentication before proceeding. Continue?",
        )
      )
        return;
      if (
        approve("create-api:" + mode.value, "Create " + mode.value + " API?")
      ) {
        show(await api("generated-apis", cfg()));
        await list(true);
      }
    }),
    button("Generate with AI", () => go("ai", "Create API")),
  );
  editor.open = !!selection;
  add(
    name,
    bar(
      btn(
        "New webhook",
        async () => {
          await api("test-urls", { name: name.value });
          await list(false);
        },
        "primary",
      ),
    ),
    button("Generate random API", () => generateRandomApi(c)),
    editor,
    bar(
      button("List webhooks", () => list(false)),
      button("List APIs", () => list(true)),
    ),
    result,
    requests,
  );
}
function issues(c) {
  const {
    add,
    input,
    field,
    select,
    button,
    act,
    bar,
    el,
    group,
    selection,
    show,
    go,
    load,
    store,
    toast,
  } = c;
  const title = input("Issue title", selection?.title || ""),
    message = field("Error details", selection?.message || ""),
    severity = select("Severity", ["medium", "low", "high", "critical"]),
    search = input("Search issues"),
    status = select("Status", ["open", "resolved", "all"]),
    list = el("section", "stack");
  const payload = () =>
    redact({
      title: title.value || "Application error",
      message: message.value,
      severity: severity.value,
      ...(selection?.retryable
        ? { retryable: selection.retryable, kind: "api" }
        : {}),
    });
  let currentPage = 1;
  async function refresh(page = currentPage) {
    currentPage = page;
    const { issues, pagination } = await api(
      "ai/issues?status=" +
        status.value +
        "&q=" +
        encode(search.value) +
        "&page=" +
        page,
    );
    list.replaceChildren(el("h2", "", issues.length + " issues"));
    if (page > 1) list.append(button("Previous page", () => refresh(page - 1)));
    if (page < pagination?.totalPages)
      list.append(button("Next page", () => refresh(page + 1)));
    const groups = new Map();
    for (const item of issues) {
      const key = item.title.replace(/\d+/g, "#");
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    for (const [key, rows] of groups) {
      const g = group(key + " × " + rows.length);
      list.append(g);
      for (const i of rows) {
        const path = "ai/issues/" + encode(i.id);
        const notes = field(
          "Reproduction steps",
          await load("steps" + i.id, ""),
        );
        g.lastChild.append(
          el("strong", "", i.severity + " · " + i.title),
          el("pre", "", i.message),
          notes,
          bar(
            button("Save steps", async () => {
              await store("steps" + i.id, notes.value);
              toast("Saved locally");
            }),
            button("Export report", () =>
              download(
                "issue.md",
                "# " +
                  redact(i.title) +
                  "\n\n" +
                  redact(i.message) +
                  "\n\n## Steps\n" +
                  redact(notes.value),
              ),
            ),
            button(i.resolved ? "Reopen" : "Resolve", async () => {
              await api(path, { resolved: !i.resolved }, "PATCH");
              await refresh();
            }),
            button("Apply selected severity", async () => {
              await api(
                path,
                { resolved: !!i.resolved, severity: severity.value },
                "PATCH",
              );
              await refresh();
            }),
            ...(i.retryable?.url
              ? [
                  button("Retry", async () => {
                    if (
                      approve(
                        "retry-issue",
                        "Retry the stored request for " + i.title + "?",
                        "",
                        true,
                      )
                    )
                      show(redact(await api(path + "/retry", {})));
                  }),
                ]
              : []),
            button("Analyze", () => go("ai", i.message)),
          ),
        );
      }
    }
  }
  add(
    title,
    message,
    severity,
    bar(
      act("Create issue", async () => {
        if (
          approve(
            "save-issue",
            "Save this report to your account?\n" + json(payload()),
          )
        )
          return api("ai/issues", payload());
      }),
      act("Analyze error", () => {
        if (approve("groq-analysis", "Send to Groq?\n" + json(payload())))
          return api("ai/analyze", payload());
      }),
    ),
    search,
    status,
    button("Find issues", () => refresh(1)),
    list,
  );
}
function assistant(c) {
  const {
    add,
    field,
    select,
    selection,
    act,
    store,
    load,
    space,
    state,
    button,
    show,
  } = c;
  const tasks = [
    "Chat",
    "Explain error",
    "Analyze API failure",
    "Explain code",
    "Explain JSON",
    "Generate regex",
    "SQL help",
    "Convert code",
    "Document API",
    "Create API",
    "Generate tests",
    "CSS help",
    "Explain TypeScript error",
    "Write bug report",
    "Explain HTTP status",
    "Generate test data",
    "Build an editable HTTP request as JSON with method, url, headers and body",
  ];
  const mode = select("Assistant task", tasks);
  if (tasks.includes(selection)) mode.value = selection;
  const msg = field(
    "Ask a development question",
    tasks.includes(selection) ? "" : selection,
  );
  const history = async () =>
    (await load("chat")).filter(
      (x) => Date.now() - x.time < 86400000 * Number(localStorage.days || 7),
    );
  add(
    mode,
    msg,
    c.el(
      "small",
      "",
      "Prompts go through CronJobs to Groq. Keep passwords and private keys out of messages.",
    ),
    act("Ask assistant", async () => {
      const message =
        (mode.value === "Chat" ? "" : mode.value + ": ") + redact(msg.value);
      if (!msg.value.trim() || message.length > 4000)
        throw Error("Use 1 to 4000 characters.");
      if (
        !approve(
          mode.value === "Create API" ? "groq-create" : "groq-chat",
          (mode.value === "Create API"
            ? "Create a new API with Groq?"
            : "Send this and future assistant prompts through CronJobs to Groq?") +
            "\n\n" +
            message,
        )
      )
        return;
      if (mode.value === "Create API")
        return api("ai/create-api", {
          description: message,
          authMode: "private",
        });
      const { reply } = await api("ai/chat", { message });
      if (state.history)
        await store(
          "chat",
          [
            { message, reply: redact(reply), time: Date.now() },
            ...(await history()),
          ].slice(0, 30),
        );
      if (mode.selectedIndex === 16) {
        try {
          const req = parse(
            reply.replace(/^\x60{3}(json)?\s*|\s*\x60{3}$/g, ""),
          );
          if (req.url)
            add(
              button("Edit generated request", () => c.go("api", redact(req))),
            );
        } catch {}
      }
      return redact(reply);
    }),
  );
  c.addLocal(
    button("Local conversations", async () => show(await history())),
    button("Clear conversations", () => store("chat", [])),
  );
}
export function website(id, c) {
  const { add, button, go, p, installed } = c;
  if (!installed) {
    add(
      p("Install the Chrome extension for website API access."),
      button("Installation instructions", () => go("settings")),
    );
    return;
  }
  if (id === "mail") return inbox(c);
  const [title, render] = {
    hooks: ["Webhooks & Mock APIs", hooks],
    issues: ["Issues & Debugging", issues],
    ai: ["AI Assistant", assistant],
  }[id];
  return accountFeature({ ...c, addLocal: add }, title, render);
}
