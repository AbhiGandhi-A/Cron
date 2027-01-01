import { chromium } from "playwright";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import {
  mkdtempSync,
  rmSync,
  cpSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
const folder = mkdtempSync(join(tmpdir(), "toolbox-tab-"));
let context;
const server = createServer((req, res) => {
  if (req.url === "/items") {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ item: "Sample", password: "never-export" }));
    return;
  }
  if (req.url === "/missing") {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader("content-type", "text/html");
  res.end(
    '<!DOCTYPE html><title>Fixture</title><h1>Title</h1><input id="email" type="email"><input name="name"><a href="/missing">Link</a>',
  );
});
try {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  cpSync(resolve("dist"), folder, { recursive: true });
  // Probe only the temporary test bundle so we can check the native side panel.
  const script = join(folder, "panel.js");
  writeFileSync(
    script,
    readFileSync(script, "utf8") +
      `
    setTimeout(()=>{
      if(document.querySelector('textarea[placeholder="Paste JSON"]')?.value==='{"draft":1}')
        chrome.storage.session.set({draftRestored:true})
    },400)
  `,
  );
  const manifest = JSON.parse(readFileSync(join(folder, "manifest.json")));
  manifest.host_permissions.push("http://127.0.0.1/*");
  writeFileSync(join(folder, "manifest.json"), JSON.stringify(manifest));
  context = await chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    args: [
      "--load-extension=" + folder,
      "--disable-extensions-except=" + folder,
      "--auto-open-devtools-for-tabs",
    ],
  });
  const worker =
    context.serviceWorkers()[0] ||
    (await context.waitForEvent("serviceworker"));
  const panel = await context.newPage();
  panel.setDefaultTimeout(4000);
  const errors = [];
  panel.on("pageerror", (e) => errors.push(e.message));
  panel.on("dialog", (d) => d.accept());
  await panel.route("**/api/auth/session", (r) =>
    r.fulfill({ json: { user: { name: "Demo" } } }),
  );
  const prompts = [];
  await panel.route("**/api/ai/chat", (r) => {
    prompts.push(r.request().postDataJSON().message);
    return r.fulfill({ json: { reply: "Fixture analyzed" } });
  });
  await panel.goto(
    "chrome-extension://" + new URL(worker.url()).host + "/index.html",
  );
  const page = await context.newPage();
  await page.goto(origin);
  await page.bringToFront();
  const click = (name) =>
    panel
      .getByRole("button", { name, exact: true })
      .first()
      .dispatchEvent("click");
  const home = async (name) => {
    await click("Back to tools");
    await click(name);
  };
  const open = (title) =>
    panel.getByText(title, { exact: true }).dispatchEvent("click");
  const result = async (match) =>
    panel.locator(".result").filter({ hasText: match }).waitFor();
  await panel.waitForTimeout(500);
  // The fixture permission covers 127.0.0.1 only. Simulate a tab change
  // to a different website while keeping the same panel instance open.
  await page.goto(origin.replace("127.0.0.1", "localhost"));
  await panel.locator(".site-strip").filter({ hasText: "localhost" }).waitFor();
  await panel.evaluate(() => {
    window.requestedOrigins = [];
    sessionStorage.grantCount = "0";
    chrome.permissions.request = async (request) => {
      window.requestedOrigins.push(request.origins);
      sessionStorage.grantCount = String(window.requestedOrigins.length);
      return false;
    };
  });
  await click("Website Quality");
  await click("SEO");
  await panel.getByText("Grant site access", { exact: true }).waitFor();
  await click("Grant site access");
  await panel.getByText(/Access declined/).waitFor();
  assert.deepEqual(await panel.evaluate(() => window.requestedOrigins), [
    ["http://localhost/*"],
  ]);
  await page.goto(origin);
  await panel
    .locator(".site-strip.allowed")
    .filter({ hasText: "127.0.0.1" })
    .waitFor();
  await panel
    .getByText("Grant site access", { exact: true })
    .waitFor({ state: "hidden" });
  await click("SEO");
  await result(/Fixture/);
  console.log(
    "Current host, scoped grant request, denial and authorized SEO passed",
  );
  await click("Back to tools");
  await click("JSON Studio");
  await panel.getByPlaceholder("Paste JSON").fill('{"draft":1}');
  await page.bringToFront();
  await click("Minimize DevDock");
  await page.waitForFunction(
    () =>
      document.elementFromPoint(innerWidth - 15, innerHeight / 2)?.style
        .zIndex === "2147483647",
    null,
    { timeout: 4000 },
  );
  await page.waitForTimeout(500);
  const size = page.viewportSize();
  await page.mouse.click(size.width - 15, size.height / 2);
  await page.waitForFunction(
    () =>
      document.elementFromPoint(innerWidth - 15, innerHeight / 2)?.style
        .zIndex !== "2147483647",
    null,
    { timeout: 4000 },
  );
  await panel.waitForFunction(
    async () =>
      (await chrome.storage.session.get("draftRestored")).draftRestored,
  );
  console.log("Native edge click and draft restoration passed");
  await panel.reload();
  await page.bringToFront();
  await click("Home");
  await click("Test Data & Autofill");
  await click("Generate");
  await open("Profiles & autofill");
  await click("Fill empty fields");
  await result(/"filled": 2/);
  assert.match(await page.locator("#email").inputValue(), /@example.com$/);
  await home("Browser Storage");
  await panel
    .getByPlaceholder("Storage key")
    .evaluate((e) => (e.value = "item"));
  await panel
    .getByPlaceholder("New value")
    .evaluate((e) => (e.value = "sample"));
  await click("Set");
  await result("Done");
  assert.equal(await page.evaluate(() => localStorage.item), "sample");
  await click("Read");
  await result("sample");
  await click("Remove");
  await result("Done");
  assert.equal(await page.evaluate(() => localStorage.item), undefined);
  await home("Frontend Inspector");
  await open("Temporary styles");
  await click("Outline");
  await result("Applied");
  assert.equal(
    await page.locator("h1").evaluate((n) => getComputedStyle(n).outlineStyle),
    "solid",
  );
  await click("Outline");
  await result("Overlay removed");
  await click("Pick element");
  await panel.getByText(/Click an element within/).waitFor();
  await page.locator("h1").click();
  await panel.waitForFunction(() =>
    document.querySelector("main input").value.includes("h1"),
  );
  await home("Website Quality");
  await open("Site files & links");
  await click("List same-site links");
  await click(origin + "/missing");
  await result("404");
  console.log(
    "Chrome autofill, storage mutations, CSS toggle, element picker and link checks passed",
  );
  await home("Live Console");
  await page.route("**/timeout*", (r) => r.abort("timedout"));
  await page.evaluate(() =>
    fetch("/timeout?token=never-export").catch(() => {}),
  );
  await click("Listen for new errors");
  await panel.getByText(/DevTools connected/).waitFor({ timeout: 7000 });
  await page.evaluate(() =>
    fetch("http://localhost:" + location.port + "/timeout?token=never-export", {
      method: "POST",
      body: "never-export",
    }).catch(() => {}),
  );
  await panel.waitForTimeout(1400);

  await panel
    .getByText(/GET net::ERR_TIMED_OUT/)
    .first()
    .waitFor();
  await panel
    .getByText(/POST net::ERR_TIMED_OUT/)
    .first()
    .waitFor();
  assert(
    !(await panel.locator(".error-feed").innerText()).includes("never-export"),
  );
  await click("Clear errors");
  await page.evaluate(() => fetch("/missing").catch(() => {}));
  await panel
    .getByText(/GET HTTP 404/)
    .first()
    .waitFor();
  await click("Stop listening");
  await click("Clear errors");
  await page.evaluate(() => fetch("/timeout").catch(() => {}));
  await panel.waitForTimeout(700);
  assert.equal(await panel.locator(".error-card").count(), 0);
  console.log(
    "DevTools history, live cross-origin timeout, redaction, 404 and stop passed",
  );
  await page.evaluate(() => {
    document.querySelector("input").value = "never-export";
    location.hash = "install";
  });
  await home("AI Assistant");
  await panel.locator(".site-strip.allowed").waitFor();
  await panel
    .getByPlaceholder("Ask a development question")
    .evaluate((t) => (t.value = "analyze my current website error"));
  await click("Ask assistant");
  await panel.getByText("Fixture analyzed").waitFor();
  assert(
    prompts[0].includes(origin) &&
      prompts[0].includes("Fixture") &&
      prompts[0].includes("ERR_TIMED_OUT"),
  );
  assert(!prompts[0].includes("never-export"));
  await click("Analyze current page");
  await panel.getByText("Fixture analyzed").nth(1).waitFor();
  assert.equal(
    await panel.evaluate(() => Number(sessionStorage.grantCount)),
    1,
  );
  console.log(
    "Current-page diagnostics, DevTools failures, no form data and shared site access passed",
  );
  await home("Network Inspector");
  await click("Include JSON");
  await panel.getByText(/Listening · keep DevTools open/).waitFor();
  await page.evaluate(() => fetch("/items").then((r) => r.json()));
  await panel
    .locator("summary")
    .filter({ hasText: "/items" })
    .first()
    .waitFor({ timeout: 9000 });
  await panel
    .locator("summary")
    .filter({ hasText: "/items" })
    .first()
    .dispatchEvent("click");
  assert.match(await panel.locator("main pre").last().textContent(), /Sample/);
  assert(!(await panel.locator("main").textContent()).includes("never-export"));
  await click("Edit request");
  assert.equal(
    await panel.getByPlaceholder("https://example.com").inputValue(),
    origin + "/items",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Chrome DevTools capture, redaction and transfer to tester passed",
  );
} finally {
  await context?.close();
  server.closeAllConnections();
  server.close();
  rmSync(folder, { recursive: true, force: true });
}
