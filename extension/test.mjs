import { chromium } from "playwright";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({ channel: "chromium" });
try {
  const page = await browser.newPage({
    viewport: { width: 420, height: 1070 },
  });
  page.setDefaultTimeout(3000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  await page.goto(pathToFileURL(resolve("public/preview.html")).href);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.screenshot({ path: "/tmp/panel.png" });
  for (const width of [320, 380, 420, 850]) {
    await page.setViewportSize({ width, height: 850 });
    assert(
      await page.evaluate(() =>
        ["main", "header", "footer"].every((tag) => {
          const node = document.querySelector(tag);
          return node.scrollWidth <= node.clientWidth;
        }),
      ),
    );
  }
  await click("Switch theme");
  await page.keyboard.press("Control+k");
  await page.keyboard.type("JSON");
  await page.keyboard.press("Enter");
  await page.getByPlaceholder("Paste JSON").fill('{"test":1}');
  await click("Format");
  assert.match(await page.locator("pre").innerText(), /"test": 1/);
  await click("Minimize DevDock");
  await page.waitForSelector("#panel[hidden]", { state: "attached" });
  await page.waitForTimeout(350);
  await page.mouse.click(829, 425);
  await page.locator("#panel").waitFor();
  assert.equal(
    await page.getByPlaceholder("Paste JSON").inputValue(),
    '{"test":1}',
  );
  await click("Remove favorite");
  await page.reload();
  assert.equal(await page.locator(".grid button").count(), 3);
  assert.equal(await page.locator("html").getAttribute("class"), "dark");
  await click("Workspace");
  await page.getByPlaceholder("New workspace name").fill("Demo");
  await click("Create workspace");
  assert.equal(await page.locator(".grid button").count(), 4);
  await click("Account / Sign in");
  await page
    .getByText("Install the extension to sign in or create an account.")
    .waitFor();
  await page.keyboard.press("Escape");
  for (let i = 0; i < 14; i++) {
    await page.locator(".tool").nth(i).click();
    await click("How to use this tool");
    await page.locator(".guide").waitFor();
    await click("Done");
    await click("Back to tools");
  }
  assert.deepEqual(errors, []);
  console.log("Browser checks passed");
} finally {
  await browser.close();
}
