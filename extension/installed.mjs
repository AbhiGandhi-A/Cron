import { chromium } from "playwright";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const folder = resolve("dist");
const context = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  args: ["--disable-extensions-except=" + folder, "--load-extension=" + folder],
});
try {
  const worker =
    context.serviceWorkers()[0] ||
    (await context.waitForEvent("serviceworker", { timeout: 5000 }));
  const base = new URL(worker.url()).host;
  const panel = await context.newPage();
  panel.setDefaultTimeout(4000);
  const errors = [];
  panel.on("pageerror", (e) => errors.push(e.message));
  const fixtures = {
    "auth/session": {},
    "auth/csrf": { csrfToken: "fixture-token" },
    "guest-mail": { mailbox: { publicAddress: "guest@example.com" } },
    "guest-mail/messages": { messages: [{ _id: "1", subject: "Test mail" }] },
    "guest-mail/messages/1": { message: { textBody: "Hello!" } },
    "ai/chat": { reply: "Example answer" },
    "test-urls": {
      testUrls: [
        { _id: "abc", name: "My hook", token: "fixture", isActive: true },
      ],
    },
    "test-urls/abc/requests": {
      requests: [{ _id: "test", method: "POST", body: { ok: true } }],
    },
    "generated-apis": {
      apis: [{ id: "abc", name: "Example API", isActive: true }],
    },
    "ai/issues": {
      issues: [
        {
          id: "abc",
          title: "Failed request",
          message: "Failed",
          severity: "medium",
        },
      ],
    },
    "temp-mail": {
      mailbox: { publicAddress: "account@example.com", mailboxToken: "fake" },
    },
    "temp-mail/messages": { messages: [{ _id: "123", subject: "Code" }] },
    "temp-mail/messages/123": { message: { textBody: "Your code is 123456" } },
    "temp-mail/messages/123/read": { read: true },
    "api-tester": { httpStatus: 200, responseBody: "example" },
  };
  await context.route(/^https?:/, (route) => {
    if (new URL(route.request().url()).pathname === "/fixture")
      return route.fulfill({
        contentType: "text/html",
        body: "<title>QA</title><h1>Page</h1><img><input type=email><input autocomplete=one-time-code><input name=name><input type=password autocomplete=new-password>",
      });
    const path = new URL(route.request().url()).pathname.slice(5);
    if (path === "auth/callback/credentials") {
      const form = new URLSearchParams(route.request().postData());
      assert.equal(form.get("csrfToken"), "fixture-token");
      assert.equal(form.get("email"), "demo@example.com");
      assert.equal(form.get("json"), "true");
      fixtures["auth/session"] = { user: { email: form.get("email") } };
      return route.fulfill({ json: { url: "/" } });
    }
    if (path === "generated-apis" && route.request().method() === "POST") {
      const data = route.request().postDataJSON();
      assert.equal(data.authMode, "public");
      assert.deepEqual(data.methods, ["GET"]);
      assert.equal(data.source.body.products.length, 5);
      return route.fulfill({
        json: { api: { publicUrl: "https://example.com/api/public/sample" } },
      });
    }
    return fixtures[path]
      ? route.fulfill({ json: fixtures[path] })
      : route.abort();
  });
  await panel.goto("chrome-extension://" + base + "/index.html");
  const click = (name) =>
    panel
      .getByRole("button", { name, exact: true })
      .first()
      .dispatchEvent("click");
  assert.equal(
    await worker.evaluate(
      async () => (await chrome.sidePanel.getOptions({})).path,
    ),
    "index.html",
  );
  const sessionRequest = panel.waitForRequest("**/api/auth/session");
  await click("Account / Sign in");
  await panel
    .getByPlaceholder("Email", { exact: true })
    .fill("demo@example.com");
  await panel
    .getByPlaceholder("Password", { exact: true })
    .fill("test-only-password");
  await click("Sign in");
  await panel.getByText("Signed in as demo@example.com").waitFor();
  await click("Back to tools");
  await click("Temp Mail");
  await click("Guest inbox");
  await click("Test mail");
  await panel.getByText("Hello!").waitFor();
  await click("Back to tools");
  await click("API Tester");
  assert.equal(await panel.locator("main a").count(), 0);
  panel.once("dialog", (d) => d.accept());
  await click("Generate random API");
  await panel.waitForFunction(
    () =>
      document.querySelector('input[placeholder="https://example.com"]')
        ?.value === "https://example.com/api/public/sample",
  );
  await panel
    .getByPlaceholder("https://example.com")
    .fill("https://example.com");
  await click("Send request");
  await panel.getByText(/"httpStatus": 200/).waitFor();
  await click("Back to tools");
  await click("AI Assistant");
  await panel.locator("textarea").fill("Test");
  panel.once("dialog", (dialog) => dialog.accept());
  await click("Ask assistant");
  await panel.getByText("Example answer").waitFor();
  await panel.evaluate(async () =>
    chrome.storage.session.set({
      ["selection" + (await chrome.windows.getCurrent()).id]: {
        id: "json",
        value: '{"a":1}',
      },
    }),
  );
  await panel.getByText(/"a": 1/).waitFor();
  const result = async (pattern) => {
    try {
      await panel.locator(".result").filter({ hasText: pattern }).waitFor();
    } catch (e) {
      throw Error(
        "Missing result " +
          pattern +
          " " +
          (await panel.locator("#notice").innerText()) +
          " " +
          errors.join(" "),
      );
    }
  };

  const home = async (name) => {
    await click("Back to tools");
    await click(name);
  };
  await panel.getByText("Generate models", { exact: true }).click();
  await click("TypeScript");
  await result(/type Model/);
  await panel.getByText("Compare & validate schema", { exact: true }).click();
  await panel
    .getByPlaceholder("Second value or schema")
    .fill('{"type":"object"}');
  await click("Check schema");
  await result(/"valid": true/);
  await home("Converters");
  await panel.getByPlaceholder("Text to convert").fill("abc123");
  await click("Base64 encode");
  await result("YWJjMTIz");
  await panel.getByText("Regular expression", { exact: true }).click();
  await panel.getByPlaceholder("Regular expression").fill("[0-9]+");
  await click("Test pattern");
  await result(/"index": 3/);
  await home("Test Data & Autofill");
  await click("Generate");
  assert.match(
    await panel.getByPlaceholder("Generated records").inputValue(),
    /example.com/,
  );
  await home("Code & Snippets");
  await panel.getByPlaceholder("Code or notes").fill("const a=42");
  await panel.getByText("Format, preview & compare", { exact: true }).click();
  await click("JavaScript");
  await result(/const a = 42;/);
  await home("API Tester");
  await panel.getByText("cURL, Postman & OpenAPI", { exact: true }).click();
  await panel
    .getByPlaceholder("Paste cURL, Postman or OpenAPI JSON")
    .fill(
      "curl -X POST https://example.com/items -H 'Authorization: Bearer abc123' -d '{}'",
    );
  await click("Import cURL");
  await click("Export cURL");
  await result(/hidden/);
  assert.doesNotMatch(await panel.locator(".result").innerText(), /abc123/);
  await home("Temp Mail");
  await click("My inbox");
  await click("Code");
  await panel.getByRole("button", { name: "Copy 123456" }).waitFor();
  await click("Mark read");
  await home("Webhooks & Mock APIs");
  await click("List webhooks");
  await panel.getByText("My hook", { exact: true }).click();
  await click("Watch requests");
  await panel.getByText("Requests · 1").waitFor();
  await click("List APIs");
  await panel.getByText("Example API", { exact: true }).waitFor();
  await home("Issues & Debugging");
  await click("Find issues");
  await panel.getByText(/Failed request × 1/).waitFor();
  await home("API Tester");
  const site = (await sessionRequest).url();
  const page = await context.newPage();
  await page.goto(new URL("/fixture", site).href);
  await page.bringToFront();
  await home("Temp Mail");
  await click("My inbox");
  await click("New identity");
  panel.once("dialog", (d) => d.accept());
  await click("Fill registration");
  await panel.getByText("3 fields filled").waitFor();
  assert.equal(
    await page.locator("[type=email]").inputValue(),
    "account@example.com",
  );
  assert.equal((await page.locator("[type=password]").inputValue()).length, 24);
  await click("Code");
  panel.once("dialog", (d) => d.accept());
  await click("Fill OTP");
  await page.waitForFunction(
    () =>
      document.querySelector("[autocomplete=one-time-code]").value === "123456",
  );
  await home("Website Quality");
  await click("SEO");
  await result(/"title": "QA"/);
  await click("Run accessibility audit");
  await result(/"violations"/);
  await click("Performance");
  await result(/"coreWebVitals"/);
  await home("Frontend Inspector");
  await click("Inspect");
  await result(/"xpath"/);
  await home("Browser Storage");
  await click("Keys");
  await result(/\[\]/);
  await home("Network Inspector");
  await panel.getByText("Page errors", { exact: true }).dispatchEvent("click");
  panel.once("dialog", (dialog) => dialog.accept());
  await click("Listen for new errors");
  await panel.locator("#notice").filter({ hasText: "Listening" }).waitFor();
  await page.evaluate(() => console.error("Example failure"));
  await click("Read errors");
  await panel.getByText("Example failure", { exact: true }).waitFor();
  await click("Stop listening");
  await page.close();
  await home("Code & Snippets");
  await panel.getByPlaceholder("Code or notes").fill("test note");
  await click("Save locally");
  await click("Settings");
  const sharing = panel.getByText("Sharing, sync & backup", { exact: true });
  await sharing.click();
  await click("Prepare workspace backup");
  await panel.waitForFunction(() =>
    document.querySelector("textarea")?.value.includes("test note"),
  );
  const data = JSON.parse(await panel.locator("textarea").inputValue());
  data.notes = "restored text";
  await panel.getByLabel("File up to 1 MiB").setInputFiles({
    name: "workspace.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
  panel.once("dialog", (d) => d.accept());
  await click("Restore workspace from downloaded file");
  await click("Code & Snippets");
  assert.equal(
    await panel.getByPlaceholder("Code or notes").inputValue(),
    "restored text",
  );
  await click("Settings");
  await sharing.click();
  await click("Sync theme & favorites to Chrome");
  await panel.getByText("Synced", { exact: true }).waitFor();
  assert(
    (
      await panel.evaluate(async () => chrome.storage.sync.get("toolbox"))
    ).toolbox.favorites.includes("json"),
  );
  await click("Privacy");
  await click("Local-only mode off");
  await home("Temp Mail");
  await click("Guest inbox");
  await panel.getByText("Local-only mode is enabled").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Unpacked extension checks passed with mocked website API responses",
  );
} finally {
  await context.close();
}
