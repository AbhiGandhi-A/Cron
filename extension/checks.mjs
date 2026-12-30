import assert from "node:assert/strict";
import { redact, http } from "./shared.js";
import share from "./api/share.js";
assert.equal(redact('{"secret":"hidden"}').includes(':"hidden"'), false);
assert.equal(redact({ password: "example" }).password, "[hidden]");
assert.equal(
  redact("https://site.example/?token=abc"),
  "https://site.example/?token=[hidden]",
);
assert.throws(() => http("javascript:alert(1)"));
assert.throws(() => http("https://u:p@example.com"));
const res = {
  setHeader() {},
  status(n) {
    this.code = n;
    return this;
  },
  end() {},
};
delete process.env.TOOLBOX_UPLOAD_TOKEN;
await share({ method: "GET" }, res);
assert.equal(res.code, 503);
process.env.TOOLBOX_UPLOAD_TOKEN = "x".repeat(40);
process.env.BLOB_READ_WRITE_TOKEN = "dummy";
for (const [method, id, status] of [
  ["POST", "", 401],
  ["DELETE", "", 401],
  ["GET", "../bad", 404],
  ["GET", "1000000000000-" + crypto.randomUUID(), 410],
]) {
  await share({ method, headers: {}, query: { id } }, res);
  assert.equal(res.code, status);
}
console.log("Privacy and storage access checks passed");
import { handleShare } from "./api/share.js";
import { PassThrough } from "node:stream";
import { text } from "node:stream/consumers";
const blobs = new Map();
const fake = {
  put(key, bytes, options) {
    assert.equal(options.access, "private");
    blobs.set(key, bytes);
  },
  get(key) {
    return blobs.has(key)
      ? { stream: new Blob([blobs.get(key)]).stream() }
      : null;
  },
  del(key) {
    blobs.delete(key);
  },
};
const headers = { authorization: "Bearer " + process.env.TOOLBOX_UPLOAD_TOKEN };
const response = {
  ...res,
  json(data) {
    this.data = data;
  },
};
await handleShare(
  { headers, method: "POST", body: { data: btoa("hello"), hours: 24 } },
  response,
  fake,
);
assert.equal(response.code, 201);
const query = response.data;
const download = Object.assign(new PassThrough(), { setHeader() {} });
await handleShare({ method: "GET", query }, download, fake);
assert.equal(await text(download), "hello");
await handleShare({ method: "DELETE", headers, query }, response, fake);
assert.equal(response.code, 204);
await handleShare({ method: "GET", query }, response, fake);
assert.equal(response.code, 404);
console.log("Mock Blob upload, retrieval and revocation passed");
let onRequest,
  session = {};
globalThis.chrome = {
  devtools: {
    inspectedWindow: { tabId: 42 },
    network: {
      onNavigated: { addListener() {} },
      onRequestFinished: {
        addListener(fn) {
          onRequest = fn;
        },
      },
    },
  },
  storage: {
    session: {
      async get() {
        return session;
      },
      async set(x) {
        Object.assign(session, x);
      },
    },
  },
};
await import("./devtools.js");
const capture = {
  origin: "https://example.com",
  on: true,
  until: Date.now() + 10000,
  content: true,
  rows: [],
};
session["session:42"] = capture;
const entry = {
  request: {
    url: "https://example.com/items?token=123",
    method: "GET",
    headers: [{ name: "Authorization", value: "private" }],
  },
  response: {
    headers: [],
    content: { mimeType: "application/json", size: 40 },
    status: 200,
  },
  getContent(fn) {
    fn('{"password":"private","ok":true}');
  },
  time: 10,
  startedDateTime: new Date().toISOString(),
};
onRequest({
  ...entry,
  request: { ...entry.request, url: "https://different.example/items" },
});
onRequest(entry);
await new Promise((r) => setImmediate(r));
assert.equal(capture.rows.length, 1);
assert.equal(capture.rows[0].url, "https://example.com/items");
assert(!JSON.stringify(capture.rows).includes("private"));
assert(JSON.parse(capture.rows[0].response).ok);
console.log("DevTools fixture checks passed");
