import { build } from "esbuild";
import { zipSync } from "fflate";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

const config = {};
for (const file of ["../.env", "../.env.local", ".env", ".env.local"]) {
  if (existsSync(file))
    Object.assign(config, parseEnv(readFileSync(file, "utf8")));
}
const url = new URL(
  process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    config.NEXT_PUBLIC_APP_URL ||
    config.NEXTAUTH_URL ||
    "https://cronjobs.site",
);
// Use the active Vercel deployment for extension requests.
if (url.hostname === "cronjobs.site") {
  url.href = "https://cronjobfree.vercel.app";
}
if (
  url.protocol !== "https:" &&
  !(
    url.protocol === "http:" &&
    ["localhost", "127.0.0.1"].includes(url.hostname)
  )
) {
  throw Error("Use HTTPS or local development HTTP");
}
const manifest = {
  manifest_version: 3,
  name: "DevDock",
  version: "0.3.28",
  description:
    "Test APIs, format JSON, inspect network requests and check temporary email in a Chrome side panel.",
  minimum_chrome_version: "116",
  permissions: [
    "sidePanel",
    "alarms",
    "activeTab",
    "tabs",
    "scripting",
    "contextMenus",
    "storage",
  ],
  optional_permissions: ["cookies", "notifications"],
  optional_host_permissions: ["http://*/*", "https://*/*"],
  devtools_page: "devtools.html",
  icons: {
    16: "icon16.png",
    32: "icon32.png",
    48: "icon.png",
    128: "icon128.png",
  },
  host_permissions: [url.protocol + "//" + url.hostname + "/*"],
  action: { default_title: "Open DevDock" },
  side_panel: { default_path: "index.html" },
  background: { service_worker: "worker.js" },
};
for (const folder of ["dist", "public"]) mkdirSync(folder, { recursive: true });
const bundle = await build({
  entryPoints: ["panel.js"],
  bundle: true,
  write: false,
  minify: true,
  define: { WEBSITE: JSON.stringify(url.origin) },
});
const devtools = await build({
  entryPoints: ["devtools.js"],
  bundle: true,
  write: false,
  minify: true,
});
const vitals = await build({
  entryPoints: ["vitals.js"],
  write: false,
  bundle: true,
  minify: true,
});
const worker = await build({
  entryPoints: ["worker.js"],
  bundle: true,
  write: false,
  minify: true,
  define: { WEBSITE: JSON.stringify(url.origin) },
});
const files = {
  "worker.js": worker.outputFiles[0].contents,
  "axe.min.js": readFileSync("node_modules/axe-core/axe.min.js"),
  "vitals.js": vitals.outputFiles[0].contents,
  "devtools.js": devtools.outputFiles[0].contents,
  "manifest.json": Buffer.from(JSON.stringify(manifest, null, 2)),
  "panel.js": bundle.outputFiles[0].contents,
};
for (const name of [
  "index.html",
  "style.css",
  "devtools.html",
  "regex.js",
  "icon.png",
  "icon16.png",
  "icon32.png",
  "icon128.png",
])
  files[name] = readFileSync(name);
for (const [name, bytes] of Object.entries(files)) {
  writeFileSync("dist/" + name, bytes);
  if (
    ![
      "manifest.json",
      "axe.min.js",
      "vitals.js",
      "worker.js",
      "devtools.js",
      "devtools.html",
    ].includes(name)
  )
    writeFileSync(
      "public/" + (name === "index.html" ? "preview.html" : name),
      bytes,
    );
}
const store = process.env.CHROME_WEB_STORE_URL || config.CHROME_WEB_STORE_URL;
let destination = "#install";
if (store) {
  const listing = new URL(store);
  if (
    listing.origin !== "https://chromewebstore.google.com" ||
    !listing.pathname.startsWith("/detail/")
  )
    throw Error("Expected a Chrome Web Store listing URL");
  destination = listing.href.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
}
writeFileSync(
  "public/index.html",
  readFileSync("landing.html", "utf8")
    .replaceAll("{{STORE}}", () => destination)
    .replaceAll("{{VERSION}}", manifest.version)
    .replaceAll("{{CHROME}}", manifest.minimum_chrome_version),
);
writeFileSync("public/devdock-" + manifest.version + ".zip", zipSync(files));

writeFileSync("public/privacy.html", readFileSync("privacy.html"));
