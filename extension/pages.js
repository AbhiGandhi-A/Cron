import { approve } from "./confirmations.js";
import { run, tab, remote, http, redact, download } from "./shared.js";
import { formatHex, formatRgb, parse as color, wcagContrast } from "culori";
import DOMPurify from "dompurify";

async function inspect(kind, opts) {
  try {
    const all = (sel) => [...document.querySelectorAll(sel)];
    const nodes = all("body *").slice(0, 2000);
    const css = getComputedStyle;
    const unique = (arr) => [...new Set(arr)];
    const selector = (n) => {
      const path = [];
      while (n && n !== document.documentElement) {
        if (n.id) {
          path.unshift("#" + CSS.escape(n.id));
          break;
        }
        path.unshift(
          n.localName +
            ":nth-child(" +
            ([...n.parentElement.children].indexOf(n) + 1) +
            ")",
        );
        n = n.parentElement;
      }
      return path.join(" > ") || "html";
    };
    const xpath = (n) =>
      !n
        ? ""
        : "/" +
          [
            ...(function* (node) {
              while (node) {
                yield node;
                node = node.parentElement;
              }
            })(n),
          ]
            .reverse()
            .map(
              (e) =>
                e.localName +
                "[" +
                ([...e.parentNode.children]
                  .filter((x) => x.localName === e.localName)
                  .indexOf(e) +
                  1) +
                "]",
            )
            .join("/");
    const meta = all("meta[name],meta[property]").map((n) => [
      n.name || n.getAttribute("property"),
      n.content,
    ]);
    const labels = (n) =>
      n.getAttribute("aria-label") ||
      n.innerText?.trim().slice(0, 80) ||
      selector(n);
    if (kind === "Pick element") {
      return await new Promise((resolve) => {
        const end = () => {
          window.removeEventListener("click", pick, true);
          clearTimeout(timer);
        };
        const pick = (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
          end();
          resolve(selector(e.target));
        };
        const timer = setTimeout(() => {
          end();
          resolve("Selection timed out");
        }, 15000);
        window.addEventListener("click", pick, true);
      });
    }
    if (kind === "Inspect element") {
      const n = document.querySelector(opts),
        s = css(n),
        box = n.getBoundingClientRect();
      return {
        selector: selector(n),
        xpath: xpath(n),
        box: box.toJSON(),
        font: s.font,
        color: s.color,
        margin: s.margin,
        padding: s.padding,
        styles: Object.fromEntries(
          [...s].map((k) => [k, s.getPropertyValue(k)]),
        ),
      };
    }
    if (kind === "Colors & fonts")
      return {
        colors: unique(
          nodes.flatMap((n) => [css(n).color, css(n).backgroundColor]),
        ),
        fonts: unique(
          nodes.map(
            (n) =>
              css(n).fontFamily +
              " · " +
              css(n).fontWeight +
              " · " +
              css(n).fontSize,
          ),
        ),
      };
    if (kind === "Layout problems")
      return {
        overflow: nodes
          .filter(
            (n) =>
              n.getBoundingClientRect().right > innerWidth ||
              (n.scrollWidth > n.clientWidth && n.clientWidth > 0),
          )
          .slice(0, 100)
          .map(selector),
        stacking: nodes
          .filter((n) => css(n).zIndex !== "auto")
          .slice(0, 100)
          .map((n) => [selector(n), css(n).zIndex]),
      };
    if (kind === "CSS variables") {
      const s = css(document.documentElement);
      return Object.fromEntries(
        [...s]
          .filter((k) => k.startsWith("--"))
          .map((k) => [k, s.getPropertyValue(k)]),
      );
    }
    if (kind === "Measure") {
      return await new Promise((resolve) => {
        let point;
        const pick = (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (!point) {
            point = [e.pageX, e.pageY];
            return;
          }
          const x = e.pageX - point[0],
            y = e.pageY - point[1];
          end();
          resolve({ x, y, distance: Math.hypot(x, y) });
        };
        function end() {
          window.removeEventListener("click", pick, true);
          clearTimeout(timer);
        }
        const timer = setTimeout(() => {
          end();
          resolve("Selection timed out");
        }, 15000);
        window.addEventListener("click", pick, true);
      });
    }
    if (kind === "Images") {
      const sizes = new Map(
        performance
          .getEntriesByType("resource")
          .map((e) => [e.name, e.decodedBodySize]),
      );
      return all("img")
        .slice(0, 250)
        .map((i) => ({
          src: i.currentSrc.split("?")[0].slice(0, 250),
          dimensions: [i.naturalWidth, i.naturalHeight],
          rendered: [i.width, i.height],
          alt: i.getAttribute("alt"),
          loading: i.loading,
          bytes: sizes.get(i.currentSrc),
          oversized:
            i.naturalWidth > 2 * i.width || sizes.get(i.currentSrc) > 500000,
          offscreenEager:
            i.loading !== "lazy" &&
            i.getBoundingClientRect().top > innerHeight * 2,
        }));
    }
    if (kind === "SEO")
      return {
        title: document.title,
        titleLength: document.title.length,
        description:
          document.querySelector("meta[name=description]")?.content ||
          "Missing",
        canonical: document.querySelector("link[rel=canonical]")?.href,
        h1: all("h1").length,
        headings: all("h1,h2,h3,h4,h5,h6").map((n) => [n.tagName, labels(n)]),
        missingAlt: all("img:not([alt])").map(selector),
        meta,
        structuredData: all('script[type="application/ld+json"]').map((i) =>
          i.textContent.slice(0, 20000),
        ),
      };
    if (kind === "Social preview")
      return Object.fromEntries(
        meta.filter(([k]) => k.startsWith("og:") || k.startsWith("twitter:")),
      );
    if (kind === "Accessibility")
      return {
        language: document.documentElement.lang || "Missing",
        missingAlt: all("img:not([alt])").map(selector),
        unlabeled: all("button,input,select,textarea")
          .filter(
            (n) =>
              !n.innerText &&
              !n.labels?.length &&
              !n.hasAttribute("aria-label") &&
              !n.hasAttribute("aria-labelledby") &&
              n.type !== "hidden",
          )
          .map(selector),
        focusOrder: nodes
          .filter((n) => n.tabIndex >= 0 && n.getClientRects().length)
          .sort((a, b) => (a.tabIndex || 1e6) - (b.tabIndex || 1e6))
          .map(labels),
      };
    if (kind === "Performance") {
      const assets = performance.getEntriesByType("resource"),
        weight = {};
      for (const a of assets)
        weight[a.initiatorType] =
          (weight[a.initiatorType] || 0) + a.transferSize;
      const t = performance.getEntriesByType("navigation")[0];
      return {
        loadMs: t.loadEventEnd,
        firstByteMs: t.responseStart,
        paints: performance
          .getEntriesByType("paint")
          .map((e) => [e.name, e.startTime]),
        coreWebVitals: globalThis.toolboxVitals || {},
        transferBytes: weight,
      };
    }
    if (kind === "Frameworks")
      return {
        generator: document.querySelector("meta[name=generator]")?.content,
        Next: !!document.querySelector('#__next,script[src*="/_next/"]'),
        Angular: !!document.querySelector("[ng-version]"),
        Vue: !!document.querySelector("[data-v-app]"),
        Nuxt: !!document.querySelector("#__nuxt"),
        WordPress: !!document.querySelector('link[href*="wp-content"]'),
      };
    if (kind === "PWA")
      return {
        manifest: document.querySelector("link[rel=manifest]")?.href,
        serviceWorkers: (await navigator.serviceWorker.getRegistrations()).map(
          (x) => ({ scope: x.scope, state: x.active?.state }),
        ),
      };
    if (kind === "Robots" || kind === "Sitemap") {
      const response = await fetch(
        kind === "Robots" ? "/robots.txt" : "/sitemap.xml",
        { credentials: "omit", redirect: "error" },
      );
      return [response.status, (await response.text()).slice(0, 60000)];
    }
    if (kind === "Links")
      return unique(
        all("a[href]")
          .map((a) => a.href)
          .filter(
            (h) =>
              h.startsWith(location.origin + "/") &&
              !/[?#]|logout|signout|delete/i.test(h),
          ),
      ).slice(0, 40);
    if (kind === "Check link") {
      const u = new URL(opts);
      if (u.origin !== location.origin) throw Error("Origin changed");
      return {
        url: opts,
        status: (
          await fetch(u, {
            method: "HEAD",
            credentials: "omit",
            redirect: "manual",
          })
        ).status,
      };
    }
    if (kind === "Storage usage") return await navigator.storage.estimate();
    if (kind === "Cache")
      return Promise.all(
        (await caches.keys()).map(async (key) => ({
          key,
          entries: (await (await caches.open(key)).keys())
            .slice(0, 50)
            .map((x) => x.url.split("?")[0]),
        })),
      );
    if (kind === "Databases") return indexedDB.databases();
    if (kind === "Browse database") {
      if (!(await indexedDB.databases()).some((x) => x.name === opts.db))
        throw Error("Unknown database");
      return await new Promise((resolve) => {
        const r = indexedDB.open(opts.db);
        r.onerror = () => resolve("Unable to open");
        r.onsuccess = () => {
          const db = r.result;
          if (!db.objectStoreNames.contains(opts.store)) {
            resolve([...db.objectStoreNames]);
            db.close();
            return;
          }
          const data = db
            .transaction(opts.store)
            .objectStore(opts.store)
            .openCursor();
          const records = [];
          let offset = (opts.page - 1) * 20;
          data.onsuccess = () => {
            const cursor = data.result;
            if (!cursor) {
              resolve({ records, more: false });
              return;
            }
            if (offset) {
              const skip = offset;
              offset = 0;
              cursor.advance(skip);
              return;
            }
            if (records.length === 20) {
              resolve({ records, more: true });
              return;
            }
            records.push({ key: cursor.key, value: cursor.value });
            cursor.continue();
          };
          data.onerror = () => resolve("Read failed");
          db.close();
        };
      });
    }
    const store = opts?.area === "Session" ? sessionStorage : localStorage;
    if (kind === "Keys") return Object.keys(store);
    if (kind === "Read")
      return { [opts.key]: store.getItem(opts.key) ?? "Missing key" };
    if (kind === "Set") store.setItem(opts.key, opts.value);
    if (kind === "Remove") store.removeItem(opts.key);
    if (kind === "Clear") store.clear();
    return "Done";
  } catch (e) {
    return e.message;
  }
}
export function pages(id, c) {
  const {
    add,
    group,
    bar,
    button,
    el,
    act,
    show,
    p,
    select,
    input,
    field,
    store,
    load,
    go,
    installed,
    toast,
  } = c;
  const actions = (names) =>
    bar(...names.map((k) => act(k, async () => redact(await run(inspect, k)))));
  const jsonToggle = (data, label = "Show JSON") => {
    const raw = el("pre", "raw-json", JSON.stringify(data, null, 2));
    raw.hidden = true;
    const toggle = button(label);
    toggle.onclick = () => {
      raw.hidden = !raw.hidden;
      toggle.textContent = raw.hidden ? label : "Hide JSON";
    };
    return [toggle, raw];
  };
  const formatBytes = (bytes) =>
    bytes < 1024
      ? bytes + " B"
      : bytes < 1024 * 1024
        ? (bytes / 1024).toFixed(1) + " KB"
        : (bytes / (1024 * 1024)).toFixed(1) + " MB";
  const metric = (label, value) => {
    const card = el("div", "metric-card");
    card.append(el("small", "", label), el("strong", "", value));
    return card;
  };
  const performanceUI = (data) => {
    const card = el("section", "stack quality-performance");
    const metrics = el("div", "metric-grid");
    const paints = Object.fromEntries(data.paints || []);
    const transfer = data.transferBytes || {};
    const totalBytes = Object.values(transfer).reduce(
      (sum, value) => sum + (Number(value) || 0),
      0,
    );
    metrics.append(
      metric("Time to first byte", Math.round(data.firstByteMs || 0) + " ms"),
      metric("Page load", Math.round(data.loadMs || 0) + " ms"),
      metric(
        "First contentful paint",
        paints["first-contentful-paint"] !== undefined
          ? Math.round(paints["first-contentful-paint"]) + " ms"
          : "Unavailable",
      ),
      metric("Transferred", formatBytes(totalBytes)),
    );
    const vitals = el("section", "metric-section");
    vitals.append(el("strong", "", "Core Web Vitals"));
    const entries = Object.entries(data.coreWebVitals || {});
    vitals.append(
      entries.length
        ? el(
            "div",
            "metric-list",
            entries
              .map(([name, value]) => name + ": " + JSON.stringify(value))
              .join("\n"),
          )
        : p("No readings yet. Interact with the page and check again."),
    );
    const bytes = el("section", "metric-section");
    bytes.append(el("strong", "", "Transfer by resource"));
    const resourceEntries = Object.entries(transfer);
    bytes.append(
      resourceEntries.length
        ? el(
            "div",
            "metric-list",
            resourceEntries
              .map(([name, value]) => name + ": " + formatBytes(value))
              .join("\n"),
          )
        : p("No transfer data available."),
    );
    const raw = jsonToggle(data);
    card.append(metrics, vitals, bytes, bar(raw[0]), raw[1]);
    card.append(
      bar(
        button("Copy result", async () => {
          await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
          toast("Copied");
        }),
        button("Download", () =>
          download("result.txt", JSON.stringify(data, null, 2)),
        ),
      ),
    );
    return card;
  };
  const socialPreviewUI = (data) => {
    const card = el("section", "stack social-preview");
    const preview = el("article", "social-preview-card");
    const imageUrl =
      data["og:image"] ||
      data["twitter:image"] ||
      data["twitter:image:src"];
    if (imageUrl && /^https?:\/\//i.test(imageUrl)) {
      const image = el("img", "social-preview-image");
      image.src = imageUrl;
      image.alt = data["og:title"] || data["twitter:title"] || "Link preview";
      image.onerror = () => image.remove();
      preview.append(image);
    }
    const body = el("div", "social-preview-body");
    const url = data["og:url"] || data["twitter:url"] || "";
    let site = "Link preview";
    try {
      site = new URL(url).hostname;
    } catch {}
    body.append(
      el("small", "social-preview-site", site),
      el(
        "strong",
        "social-preview-title",
        data["og:title"] || data["twitter:title"] || "No title",
      ),
      p(
        data["og:description"] ||
          data["twitter:description"] ||
          "No description provided.",
      ),
    );
    preview.append(body);
    const raw = jsonToggle(data);
    card.append(preview, bar(raw[0]), raw[1]);
    return card;
  };
  if (!installed)
    add(
      p(
        "Install the extension to inspect a tab. Local tools below work in this preview.",
      ),
    );
  if (id === "quality") {
    const fg = input("Foreground", "#151826"),
      bg = input("Background", "#ffffff"),
      links = el("section", "stack");
    add(
      actions(["SEO", "Accessibility", "Images", "PWA"]),
      act("Run accessibility audit", async () => {
        const target = { tabId: (await tab()).id };
        await chrome.scripting.executeScript({ target, files: ["axe.min.js"] });
        const [report] = await chrome.scripting.executeScript({
          target,
          func: async () => {
            const result = await globalThis.axe.run(document, {
              iframes: false,
              resultTypes: ["violations", "incomplete"],
            });
            return {
              checksPassed: result.passes.length,
              manualReview: result.incomplete.map((r) => r.id),
              violations: result.violations.map((v) => ({
                id: v.id,
                impact: v.impact,
                help: v.help,
                reference: v.helpUrl,
                targets: v.nodes.map((n) => n.target),
              })),
            };
          },
        });
        if (!report.result) throw Error("Audit unavailable on this tab");
        return report.result;
      }),
      act("Performance", async () => {
        const active = await tab();
        const target = { tabId: active.id };
        await chrome.scripting.executeScript({ target, files: ["vitals.js"] });
        await new Promise((r) => setTimeout(r, 250));
        const [data] = await chrome.scripting.executeScript({
          target,
          func: inspect,
          args: ["Performance"],
        });
        return performanceUI(data.result);
      }),
      p(
        "Performance shows available Web Vitals. Interact with the page and check again for new readings.",
      ),
      act("Social preview", async () => {
        const data = await run(inspect, "Social preview");
        return socialPreviewUI(data);
      }),
      group(
        "Contrast checker",
        fg,
        bg,
        act("Check contrast", () => {
          const ratio = wcagContrast(fg.value, bg.value);
          return { ratio, normalAA: ratio >= 4.5, largeAA: ratio >= 3 };
        }),
      ),
      group(
        "Site files & links",
        ...["Robots", "Sitemap"].map((n) =>
          act(n, () => {
            remote();
            return run(inspect, n);
          }),
        ),
        button("List same-site links", async () => {
          links.replaceChildren();
          for (const url of await run(inspect, "Links"))
            links.append(
              act(url, () => {
                remote();
                return run(inspect, "Check link", url);
              }),
            );
        }),
        links,
      ),
    );
  } else if (id === "frontend") {
    const selector = input("CSS selector", "body"),
      style = field("Temporary CSS"),
      svg = field("SVG markup");
    const previous = new Map();
    c.signal.addEventListener("abort", () => {
      for (const { target, css } of previous.values())
        chrome.scripting.removeCSS({ target, css }).catch(() => {});
      previous.clear();
    });
    async function inject(name, value) {
      const t = await tab(),
        target = { tabId: t.id },
        key = t.id + name;
      const old = previous.get(key);
      if (old) await chrome.scripting.removeCSS(old);
      previous.delete(key);
      if (old?.css === value || !value) return "Overlay removed";
      if (/@|url\s*\(|image-set|\\|\/\*/i.test(value))
        throw Error("Use local styles only.");
      await chrome.scripting.insertCSS({ target, css: value });
      previous.set(key, { target, css: value });
      return "Applied until removed, tool exit or page reload";
    }
    const a = input("Start color", "#7945ee"),
      b = input("End color", "#f6e5ff"),
      size = input("Spacing in px", "12"),
      cols = input("Columns", "3");
    const width = input("Preview width in px", "375"),
      height = input("Preview height in px", "812");
    const flex = select("Flex direction", [
        "row",
        "column",
        "row-reverse",
        "column-reverse",
      ]),
      alignment = select("Justify content", [
        "flex-start",
        "center",
        "space-between",
        "space-evenly",
        "flex-end",
      ]),
      angle = input("Angle in degrees", "120");
    const preset = (label, w, h) =>
      button(label, () => {
        width.value = w;
        height.value = h;
      });
    add(
      selector,
      bar(
        button("Pick element", async () => {
          toast("Click an element within 15 seconds");
          selector.value = await run(inspect, "Pick element");
        }),
        act("Inspect", () => run(inspect, "Inspect element", selector.value)),
        act("Measure", () => {
          toast("Click two points within 15 seconds");
          return run(inspect, "Measure");
        }),
      ),
      actions(["Colors & fonts", "Images", "Layout problems", "CSS variables"]),
      group(
        "Temporary styles",
        bar(
          act("Outline", () =>
            inject("outline", "*{outline:1px solid #9161ef!important}"),
          ),
          act("Grid overlay", () =>
            inject(
              "grid",
              'body:after{content:"";pointer-events:none;position:fixed;inset:0;z-index:2147483647;background:repeating-linear-gradient(90deg,#875af53b 0 1px,transparent 1px 20px),repeating-linear-gradient(#875af53b 0 1px,transparent 1px 20px)}',
            ),
          ),
        ),
        style,
        act("Apply / remove", () => inject("edit", style.value)),
        bar(
          preset("Phone", 390, 844),
          preset("Tablet", 768, 1024),
          preset("Desktop", 1440, 900),
        ),
        p("Window width and height in pixels"),
        width,
        height,
        button("Open responsive window", async () => {
          remote();
          const t = await tab();
          await chrome.windows.create({
            url: t.url,
            type: "popup",
            width: Math.min(1800, Math.max(300, +width.value)),
            height: Math.min(1800, Math.max(300, +height.value)),
          });
        }),
      ),
      group(
        "Design playground",
        act("Pick color", async () => (await new EyeDropper().open()).sRGBHex),
        a,
        b,
        size,
        cols,
        flex,
        alignment,
        angle,
        act("Preview CSS", () => {
          const d = el("div", "stack"),
            code =
              "background:linear-gradient(" +
              Number(angle.value) +
              "deg," +
              formatHex(a.value) +
              "," +
              formatHex(b.value) +
              ");box-shadow:0 4px " +
              Number(size.value) +
              "px " +
              formatHex(a.value) +
              "66;",
            layout =
              "display:grid;grid-template-columns:repeat(" +
              Math.min(12, Math.max(1, +cols.value)) +
              ",1fr);gap:" +
              Number(size.value) +
              "px;";
          for (const css of [
            layout,
            "display:flex;flex-direction:" +
              flex.value +
              ";justify-content:" +
              alignment.value +
              ";flex-wrap:wrap;gap:" +
              Number(size.value) +
              "px;",
          ]) {
            const sample = el("div");
            sample.style.cssText = css;
            for (let i = 0; i < 6; i++) {
              const card = el("div");
              card.style.cssText = code + "min-height:32px;min-width:24px";
              sample.append(card);
            }
            d.append(sample, el("pre", "", css + "\n" + code));
          }
          d.append(
            p(
              "Tailwind · grid grid-cols-" +
                Number(cols.value) +
                " gap-[" +
                Number(size.value) +
                "px] bg-[" +
                formatHex(a.value) +
                "]",
            ),
          );
          return d;
        }),
        svg,
        act("Preview SVG", () => {
          const img = el("img");
          img.src =
            "data:image/svg+xml;charset=utf-8," +
            encodeURIComponent(
              DOMPurify.sanitize(svg.value, { USE_PROFILES: { svg: true } }),
            );
          return img;
        }),
      ),
    );
  } else {
    const area = select("Storage area", ["Local", "Session"]),
      key = input("Storage key"),
      value = field("New value"),
      db = input("Database name"),
      table = input("Object store"),
      dbPage = input("Record page", "1");
    dbPage.type = "number";
    dbPage.min = 1;
    const url = input("URL"),
      params = input("Query string"),
      origin = input("Environment origin");
    const bookmarks = el("div", "stack");
    async function update() {
      bookmarks.replaceChildren();
      for (const u of await load("bookmarks"))
        bookmarks.append(
          bar(
            button(u, () => {
              remote();
              window.open(http(u), "_blank", "noopener");
            }),
            button("Remove bookmark", async () => {
              await store(
                "bookmarks",
                (await load("bookmarks")).filter((item) => item !== u),
              );
              update();
            }),
          ),
        );
    }
    update();
    add(
      area,
      bar(
        ...["Keys", "Read", "Set", "Remove", "Clear"].map((k) =>
          act(k, async () => {
            const t = await tab();
            if (
              !["Keys", "Read"].includes(k) &&
              !approve(
                "storage:" + area.value + ":" + k,
                k +
                  " " +
                  area.value +
                  " storage on " +
                  new URL(t.url).origin +
                  "?",
                t.url,
                true,
              )
            )
              return;
            return redact(
              await run(inspect, k, {
                area: area.value,
                key: key.value,
                value: value.value,
              }),
            );
          }),
        ),
      ),
      key,
      value,
      group(
        "Storage & website",
        actions(["Storage usage", "Cache", "Databases", "PWA", "Frameworks"]),
        db,
        table,
        p("Page of 20 records"),
        dbPage,
        act("Browse database", async () =>
          redact(
            await run(inspect, "Browse database", {
              page: Math.max(1, Math.trunc(Number(dbPage.value) || 1)),
              db: db.value,
              store: table.value,
            }),
          ),
        ),
        act("Cookie metadata", async () => {
          const t = await tab(),
            u = http(t.url);
          if (
            !(await chrome.permissions.request({
              permissions: ["cookies"],
              origins: [u.protocol + "//" + u.hostname + "/*"],
            }))
          )
            return "Permission declined";
          return (await chrome.cookies.getAll({ url: t.url })).map(
            ({
              name,
              domain,
              path,
              secure,
              httpOnly,
              sameSite,
              expirationDate,
            }) => ({
              name,
              domain,
              path,
              secure,
              httpOnly,
              sameSite,
              expirationDate,
            }),
          );
        }),
      ),
      group(
        "URL & environments",
        button("Use current page", async () => {
          const u = http((await tab()).url);
          url.value = u.href;
          params.value = u.search;
        }),
        url,
        params,
        origin,
        bar(
          button("Apply parameters", () => {
            const u = http(url.value);
            u.search = params.value;
            url.value = u.href;
          }),
          button("Clean trackers", () => {
            const u = http(url.value);
            for (const k of [...u.searchParams.keys()])
              if (/^(utm_|fbclid|gclid)/.test(k)) u.searchParams.delete(k);
            url.value = u.href;
            params.value = u.search;
          }),
          button("Switch origin", () => {
            const u = http(url.value);
            url.value =
              http(origin.value).origin + u.pathname + u.search + u.hash;
          }),
          button("Open", () => {
            remote();
            window.open(http(url.value), "_blank", "noopener");
          }),
          button("Bookmark", async () => {
            await store("bookmarks", [
              ...new Set([
                ...(await load("bookmarks")),
                redact(http(url.value).href),
              ]),
            ]);
            update();
          }),
        ),
        bookmarks,
      ),
      button("Group selected tabs", async () => {
        const tabs = await chrome.tabs.query({
          currentWindow: true,
          highlighted: true,
        });
        await chrome.tabs.group({ tabIds: tabs.map((t) => t.id) });
        toast("Grouped selected tabs");
      }),
    );
  }
}
