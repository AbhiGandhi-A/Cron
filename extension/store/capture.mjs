import { chromium } from "playwright";
import fs from "node:fs";
import { resolve } from "node:path";
const dir = "store/";
fs.mkdirSync(dir, { recursive: true });
const logo =
  '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"><path d="m6 7-5 5 5 5 M18 7l5 5-5 5 M14.5 3l-5 18"/></svg>';
const css = `*{box-sizing:border-box}body{margin:0;font-family:"Segoe UI",Arial,sans-serif;color:#121936}.badge{display:grid;place-items:center;border-radius:26%;background:linear-gradient(135deg,#3730a3,#4f46e5 54%,#818cf8);aspect-ratio:1}.badge svg{width:68%}`;
const browser = await chromium.launch({ channel: "chromium" });
const canvas = await browser.newPage();
if (process.argv.includes("icons")) {
  for (const width of [16, 32, 48, 128]) {
    await canvas.setViewportSize({ width, height: width });
    await canvas.setContent(
      "<style>" +
        css +
        '</style><div class="badge" style="margin:' +
        (width === 128 ? 16 : 0) +
        'px">' +
        logo +
        "</div>",
    );
    await canvas.screenshot({
      omitBackground: true,
      path: "icon" + (width === 48 ? "" : width) + ".png",
    });
  }
  fs.copyFileSync("icon128.png", dir + "icon-128.png");
  await browser.close();
  process.exit(0);
}
const folder = resolve("dist");
const ctx = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  viewport: { width: 438, height: 714 },
  args: ["--disable-extensions-except=" + folder, "--load-extension=" + folder],
});
try {
  const worker =
    ctx.serviceWorkers()[0] ||
    (await ctx.waitForEvent("serviceworker", { timeout: 10000 }));
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(new URL("index.html", worker.url()).href);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const images = [];
  const shots = [
    [
      "home",
      "Chrome side panel",
      "Your tools,<br>one click away.",
      "Search with Ctrl + K or pin your favorites. Keep the page you’re working on in view.",
    ],
    [
      "api",
      "API Tester",
      "Test an API<br>in place.",
      "Build a request, set headers and check the response. Generate a sample API with a signed-in account.",
    ],
    [
      "json",
      "JSON Studio",
      "Make sense<br>of JSON.",
      "Format a response, compare payloads or generate TypeScript types from sample data.",
    ],
    [
      "data",
      "Test Data & Autofill",
      "Create sample<br>records.",
      "Generate test products and export them as JSON, CSV or SQL for your next test run.",
    ],
    [
      "convert",
      "Converters",
      "Small jobs,<br>fewer tabs.",
      "Encode text, convert timestamps and check color values from the same panel.",
    ],
  ];
  const base = `body{background:radial-gradient(ellipse at 85% 25%,#bcc4ff,transparent 49%),linear-gradient(125deg,#fafbff,#eaeaff);height:100vh;overflow:hidden}body:before{content:"";position:absolute;inset:0;background-image:linear-gradient(#4443a00b 1px,transparent 1px),linear-gradient(90deg,#4443a00b 1px,transparent 1px);background-size:44px 44px;mask-image:linear-gradient(90deg,transparent,#000)}.brand{display:flex;align-items:center;gap:15px;font-size:34px;font-weight:750;letter-spacing:-1.5px}.badge{width:54px}section{position:absolute;left:7%;top:9%}h1{font-size:78px;line-height:1.04;letter-spacing:-4px;margin:22px 0 30px}p{font-size:26px;line-height:1.48;max-width:525px;color:#455071}b{display:block;color:#4f46e5;text-transform:uppercase;letter-spacing:2px;font:bold 18px Consolas;margin-top:115px}img{position:absolute;right:9%;top:43px;border-radius:18px;box-shadow:0 0 0 8px #ffffffb0,0 24px 70px #25207942}footer{position:absolute;bottom:70px;left:7%;display:flex;gap:9px}i{height:7px;width:35px;border-radius:10px;background:#c7ccdf}`;
  const brand =
    '<div class="brand"><div class="badge">' + logo + "</div>DevDock</div>";
  async function render(name, width, height, html, extra = "") {
    await canvas.setViewportSize({ width, height });
    await canvas.setContent("<style>" + css + base + extra + "</style>" + html);
    await canvas.screenshot({ path: dir + name + ".png" });
  }
  for (const [i, [key, label, title, body]] of shots.entries()) {
    if (i) {
      if (i > 1) await click("Back to tools");
      await click("Switch theme");
      await click(label);
    }
    if (i === 1) {
      await page
        .getByPlaceholder("https://example.com")
        .fill("https://api.example.com/products");
      await click("GraphQL template");
      await page
        .getByPlaceholder("Request body")
        .fill('{\n  "query": "{ products { id name price } }"\n}');
    }
    if (i === 2) {
      await page
        .getByPlaceholder("Paste JSON")
        .fill('{"id":42,"name":"Notebook","price":12,"inStock":true}');
      await click("Format");
    }
    if (i === 3) {
      await page
        .getByLabel("Data type", { exact: true })
        .selectOption("Products");
      await click("Generate");
    }
    if (i === 4) {
      await page.locator("main textarea").first().fill("Hello, DevDock!");
      await click("Base64 encode");
    }
    await page.mouse.move(0, 0);
    await page.evaluate(() => {
      document.activeElement.blur();
      document.querySelector("main").scrollTop = 0;
    });
    await page.waitForTimeout(450);
    const img =
      '<img src="data:image/png;base64,' +
      (await page.screenshot()).toString("base64") +
      '">';
    images.push(img);
    await render(
      "0" + (i + 1) + "-" + key,
      1280,
      800,
      "<section>" +
        brand +
        "<b>" +
        label +
        "</b><h1>" +
        title +
        "</h1><p>" +
        body +
        "</p></section>" +
        img +
        "<footer>" +
        shots
          .map(
            (_, j) =>
              '<i style="background:' +
              (j === i ? "#4f46e5" : "#c7ccdf") +
              '"></i>',
          )
          .join("") +
        "</footer>",
    );
  }
  await render(
    "promo-small",
    440,
    280,
    "<section>" +
      brand +
      "<h1>Developer tools<br>in your side panel</h1><p>API testing · JSON · Temp mail</p></section>",
    "section{top:13%;left:8%}h1{font-size:39px;letter-spacing:-2px;margin:26px 0 14px}p{font-size:19px;margin:0}.badge{width:44px}",
  );
  await render(
    "promo-marquee",
    1400,
    560,
    "<section>" +
      brand +
      "<h1>Developer tools,<br>right beside<br>your page.</h1></section>" +
      images[0] +
      images[1],
    "section{top:14%}h1{margin-top:48px}img{width:330px;right:25%;top:70px}img:last-child{right:3%;top:142px}",
  );
} finally {
  await ctx.close();
  await browser.close();
}
