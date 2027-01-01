import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { Validator } from "@cfworker/json-schema";
import { schema, type, model } from "./models.js";
import { importCollection, exportCollection, operations } from "./formats.js";
import { curl, asCurl } from "./tester.js";
import { redact } from "./shared.js";
import { difference, password } from "./studio.js";
import { transform } from "esbuild";
const sample = [
  {
    id: 1,
    items: [{ class: true, tag: "x", "a-b": 1, "a b": true }],
    nullable: null,
  },
  { id: "a", items: [{ class: false }], optional: true, nullable: 2 },
];
test("inference handles nested arrays, missing fields and nulls", () => {
  const v = new Validator(schema(sample));
  assert(v.validate(sample).valid);
  assert(!v.validate([{ id: 1, items: [{ class: 1 }] }]).valid);
  assert.match(type(sample), /"optional"\?: boolean/);
  assert.match(type(sample, true), /z.union/);
  assert.equal(type([]), "Array<unknown>");
  assert.equal(type(null, true), "z.null()");
});
test("TypeScript and Zod generation parses", async () => {
  for (const v of [
    sample,
    { "k\nk": true },
    [],
    null,
    42,
    JSON.parse('{"__proto__":2}'),
  ]) {
    await transform("type Model = " + type(v), { loader: "ts" });
    await transform("const Model = " + type(v, true), { loader: "ts" });
  }
});
for (const language of ["Java", "Python", "Dart"])
  test("nested " + language + " classes and identifiers", () => {
    const result = model(sample, language);
    assert.match(
      result,
      /class Model_value|class Model_valueItem|class ModelItem/,
    );
    assert.match(result, /field_class/);
    assert.match(result, /a_b_2/);
    assert.match(result, /class Model/);
  });
const postman = {
  info: { name: "Tests" },
  item: [
    {
      name: "Items",
      item: [
        {
          name: "Query",
          request: {
            url: {
              protocol: "https",
              host: ["example", "org"],
              path: ["a"],
              query: [
                { key: "q", value: "yes" },
                { key: "unused", disabled: true },
              ],
            },
            header: [{ key: "Authorization", value: "sensitive" }],
          },
        },
        {
          name: "Body",
          request: {
            method: "POST",
            url: "https://example.org",
            body: {
              mode: "graphql",
              graphql: { query: "query Test", variables: "{}" },
            },
          },
        },
        {
          name: "Form",
          request: {
            method: "POST",
            url: "https://example.org",
            body: {
              mode: "urlencoded",
              urlencoded: [{ key: "one", value: "x y" }],
            },
          },
        },
      ],
    },
  ],
};
test("Postman v2.1 import, folder export, query and redaction", () => {
  const rows = importCollection(JSON.stringify(postman));
  assert.equal(rows[0].url, "https://example.org/a?q=yes");
  assert.equal(rows[0].headers.Authorization, "[hidden]");
  assert.deepEqual(JSON.parse(rows[1].body).variables, {});
  assert.equal(rows[2].body, "one=x+y");
  const out = exportCollection(rows, "Tests");
  assert.equal(out.item[0].name, "Items");
  assert.deepEqual(importCollection(JSON.stringify(out)), rows);
});
test("OpenAPI YAML resolves local schema references and path examples", () => {
  const [item] = operations(
    "openapi: 3.0.0\nservers: [{url: 'https://example.org'}]\npaths:\n  /items/{id}:\n    post:\n      parameters: [{name: id, in: path, example: 42}]\n      requestBody:\n        content:\n          application/json:\n            schema: {$ref: '#/components/schemas/A'}\ncomponents:\n  schemas:\n    A: {properties: {title: {example: Hi}}}",
  );
  assert.equal(item.request.url, "https://example.org/items/42");
  assert.deepEqual(item.request.body, { title: "Hi" });
});
test("Swagger JSON and unsupported reference", () => {
  assert.equal(
    operations(
      JSON.stringify({
        host: "example.org",
        basePath: "/v2",
        paths: { "/users": { get: {} } },
      }),
    )[0].request.url,
    "https://example.org/v2/users",
  );
  assert.throws(() =>
    operations(
      'paths: { /x: { get: {parameters: [{$ref: "https://example.org"}]}}}',
    ),
  );
});
test("cURL quoted apostrophes, nested data and rejection of unsupported inputs", () => {
  const r = {
    method: "POST",
    url: "https://example.org",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user: "O'Neil" }),
  };
  assert.deepEqual(curl(asCurl(r)), r);
  assert.throws(() => curl("curl -H missing https://example.org"));
  assert.throws(() => curl("curl --unsupported https://example.org"));
});
test("mask nested data in exports and diffs", () => {
  assert.doesNotMatch(
    difference("", redact('{"items":[{"secret":"sample"}]}')),
    /sample/,
  );
  assert.match(password(), /^[A-Za-z0-9_-]{24}$/);
});
if (process.env.CHECK_COMPILERS)
  test("generated model sources compile with javac and Python", () => {
    const dir = mkdtempSync(join(tmpdir(), "models-"));
    try {
      for (const [lang, filename, bin, args] of [
        ["Java", "Model.java", "javac", []],
        ["Python", "model.py", "python3", ["-m", "py_compile"]],
      ]) {
        writeFileSync(join(dir, filename), model(sample, lang));
        execFileSync(bin, [...args, filename], { cwd: dir });
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
import { checkWatches } from "./alerts.js";
test("watcher detects new IDs once, redacts notification content, expires and backs off", async (t) => {
  const key = "watch:guest-mail";
  const db = { [key]: { id: "local", until: 1000000, ids: ["old"] } };
  const log = [];
  const browser = {
    storage: {
      session: {
        get: async (keys) => (Array.isArray(keys) ? db : { [keys]: db[keys] }),
        remove: async (k) => delete db[k],
        set: async (v) => Object.assign(db, v),
      },
    },
    permissions: { contains: async () => true },
    notifications: { create: async (n) => log.push(n) },
    alarms: { clear() {} },
  };
  const requests = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      messages: [{ id: "old" }, { id: "new", subject: "Private subject" }],
    }),
  );
  await checkWatches(browser, "https://example.org", 1);
  await checkWatches(browser, "https://example.org", 2);
  assert.equal(log.length, 1);
  assert(!JSON.stringify(log).includes("Private subject"));
  requests.mock.mockImplementation(
    async () => new Response("", { status: 429 }),
  );
  await checkWatches(browser, "https://example.org", 3);
  await checkWatches(browser, "https://example.org", 4);
  assert.equal(requests.mock.callCount(), 3);
  await checkWatches(browser, "https://example.org", 1000001);
  assert.equal(db[key], undefined);
});
import { importHar, exportHar, redirectPaths } from "./har.js";
test("HAR metadata excludes cookies and query secrets, optional JSON roundtrips, redirect cycles terminate", () => {
  const row = {
    url: "https://example.org/one?key=secret",
    method: "POST",
    headers: { Cookie: "sensitive", Accept: "application/json" },
    start: 10000,
    ms: 100,
    status: 302,
    redirect: "https://example.org/two",
    body: '{"password":"sensitive","item":4}',
  };
  const har = exportHar([row], true);
  assert.doesNotMatch(JSON.stringify(har), /sensitive|key=secret/);
  assert.match(importHar(har)[0].body, /"item":4/);
  assert.equal(importHar(exportHar([row]))[0].body, "");
  const a = importHar(har)[0];
  assert.equal(
    redirectPaths([a, { url: a.redirect, redirect: a.url }])[0].loop,
    true,
  );
});

test("approvals stay local to an action and origin and can be revoked", async () => {
  const { approve, resetApprovals, toggleChanges } =
    await import("./confirmations.js");
  const storage = Object.create({
    setItem(key, value) {
      this[key] = value;
    },
    getItem(key) {
      return this[key];
    },
    removeItem(key) {
      delete this[key];
    },
  });
  const prompts = [];
  const originalStorage = Object.getOwnPropertyDescriptor(
    globalThis,
    "localStorage",
  );
  const originalConfirm = globalThis.confirm;
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: storage,
  });
  globalThis.confirm = (text) => {
    prompts.push(text);
    return true;
  };
  try {
    const site = "https://example.com";
    approve("fill", "input", site + "/private?secret=123");
    approve("fill", "input", site + "/other");
    assert.equal(prompts.length, 1);
    assert(!JSON.stringify(storage).includes("private"));
    approve("fill", "input", "https://other.example.com");
    approve("capture", "input", site);
    assert.equal(prompts.length, 3);
    const remove = () => approve("delete", "Delete?", site, true);
    remove();
    remove();
    assert.equal(prompts.length, 5);
    toggleChanges();
    remove();
    remove();
    assert.equal(prompts.length, 6);
    toggleChanges();
    remove();
    approve("fill", "input", site);
    assert.equal(prompts.length, 7);
    resetApprovals();
    assert.deepEqual(Object.keys(storage), []);
  } finally {
    if (originalStorage)
      Object.defineProperty(globalThis, "localStorage", originalStorage);
    else delete globalThis.localStorage;
    if (originalConfirm) globalThis.confirm = originalConfirm;
    else delete globalThis.confirm;
  }
});
