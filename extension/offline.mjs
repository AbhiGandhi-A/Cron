import { chromium } from "playwright";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chromium" });
const page = await browser.newPage({
  viewport: { width: 360, height: 780 },
  reducedMotion: "reduce",
});
page.setDefaultTimeout(3000);
const faults = [];
page.on("pageerror", (e) => faults.push(e.message));
page.on("dialog", async (d) => d.accept());
await page.route(/^https?:/, (route) => {
  faults.push("unexpected network request");
  return route.abort();
});
const click = (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
const fill = (placeholder, text) =>
  page.getByPlaceholder(placeholder, { exact: true }).fill(text);
const input = page.locator("main textarea").first();
let checked = 0;
const open = async (name) => {
  await page.keyboard.press("Escape");
  await click(name);
  await page
    .locator("main details")
    .evaluateAll((ds) => ds.forEach((d) => (d.open = true)));
  assert(
    await page
      .locator("main")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    name + " overflows",
  );
};
async function output(label, source, pattern) {
  if (source !== null) await input.fill(source);
  await click(label);
  const area = page.locator(".result").first();
  if (pattern instanceof RegExp)
    assert.match(await area.innerText(), pattern, label);
  else
    assert(
      (await area.innerText()).includes(pattern),
      label + " got " + (await area.innerText()).slice(0, 100),
    );
  checked++;
}
try {
  await page.goto(pathToFileURL(resolve("public/preview.html")).href);
  await open("JSON Studio");
  const example = '{"items":[{"name":"Alpha","id":1},{"id":2}]}';
  for (const [name, result] of Object.entries({
    Format: '"Alpha"',
    Validate: "Valid JSON",
    Minify: example,
    Analyze: "depth",
    TypeScript: '"name"?: string',
    Zod: "optional()",
    Schema: "required",
    Python: "@dataclass",
    Java: "java.util.List",
    Dart: "List<",
    Extract: "Alpha",
    Sort: "items",
    "To YAML": "name: Alpha",
    "To XML": "<name>Alpha</name>",
  }))
    await output(name, example, result);
  await output("Repair", "{abc:1}", '"abc"');
  await output("Remove fields", '{"password":"p","safe":true}', '"safe"');
  assert(!/password/.test(await page.locator(".result").innerText()));
  await output("From CSV", "name,value\nA,1", '"name": "A"');
  await output("To CSV", '[{"id":1}]', "id");
  await output("From XML", "<test>Value</test>", "Value");
  await output("From YAML", "name: Alpha", "Alpha");
  await output("Table", '[{"id":1}]', "id");
  await output("Tree", example, "Root");
  await open("Converters");
  for (const row of [
    ["Base64 encode", "hé", "aMOp"],
    ["Decode", "aMOp", "hé"],
    ["URL encode", "a b", "a%20b"],
    ["URL decode", "%26", "&"],
    ["JWT", "e30.eyJleHAiOjF9.x", "1970"],
    ["SHA-256", "abc", "ba7816bf"],
    ["UUID", "", /[\da-f-]{36}/],
    ["Password", "", /[\w-]{24}/],
    ["HTML encode", "<x>", "&lt;x&gt;"],
    ["HTML decode", "&lt;&gt;", "<>"],
    ["Unicode", "A", "\\u0041"],
    ["Decode Unicode", "\\u0041", "A"],
    ["Case & slug", "Some text", "some-text"],
    ["URL", "https://example.com/?a=1", "example.com"],
    ["User agent", "Mozilla/5.0 (X11) Chrome/120", "Chrome/120"],
    ["Color", "#ffffff", "rgb(255"],
    ["Convert date", "0", "1970"],
    ["Number bases", "255", "ff"],
    ["Bytes", "1024", "1 KiB"],
    ["CSS pixels", "16", '"rem": 1'],
  ])
    await output(...row);
  await input.fill("Toolbox QR");
  await click("Create QR");
  const png = (await page.locator(".result img").getAttribute("src")).split(
    ",",
  )[1];
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "sample.png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    });
  await output("Read QR", null, "Toolbox QR");
  await output("File checksum", null, /[a-f0-9]{64}/);
  await output("Image data URL", null, "data:image/png;base64,");
  await open("Test Data & Autofill");
  await fill("Record count", "3");
  for (const k of [
    "Users",
    "Products",
    "Companies",
    "Dates",
    "Paragraphs",
    "Boundary inputs",
    "Custom JSON",
  ]) {
    await page.getByLabel("Data type").selectOption(k);
    await page.getByPlaceholder("Generated records").fill("");
    await click("Generate");
    assert.equal(
      JSON.parse(await page.getByPlaceholder("Generated records").inputValue())
        .length,
      3,
    );
    checked++;
  }
  await fill("Profile name", "Person");
  await click("Save profile");
  await fill("Generated records", "");
  await click("Load profile");
  await output("SQL inserts", null, "INSERT INTO");
  for (const button of ["JSON", "SQL", "CSV"]) {
    const item = page.waitForEvent("download");
    await click(button);
    assert.equal(await (await item).failure(), null);
    checked++;
  }
  await open("Code & Snippets");
  for (const row of [
    ["SQL", "select * from example", /select\n +\*\nfrom/i],
    ["JavaScript", "let x=42", "let x = 42;"],
    ["HTML", "<html><body>Hello</body></html>", "Hello"],
    ["CSS", "b{color:red}", "color: red;"],
    ["Minify JS", "let  v =  1;", "let v=1;"],
    ["Minify CSS", "b { color:red }", "b{color:red}"],
    ["Minify JSON", '{ "x": 1 }', '{"x":1}'],
    ["Markdown", "# Hello", "Hello"],
    ["CSV editor", "key,value\na,b", "key"],
    ["Statistics", "test", '"words": 1'],
    ["Unique", "a\na\nb", "a\nb"],
    ["Sort", "b\na", "a\nb"],
    ["Calculate", "(4+5)*2", "18"],
    ["Dependencies", '{"dependencies":{"abc":"1"}}', "abc"],
    ["MIME", "css", "text/css"],
    ["HTTP", "404", "Not Found"],
    ["Git", "diff", "git diff"],
  ])
    await output(...row);
  await input.fill("persistent text");
  await fill("Snippet name", "Example snippet");
  await click("Save snippet");
  await input.fill("");
  await click("Example snippet");
  assert.equal(await input.inputValue(), "persistent text");
  await fill("New task", "Check fixture");
  await click("Add task");
  await click("✓ Check fixture");
  await open("Website Quality");
  await click("Check contrast");
  assert.match(await page.locator(".result").innerText(), /normalAA/);
  await open("Frontend Inspector");
  await click("Preview CSS");
  assert.match(await page.locator(".result").innerText(), /Tailwind/);
  await open("Browser Storage");
  await fill("URL", "https://example.org/?utm_medium=ad&ok=1");
  await click("Clean trackers");
  assert.equal(
    await page.getByPlaceholder("URL", { exact: true }).inputValue(),
    "https://example.org/?ok=1",
  );
  assert.deepEqual(faults, []);
  console.log(
    checked +
      " offline result and download checks plus snippets, tasks, contrast, CSS and URL cleanup passed",
  );
} catch (e) {
  console.error(
    "Active tool",
    await page.locator("main h1").textContent(),
    "Notice",
    await page.locator("#notice").innerText(),
    faults,
  );
  throw e;
} finally {
  await browser.close();
}
