import { approve } from "./confirmations.js";
import { lockedFeature } from "./access.js";
import { generateRandomApi } from "./random-api.js";
import { importCollection, exportCollection, operations } from "./formats.js";
import { api, publicApiUrl } from "./backend.js";
import {
  parse,
  json,
  redact,
  download,
  pretty,
  remote,
  http,
} from "./shared.js";
import { difference } from "./studio.js";
function quote(s) {
  return "'" + s.replaceAll("'", "'\\''") + "'";
}
export function curl(s) {
  const parts = (
    s
      .replace(/\\\r?\n/g, " ")
      .match(/(?:'[^']*'|"(?:\\.|[^"])*"|\\.|[^\s'"\\])+/g) || []
  ).map((t) =>
    t.replace(
      /'([^']*)'|"((?:\\.|[^"])*)"|\\(.)/g,
      (_, a, b, c) => a ?? b?.replace(/\\(["\\])/g, "$1") ?? c,
    ),
  );
  if (parts.shift() !== "curl") throw Error("Paste a curl command.");
  const headers = {};
  let url, method, body;
  while (parts.length) {
    const v = parts.shift();
    if (["-H", "--header"].includes(v)) {
      const h = parts.shift() || "",
        idx = h.indexOf(":");
      if (idx < 1) throw Error("Expected a header name followed by a colon");
      headers[h.slice(0, idx)] = h.slice(idx + 1).trim();
    } else if (["-X", "--request"].includes(v))
      method = parts.shift().toUpperCase();
    else if (
      ["-d", "--data", "--data-binary", "--data-raw", "--json"].includes(v)
    ) {
      body = parts.shift();
      if (v === "--json") headers["Content-Type"] = "application/json";
    } else if (v === "--url") url = parts.shift();
    else if (/^https?:/.test(v)) url = v;
    else if (!["--compressed", "-s", "-i"].includes(v))
      throw Error("Unsupported curl option " + v);
  }
  if (!url) throw Error("Missing request URL");
  return { method: method || (body ? "POST" : "GET"), url, body, headers };
}
export function asCurl({ url, method = "GET", headers = {}, body }) {
  return (
    "curl -X " +
    quote(method) +
    " " +
    quote(url) +
    Object.entries(headers)
      .map(([k, v]) => " -H " + quote(k + ": " + v))
      .join("") +
    (body ? " --data-raw " + quote(body) : "")
  );
}
async function permit(u, installed) {
  remote();
  if (!installed) return;
  const origins = [u.protocol + "//" + u.hostname + "/*"];
  if (!(await chrome.permissions.request({ origins })))
    throw Error("Host access declined");
}
export function tester(c) {
  const {
    input,
    field,
    el,
    bar,
    button,
    btn,
    act,
    show,
    select,
    group,
    selection,
    installed,
    add,
    go,
    store,
    state,
    signal,
    p,
    toast,
  } = c;
  async function load(key) {
    const rows = await c.load(key);
    if (!["requests", "templates", "collection"].includes(key)) return rows;
    return rows.map((row) => ({ ...row, url: publicApiUrl(row.url) }));
  }
  const method = select("HTTP method", [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "HEAD",
    "OPTIONS",
  ]);
  const mode = select(
    "Execution mode",
    installed ? ["Website server", "Direct browser"] : ["Direct browser"],
  );
  const url = input("https://example.com"),
    body = field("Request body"),
    headers = field("Headers as JSON", "{}"),
    params = input("Query parameters, e.g. page=1");
  const auth = select("Authorization", ["None", "Bearer", "Basic", "API key"]),
    credential = input("Token or username:password"),
    key = input("API key header", "X-API-Key");
  credential.type = "password";
  const env = field("Environment variables as JSON", "{}"),
    envName = input("Environment name", "Development");
  const target = input("Expected HTTP status", "200"),
    expected = input("Expected JSON path, e.g. data.name"),
    value = input("Expected value");
  const name = input("Request name"),
    collection = input("Collection", "Default"),
    exchange = field("Paste cURL, Postman or OpenAPI JSON"),
    compare = field("Other response");
  const historyList = el("div", "stack");
  headers.className = env.className = "compact";
  const templates = select("Request template", [
    "GET example",
    "JSON POST",
    "GraphQL",
    "Localhost",
    "Health check",
  ]);
  const examples = [
    { url: "https://example.com" },
    {
      method: "POST",
      url: "https://example.com/items",
      body: { name: "Sample" },
    },
    {
      url: "https://example.com/graphql",
      method: "POST",
      body: { query: "query { __typename }" },
    },
    { url: "http://localhost:3000/api" },
    { url: "https://example.com/health" },
  ];
  let last = null,
    previous = null,
    lastRequest;
  const lookup = (x, k) =>
    k
      .split(".")
      .reduce(
        (a, b) => (a != null && Object.hasOwn(Object(a), b) ? a[b] : undefined),
        x,
      );
  function request() {
    const vars = parse(env.value);
    function expand(v) {
      return v.replace(/\{\{([^}]+)\}\}/g, (_, k) => {
        const item = k.startsWith("last.")
          ? lookup(last?.responseBody, k.slice(5))
          : vars[k];
        if (item == null) throw Error("Missing variable " + k);
        return String(item);
      });
    }
    const u = http(expand(url.value));
    u.hash = "";
    for (const [k, v] of new URLSearchParams(expand(params.value)))
      u.searchParams.append(k, v);
    const h = parse(expand(headers.value));
    if (
      !h ||
      typeof h !== "object" ||
      Array.isArray(h) ||
      Object.values(h).some((v) => typeof v !== "string")
    )
      throw Error("Headers must be a JSON object with text values.");
    new Headers(h);
    if (auth.value !== "None" && !credential.value)
      throw Error("Enter a credential or choose None.");
    if (auth.value === "API key") {
      new Headers([[key.value, credential.value]]);
      h[key.value] = credential.value;
    }
    if (auth.value === "Bearer") h.Authorization = "Bearer " + credential.value;
    if (auth.value === "Basic")
      h.Authorization = "Basic " + btoa(credential.value);
    const raw = ["GET", "HEAD"].includes(method.value)
      ? ""
      : expand(body.value);
    let kind = raw ? "text" : "none";
    if (raw)
      try {
        parse(raw);
        kind = "json";
        if (!new Headers(h).has("content-type"))
          h["Content-Type"] = "application/json";
      } catch {}
    return {
      url: u.href,
      method: method.value,
      headers: h,
      body: raw,
      bodyType: kind,
    };
  }
  function safe(req) {
    const masked = redact(req);
    if (auth.value === "API key" && Object.hasOwn(masked.headers, key.value))
      masked.headers[key.value] = "[hidden]";
    return masked;
  }
  function generatedApisUI(apis) {
    const root = el("section", "stack generated-api-list");
    root.append(el("h2", "", "Your Generated APIs"));
    if (!apis.length) {
      root.append(p("No generated APIs."));
    } else {
      for (const item of apis) {
        const card = el("article", "generated-api-card");
        const authMode =
          item.authMode || item.auth?.mode || item.auth?.authMode || "private";
        const authLabels = {
          public: "Public open",
          bearer: "Bearer token",
          "api-key": "x-api-key header",
          private: "Session-cookie private",
        };
        const url = item.publicUrl || "";
        const title = el("strong", "generated-api-name", item.name || "API");
        const details = el("div", "generated-api-details");
        details.append(
          el("small", "", authLabels[authMode] || authMode),
          el(
            "small",
            "",
            (item.methods || []).join(", ") || "No methods",
          ),
          el(
            "small",
            "",
            item.isActive === false ? "Inactive" : "Active",
          ),
        );
        card.append(title, details);
        if (item.description)
          card.append(p(item.description));
        if (url) {
          const link = el("a", "structured-url", url);
          link.href = url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          card.append(
            link,
            bar(
              button("Copy URL", async () => {
                await navigator.clipboard.writeText(url);
                toast("Copied");
              }),
            ),
          );
        }
        root.append(card);
      }
    }
    const raw = el("pre", "raw-json", json(apis));
    raw.hidden = true;
    const toggle = button("Show JSON");
    toggle.onclick = () => {
      raw.hidden = !raw.hidden;
      toggle.textContent = raw.hidden ? "Show JSON" : "Hide JSON";
    };
    root.append(
      bar(
        toggle,
        button("Copy result", async () => {
          await navigator.clipboard.writeText(json(apis));
          toast("Copied");
        }),
        button("Download", () => download("result.txt", json(apis))),
      ),
      raw,
    );
    return root;
  }
  async function apply(r) {
    method.value = r.method || "GET";
    if (!method.value) throw Error("Unsupported method");
    if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(r.url)) {
      mode.value = "Direct browser";
      mode.onchange?.();
    }
    url.value = publicApiUrl(r.url) || "";
    headers.value = json(r.headers || {});
    params.value = r.params || "";
    body.value = pretty(r.body ?? "");
    auth.value = "None";
    credential.value = "";
    name.value = r.name || "";
    collection.value = r.collection || "Default";
    if (r.listApis) {
      try {
        const data = await api("generated-apis");
        show(generatedApisUI(data.apis || []));
      } catch (error) {
        toast(error.message);
      }
    }
  }
  if (selection) void apply(selection);
  const history = async () =>
    (await load("requests")).filter(
      (x) => Date.now() - x.time < 86400000 * Number(localStorage.days || 7),
    );
  async function execute() {
    remote();
    if (!access.hidden && mode.value === "Website server") {
      access.scrollIntoView({ block: "nearest" });
      return;
    }
    const req = request(),
      u = http(req.url);
    const direct = mode.value === "Direct browser";
    const sanitized = safe(req);
    if (!direct && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname))
      throw Error("Choose Direct browser for localhost.");
    if (!direct && ["OPTIONS", "HEAD"].includes(req.method))
      throw Error("Use Direct browser for this HTTP method.");
    if (direct) await permit(u, installed);
    if (
      !["GET", "HEAD"].includes(req.method) ||
      json(sanitized) !== json(req)
    ) {
      if (
        !approve(
          "request:" +
            mode.value +
            ":" +
            req.method +
            ":" +
            (json(sanitized) !== json(req)),
          "Review destination and sensitive fields before sending via " +
            mode.value +
            "\n" +
            json(sanitized),
          u.origin,
          req.method === "DELETE",
        )
      )
        return;
    }
    let result;
    const start = performance.now();
    if (direct) {
      const res = await fetch(req.url, {
        method: req.method,
        headers: req.headers,
        body: req.body || undefined,
        redirect: "error",
        credentials: "omit",
        signal: AbortSignal.any
          ? AbortSignal.any([signal, AbortSignal.timeout(30000)])
          : signal,
      });
      let content = await res.text();
      const responseSize = new Blob([content]).size;
      try {
        content = parse(content);
      } catch {}
      result = {
        httpStatus: res.status,
        responseTime: Math.round(performance.now() - start),
        responseSize,
        responseHeaders: Object.fromEntries(res.headers),
        responseBody: content,
      };
    } else {
      const {
        httpStatus,
        responseTime,
        responseHeaders,
        responseSize,
        responseBody,
        errorMessage,
      } = await api("api-tester", {
        ...req,
        body: req.bodyType === "json" ? parse(req.body) : req.body,
      });
      result = {
        httpStatus,
        responseTime,
        responseHeaders,
        responseSize,
        responseBody,
        errorMessage,
      };
    }
    if (typeof result.responseBody === "string") {
      try {
        result.responseBody = parse(result.responseBody);
      } catch {}
    }
    previous = last;
    last = result;
    lastRequest = sanitized;
    if (state.history)
      await store(
        "requests",
        [{ ...sanitized, time: Date.now() }, ...(await history())].slice(0, 50),
      );
    return redact(result);
  }
  async function list(k) {
    const rows = k === "requests" ? await history() : await load(k);
    historyList.replaceChildren(p(rows.length + " saved entries"));
    for (const r of rows)
      historyList.append(
        bar(
          button(
            (r.collection || "") + " " + (r.name || r.method + " " + r.url),
            () => {
              if (k === "environments") {
                env.value = json(r.vars);
                envName.value = r.name;
              } else apply(r);
            },
          ),
          button("Delete", async () => {
            await store(
              k,
              rows.filter((x) => x !== r),
            );
            list(k);
          }),
        ),
      );
  }
  function issue() {
    if (!last) throw Error("Send a request first");
    go("issues", {
      title: lastRequest.method + " " + http(lastRequest.url).pathname,
      message: json(redact(last)).slice(0, 1900),
      retryable: redact(lastRequest),
    });
  }
  function docs(rows) {
    return rows
      .map(
        (r) =>
          "## " +
          (r.name || "Request") +
          "\n\n" +
          r.method +
          " " +
          r.url +
          "\n\n    " +
          asCurl(r),
      )
      .join("\n\n");
  }
  const lang = select("Code language", [
    "JavaScript",
    "Python",
    "cURL",
    "PHP",
    "Node.js",
  ]);
  function code() {
    const r = safe(request());
    if (lang.value === "cURL") return asCurl(r);
    if (lang.value === "PHP") {
      const php = (v) =>
        "'" +
        v
          .replaceAll(
            String.fromCharCode(92),
            String.fromCharCode(92).repeat(2),
          )
          .replaceAll("'", String.fromCharCode(92) + "'") +
        "'";
      const options = [
        "CURLOPT_RETURNTRANSFER => true",
        "CURLOPT_CUSTOMREQUEST => " + php(r.method),
        "CURLOPT_HTTPHEADER => [" +
          Object.entries(r.headers)
            .map(([key, value]) => php(key + ": " + value))
            .join(", ") +
          "]",
      ];
      if (r.body) options.push("CURLOPT_POSTFIELDS => " + php(r.body));
      return [
        "<?php",
        "$ch = curl_init(" + php(r.url) + ");",
        "curl_setopt_array($ch, [" + options.join(", ") + "]);",
        "echo curl_exec($ch);",
      ].join(String.fromCharCode(10));
    }
    if (lang.value === "Node.js")
      return (
        "const response = await fetch(" +
        json(r.url) +
        ", " +
        json({
          method: r.method,
          headers: r.headers,
          body: r.body || undefined,
        }) +
        "); console.log(await response.text());"
      );
    return lang.value === "JavaScript"
      ? "await fetch(" +
          json(r.url) +
          ", " +
          json({
            method: r.method,
            headers: r.headers,
            body: r.body || undefined,
          }) +
          ")"
      : "import requests\nrequests.request(" +
          json(r.method) +
          ", " +
          json(r.url) +
          ", headers=" +
          json(r.headers) +
          ", data=" +
          json(r.body) +
          ")";
  }
  const io = group(
    "cURL, Postman & OpenAPI",
    exchange,
    (() => {
      const file = input("Load Postman or OpenAPI file");
      file.type = "file";
      file.accept = ".yaml,.yml,.json";
      file.onchange = async () => {
        if (file.files[0]) exchange.value = await file.files[0].text();
      };
      return file;
    })(),
    bar(
      button("Import cURL", () => apply(curl(exchange.value))),
      act("Export cURL", () => asCurl(safe(request()))),
    ),
    button("Import Postman", async () => {
      const rows = importCollection(exchange.value, collection.value);
      await store("collection", [...rows, ...(await load("collection"))]);
      await list("collection");
      toast(rows.length + " requests imported");
    }),
    button("Export Postman", async () =>
      download(
        "collection.json",
        exportCollection(await load("collection"), collection.value),
      ),
    ),
    act("Explore OpenAPI", () => {
      const div = el("div", "stack");
      for (const { method, path, def, request } of operations(exchange.value)) {
        div.append(
          group(
            method + " " + path,
            el("pre", "", json(redact(def))),
            button("Use operation", () => {
              apply(request);
              url.scrollIntoView({ block: "center" });
            }),
          ),
        );
      }
      return div;
    }),
    lang,
    act("Generate code", code),
  );
  let stream;
  const streamUrl = input("wss:// or https://"),
    msg = input("Socket message"),
    log = el("pre");
  function close() {
    stream?.close();
    stream = null;
  }
  signal.addEventListener("abort", close);
  function push(x) {
    log.textContent = (log.textContent + "\n" + redact(String(x))).slice(
      -20000,
    );
  }
  const access = el("div", "stack");
  access.hidden = true;
  let accessVersion = 0;
  async function checkAccess(generate = false, authMode = "public") {
    const version = ++accessVersion;
    access.hidden = true;
    if (
      !installed ||
      localStorage.localOnly ||
      (!generate && mode.value === "Direct browser")
    )
      return;
    try {
      const session = await api("auth/session");
      if (signal.aborted || version !== accessVersion) return;
      if (session?.user) {
        if (generate)
          await generateRandomApi({
            ...c,
            authMode,
            showPrevious: true,
          });
        return;
      }
      if (!generate && mode.value !== "Website server") return;
      access.replaceChildren(
        lockedFeature(
          c,
          generate ? "Generate random API" : "Website server",
          null,
          "Sign in to use this feature. Direct browser requests are available as a guest.",
        ),
      );
      access.hidden = false;
    } catch (error) {
      if (!signal.aborted && version === accessVersion) toast(error.message);
    }
  }
  mode.onchange = () => checkAccess();
  c.view.parentElement.addEventListener("session-change", () => checkAccess(), {
    signal,
  });
  if (installed && !localStorage.localOnly) checkAccess();
  const randomAuth = select("Random API authentication", [
    "AI decides",
    "Public",
    "Private",
  ]);
  add(
    ...(installed
      ? [
          bar(
            randomAuth,
            button("Show generated APIs", async () => {
              try {
                const data = await api("generated-apis");
                show(generatedApisUI(data.apis || []));
              } catch (error) {
                toast(error.message);
              }
            }),
            button("Generate random API", () =>
              localStorage.localOnly
                ? remote()
                : checkAccess(
                    true,
                    randomAuth.value === "AI decides"
                      ? null
                      : randomAuth.value === "Private"
                        ? "bearer"
                        : "public",
                  ),
            ),
          ),
        ]
      : []),
    mode,
    access,
    method,
    url,
    group(
      "Parameters, headers & authentication",
      params,
      headers,
      auth,
      key,
      credential,
    ),
    body,
    bar(
      act("Send request", execute),
      button("GraphQL template", () => {
        method.value = "POST";
        body.value = json({ query: "query { __typename }", variables: {} });
      }),
    ),
    group(
      "Assertions & response tools",
      target,
      expected,
      value,
      act("Check response", () => {
        if (!last) throw Error("Send a request first");
        return {
          status: last.httpStatus === Number(target.value),
          field:
            !expected.value ||
            String(lookup(last.responseBody, expected.value)) === value.value,
        };
      }),
      compare,
      act("Diff response", () =>
        difference(
          redact(compare.value) || pretty(redact(previous?.responseBody ?? "")),
          pretty(redact(last?.responseBody ?? "")),
        ),
      ),
      button("Open JSON Studio", () =>
        go("json", pretty(redact(last?.responseBody ?? {}))),
      ),
      button("Create issue", issue),
    ),
    group(
      "Environments & chaining",
      p(
        "Use {{baseUrl}} or {{last.data.id}}. Saved requests use resolved, masked values.",
      ),
      envName,
      env,
      bar(
        button("Save environment", async () => {
          await store("environments", [
            { name: envName.value, vars: redact(parse(env.value)) },
            ...(await load("environments")).filter(
              (x) => x.name !== envName.value,
            ),
          ]);
          toast("Saved");
        }),
        button("Environments", () => list("environments")),
      ),
    ),
    group(
      "Templates",
      templates,
      button("Use example", () => apply(examples[templates.selectedIndex])),
      button("Save template", async () => {
        await store("templates", [
          {
            name: name.value || url.value,
            method: method.value,
            url: redact(url.value),
            body: redact(body.value),
            headers: redact(parse(headers.value)),
          },
          ...(await load("templates")),
        ]);
        toast("Template saved");
      }),
      button("My templates", () => list("templates")),
    ),
    group(
      "Collections & history",
      name,
      collection,
      bar(
        button("Save request", async () => {
          await store("collection", [
            {
              ...safe(request()),
              name: name.value,
              collection: collection.value,
            },
            ...(await load("collection")),
          ]);
          toast("Saved");
        }),
        button("Collections", () => list("collection")),
        button("History", () => list("requests")),
        button("Export docs", async () =>
          download("requests.md", docs(await load("collection"))),
        ),
      ),
    ),
    historyList,
    io,
    group(
      "WebSocket & event streams",
      streamUrl,
      bar(
        button("Connect", async () => {
          remote();
          close();
          const socket = /^wss?:/.test(streamUrl.value),
            u = http(streamUrl.value, socket);
          if (socket) stream = new WebSocket(u.href);
          else {
            await permit(u, installed);
            stream = new EventSource(u.href);
          }
          stream.onmessage = (e) => push(e.data);
          stream.onopen = () => push("Connected");
          stream.onerror = () => push("Connection error");
        }),
        button("Disconnect", close),
      ),
      msg,
      button("Send socket message", () => stream.send(msg.value)),
      log,
    ),
  );
}
