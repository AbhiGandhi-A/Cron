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
  const legacy = "https://cronjobs.site/api/public/api_" + "a".repeat(32);
  const updated = legacy.replace("cronjobs.site", "cronjobfree.vercel.app");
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
      apis: [
        { id: "abc", name: "Example API", publicUrl: legacy, isActive: true },
      ],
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
  let registrations = 0;
  let sessionCount = 0,
    stallSession = false;
  let failGuest = true;
  await context.route(/^https?:/, (route) => {
    if (new URL(route.request().url()).pathname === "/fixture")
      return route.fulfill({
        contentType: "text/html",
        body: "<title>QA</title><h1>Page</h1><img><input type=email><input autocomplete=one-time-code><input name=name><input type=password autocomplete=new-password>",
      });
    const path = new URL(route.request().url()).pathname.slice(5);
    if (path === "auth/session") {
      sessionCount++;
      if (stallSession) return;
    }
    if (path === "auth/register") {
      registrations++;
      return route.fulfill({
        status: 400,
        json: { error: "Email already registered" },
      });
    }
    if (path === "auth/signout") {
      fixtures["auth/session"] = {};
      return route.fulfill({ json: { url: "/" } });
    }
    if (path === "auth/callback/credentials") {
      const form = new URLSearchParams(route.request().postData());
      assert.equal(form.get("csrfToken"), "fixture-token");
      assert.equal(form.get("email"), "demo@example.com");
      assert.equal(form.get("json"), "true");
      fixtures["auth/session"] = { user: { email: form.get("email") } };
      return route.fulfill({ json: { url: "/" } });
    }
    if (path === "guest-mail" && failGuest) {
      failGuest = false;
      return route.abort("failed");
    }
    if (path === "generated-apis" && route.request().method() === "POST") {
      const data = route.request().postDataJSON();
      assert.equal(data.authMode, "public");
      assert.deepEqual(data.methods, ["GET"]);
      assert.equal(data.source.body.products.length, 5);
      return route.fulfill({
        json: { api: { publicUrl: legacy } },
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
  const protectedCalls = [];
  panel.on("request", (request) => {
    if (/\/api\/(temp-mail|generated-apis)/.test(request.url()))
      protectedCalls.push(request.method());
  });
  await click("Temp Mail");
  await click("My inbox");
  await panel.getByText(/My inbox requires an account/).waitFor();
  await click("Back to tools");
  await click("Webhooks & Mock APIs");
  await panel.locator(".locked-preview[inert]").waitFor();
  await click("Sign up");
  await panel.getByPlaceholder("Full name").waitFor();
  await click("Create account");
  await panel.getByRole("alert").filter({ hasText: "Enter a name" }).waitFor();
  await panel.getByPlaceholder("Full name").fill("Test User");
  await panel.getByPlaceholder("Email", { exact: true }).fill("test@localhost");
  await click("Create account");
  await panel.getByRole("alert").filter({ hasText: "valid email" }).waitFor();
  await panel
    .getByPlaceholder("Email", { exact: true })
    .fill("Demo@example.com");
  await panel.getByPlaceholder("Password", { exact: true }).fill("short");
  await click("Create account");
  await panel.getByRole("alert").filter({ hasText: "12 to 128" }).waitFor();
  assert.equal(registrations, 0);
  await panel
    .getByPlaceholder("Password", { exact: true })
    .fill("test-only-password");
  await click("Create account");
  await panel.getByText(/already registered/).waitFor();
  assert.equal(registrations, 1);
  assert.equal(
    await panel.getByPlaceholder("Email", { exact: true }).inputValue(),
    "demo@example.com",
  );
  assert.equal(
    await panel.getByPlaceholder("Password", { exact: true }).inputValue(),
    "",
  );
  await panel.getByRole("button", { name: "Sign in", exact: true }).waitFor();
  for (const tool of ["Issues & Debugging", "AI Assistant", "API Tester"]) {
    await click("Back to tools");
    await click(tool);
    await panel.locator(".access-lock svg").waitFor();
  }
  await panel.locator("select").first().selectOption("Direct browser");
  await panel.locator(".access-card").waitFor({ state: "hidden" });
  await click("Generate random API");
  await panel.locator(".access-card").waitFor();
  assert.deepEqual(protectedCalls, []);
  const sessionRequest = panel.waitForRequest("**/api/auth/session");
  await click("Sign in");
  await panel
    .getByPlaceholder("Email", { exact: true })
    .fill("demo@example.com");
  await panel
    .getByPlaceholder("Password", { exact: true })
    .fill("test-only-password");
  await click("Sign in");
  await panel.getByText("Signed in as demo@example.com").waitFor();
  const accountFooter = panel.locator("footer .account");
  assert.equal(await accountFooter.innerText(), "demo@example.com");
  const longName = "Demo Developer With A Very Long Display Name";
  fixtures["auth/session"].user.name = longName;
  await click("Refresh session");
  await accountFooter.getByText(longName).waitFor();
  await panel.setViewportSize({ width: 320, height: 760 });
  assert(
    await panel
      .locator("footer")
      .evaluate((f) => f.scrollWidth <= f.clientWidth),
  );
  await panel.setViewportSize({ width: 1000, height: 850 });
  await panel.reload();
  await accountFooter.getByText(longName).waitFor();
  await click(longName);
  await click("Back to tools");
  await click("Temp Mail");
  await click("Guest inbox");
  await panel.getByText(/Cannot connect to/).waitFor();
  await click("Retry inbox");
  await click("Test mail");
  await panel.getByText("Hello!").waitFor();
  await click("Back to tools");
  await click("API Tester");
  assert.equal(await panel.locator("main a").count(), 0);
  const savedSession = fixtures["auth/session"];
  const requestUrl = panel.getByPlaceholder("https://example.com");
  await requestUrl.fill("https://example.com/draft");
  fixtures["auth/session"] = {};
  await panel.evaluate(() => window.dispatchEvent(new Event("focus")));
  await panel.locator(".access-card").waitFor();
  await accountFooter.getByText("Account / Sign in").waitFor();
  fixtures["auth/session"] = savedSession;
  await panel.evaluate(() => window.dispatchEvent(new Event("focus")));
  await accountFooter.getByText(longName).waitFor();
  await panel.locator(".access-card").waitFor({ state: "hidden" });
  assert.equal(await requestUrl.inputValue(), "https://example.com/draft");
  panel.once("dialog", (d) => d.accept());
  await click("Generate random API");
  await panel.waitForFunction(
    (expected) =>
      document.querySelector('input[placeholder="https://example.com"]')
        ?.value === expected,
    updated,
  );
  await panel
    .getByPlaceholder("https://example.com")
    .fill("https://example.com");
  await click("Send request");
  await panel.getByText(/"httpStatus": 200/).waitFor();
  await click("Back to tools");
  await click("AI Assistant");
  await panel.locator("textarea").fill("Test");
  let prompts = 0;
  const consent = async (dialog) => {
    prompts++;
    if (prompts === 1) await dialog.accept();
    else await dialog.dismiss();
  };
  panel.on("dialog", consent);
  async function sendChat() {
    const reply = panel.waitForResponse("**/api/ai/chat");
    await click("Ask assistant");
    await reply;
    await panel.getByText("Example answer").waitFor();
  }
  await sendChat();
  await panel.locator("textarea").fill("Explain further");
  const follow = panel.waitForRequest("**/api/ai/chat");
  await panel.locator("textarea").press("Enter");
  const followRequest = await follow;
  assert.match(followRequest.postDataJSON().message, /Example answer/);
  await panel.locator(".bubble.answer").nth(1).waitFor();
  const previousSize = panel.viewportSize();
  await panel.setViewportSize({ width: 340, height: 720 });
  fixtures["ai/chat"] = {
    reply:
      "**Site:** https://gemini.google.com\n\n| Metric | Result |\n| --- | --- |\n| **HTML** | One `<h1>` |\n\n## Issues\n1. **Audit** timing\n   - Check waterfall\n\n[bad](javascript:alert(1)) ![x](https://example.com/tracker) <script>bad()</script>",
  };
  await panel.locator("textarea").fill("Check formatting");
  await click("Ask assistant");
  const formatted = panel.locator(".bubble.answer .reply").nth(2);
  await formatted.locator("table").waitFor();
  assert.equal(await formatted.locator("td code").textContent(), "<h1>");
  assert.equal(
    await formatted.locator("script,img,a[href^='javascript:']").count(),
    0,
  );
  assert.equal(await formatted.locator("ol ul,h2,td strong").count(), 3);
  assert.ok(
    await formatted.evaluate((node) => node.scrollWidth <= node.clientWidth),
  );
  fixtures["ai/chat"] = { reply: "Example answer" };
  if (previousSize) await panel.setViewportSize(previousSize);
  await click("New chat");
  assert.equal(await panel.locator(".bubble").count(), 0);
  await panel.reload();
  await click("AI Assistant");
  await panel.locator("textarea").fill("Second message");
  await sendChat();
  assert.equal(prompts, 1);
  await click("Privacy");
  await click("Reset remembered approvals");
  await click("Back to tools");
  await click("AI Assistant");
  await panel.locator("textarea").fill("Cancelled");
  for (const n of [2, 3]) {
    await click("Ask assistant");
    await panel.waitForFunction(
      () => !document.querySelector("main .primary:disabled"),
    );
    assert.equal(prompts, n);
  }
  panel.off("dialog", consent);
  console.log(
    "AI approval retained after reload, reset and cancellation passed",
  );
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
  await panel.getByText("Example API", { exact: true }).click();
  await panel.getByText(updated, { exact: true }).waitFor();
  await click("Test API");
  assert.equal(await requestUrl.inputValue(), updated);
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
  await click("How to use this tool");
  await click("SEO");
  await panel.locator(".guide").filter({ hasText: "canonical URL" }).waitFor();
  assert.equal(await panel.locator(".result").count(), 0);
  await click("Done");
  await click("SEO");
  await result(/"title": "QA"/);
  await click("Run accessibility audit");
  await result(/"violations"/);
  await click("Performance");
  await result(/Core Web Vitals/);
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
  await panel.getByText("Example failure", { exact: true }).waitFor();
  await click("Stop listening");
  await home("Live Console");
  await click("Listen for new errors");
  await panel.locator(".live-state.running").waitFor();
  const calls = [];
  panel.on("request", (r) => {
    if (r.url().endsWith("/ai/chat")) calls.push(r.postData());
  });
  await page.evaluate(() => {
    console.error("Example failure token=do-not-send");
    console.error("Example failure token=do-not-send");
  });
  await panel.getByText(/×2/).waitFor();
  assert.equal(calls.length, 0);
  panel.once("dialog", (d) => d.accept());
  await click("Enable Groq suggestions");
  await panel.locator(".ai-note .reply").getByText("Example answer").waitFor();
  assert.equal(calls.length, 1);
  assert(!calls[0].includes("do-not-send"));
  await page.evaluate(() => console.error("Second live error"));
  await panel
    .locator(".ai-note")
    .filter({ hasText: "Groq · Example answer" })
    .nth(1)
    .waitFor({ timeout: 9500 });
  assert.equal(calls.length, 2);
  await click("Stop Groq suggestions");
  await page.evaluate(() => {
    window.dispatchEvent(
      new ErrorEvent("error", { message: "ReferenceError: missing" }),
    );
    Promise.reject(new Error("Rejected example"));
  });
  await panel.getByText(/ReferenceError: missing/).waitFor();
  await panel.getByText(/Rejected example/).waitFor();
  await click("Stop listening");
  await click("Clear errors");
  await page.evaluate(() => console.error("After stop"));
  await panel.waitForTimeout(700);
  assert.equal(await panel.locator(".error-card").count(), 0);
  console.log(
    "Live updates, grouping, consent, masking, AI suggestions, stop and help passed",
  );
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
  await click(longName);
  await panel.getByText("Signed in as demo@example.com").waitFor();
  stallSession = true;
  const before = sessionCount;
  await click("Refresh session");
  await panel.getByText(/Session check timed out/).waitFor({ timeout: 14000 });
  stallSession = false;
  await panel.evaluate(() => {
    for (let i = 0; i < 5; i++) window.dispatchEvent(new Event("focus"));
  });
  await panel.waitForTimeout(600);
  assert.equal(sessionCount, before + 1);
  assert.equal(await accountFooter.textContent(), longName);
  await click("Refresh session");
  await panel.getByText("Signed in as demo@example.com").waitFor();
  console.log("Timeout, cooldown and explicit recovery passed");
  panel.once("dialog", (d) => d.accept());
  await click("Sign out");
  await accountFooter.getByText("Account / Sign in").waitFor();
  await panel.getByText("Guest mode").waitFor();
  await click("Privacy");
  await click("Local-only mode off");
  await accountFooter.getByText("Local only").waitFor();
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
