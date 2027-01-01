import { approve } from "./confirmations.js";
import { minify as jsMin } from "terser";
import { minify as cssMin } from "csso";
import { schema, type, model } from "./models.js";
import Papa from "papaparse";
import YAML from "yaml";
import { jsonrepair } from "jsonrepair";
import { JSONPath } from "jsonpath-plus";
import { Validator } from "@cfworker/json-schema";
import { diffLines } from "diff";
import { XMLParser, XMLBuilder } from "fast-xml-parser";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { formatHex, formatRgb, formatHsl } from "culori";
import { fakerEN as faker } from "@faker-js/faker";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { format as sql } from "sql-formatter";
import { format } from "prettier/standalone";
import babel from "prettier/plugins/babel";
import estree from "prettier/plugins/estree";
import html from "prettier/plugins/html";
import css from "prettier/plugins/postcss";
import jsep from "jsep";
import mime from "mime";
import { json, parse, pretty, redact, download, run, tab } from "./shared.js";
export const difference = (a, b) =>
  diffLines(a, b)
    .map((d) => (d.added ? "+ " : d.removed ? "- " : "  ") + d.value)
    .join("");
const entries = (x) => Object.entries(x);
const sorted = (x) =>
  Array.isArray(x)
    ? x.map(sorted)
    : x && typeof x === "object"
      ? Object.fromEntries(
          Object.keys(x)
            .sort()
            .map((k) => [k, sorted(x[k])]),
        )
      : x;
function calc(x) {
  if (x.type === "Literal" && typeof x.value === "number") return x.value;
  if (x.type === "UnaryExpression" && x.operator === "-")
    return -calc(x.argument);
  if (x.type !== "BinaryExpression")
    throw Error("Only arithmetic is supported");
  const a = calc(x.left),
    b = calc(x.right);
  const out = {
    "+": a + b,
    "-": a - b,
    "*": a * b,
    "/": a / b,
    "%": a % b,
    "**": a ** b,
  };
  if (!Object.hasOwn(out, x.operator)) throw Error("Unknown operator");
  return out[x.operator];
}
const bytes = (x) => new TextEncoder().encode(x);
function base64(b) {
  return btoa(Array.from(b, (n) => String.fromCharCode(n)).join(""));
}
const decode = (x) =>
  new TextDecoder().decode(
    Uint8Array.from(atob(x.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
      c.charCodeAt(0),
    ),
  );
async function hash(b) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", b)),
    (c) => c.toString(16).padStart(2, "0"),
  ).join("");
}
export const password = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(24)),
    (b) =>
      "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_"[
        b % 64
      ],
  ).join("");
export function studio(id, c) {
  const {
    add,
    el,
    field,
    input,
    select,
    group,
    button,
    show,
    act,
    bar,
    selection,
    go,
    space,
    save,
    toast,
    store,
    load,
    p,
  } = c;
  const text = field(
    id === "json"
      ? "Paste JSON"
      : id === "code"
        ? "Code or notes"
        : "Text to convert",
    selection || (id === "code" ? space.notes : ""),
  );
  const second = field("Second value or schema");
  const val = () => text.value,
    obj = () => parse(val()),
    lines = () => val().split(/\r?\n/);
  const actions = (ops) =>
    bar(
      ...entries(ops).map(([label, fn]) =>
        button(label, async () => {
          c.view.querySelector(".result")?.remove();
          show(await fn());
        }),
      ),
    );
  function table(data, edit = false) {
    const div = el("div"),
      filter = input("Filter rows"),
      tbl = el("table");
    const rows = (Array.isArray(data) ? data : [data]).map((x) =>
      x && typeof x === "object" ? x : { value: x },
    );
    const keys = [...new Set(rows.flatMap((x) => Object.keys(x)))];
    const pager = el("div", "bar");
    let page = 0;
    function render() {
      const head = el("tr");
      for (const k of keys) head.append(el("th", "", k));
      tbl.replaceChildren(head);
      const filtered = rows.filter((x) =>
        json(x).toLowerCase().includes(filter.value.toLowerCase()),
      );
      const length = 100;
      pager.replaceChildren();
      if (page > 0)
        pager.append(
          button("Previous rows", () => {
            page--;
            render();
          }),
        );
      pager.append(
        el("small", "", filtered.length + " rows · page " + (page + 1)),
      );
      if ((page + 1) * length < filtered.length)
        pager.append(
          button("Next rows", () => {
            page++;
            render();
          }),
        );
      for (const row of filtered.slice(page * length, (page + 1) * length)) {
        const tr = el("tr");
        for (const k of keys) {
          const td = el("td", "", pretty(row[k]) ?? "");
          if (edit) {
            td.contentEditable = "plaintext-only";
            td.oninput = () => {
              row[k] = td.textContent;
              text.value = Papa.unparse(rows, { escapeFormulae: true });
            };
          }
          tr.append(td);
        }
        tbl.append(tr);
      }
    }
    filter.oninput = () => {
      page = 0;
      render();
    };
    render();
    div.append(filter, pager, tbl);
    if (edit)
      div.append(
        button("Download CSV", () =>
          download("edited.csv", Papa.unparse(rows, { escapeFormulae: true })),
        ),
      );
    return div;
  }
  function tree(x, key = "Root") {
    if (x && typeof x === "object")
      return group(
        key + " (" + Object.keys(x).length + ")",
        ...entries(x).map(([k, v]) => tree(v, k)),
      );
    return el("div", "", key + " = " + json(x));
  }
  if (id === "json") {
    const path = input("JSONPath", "$.items[*]"),
      drop = input("Remove fields, comma separated", "password,token");
    const strip = (x) =>
      Array.isArray(x)
        ? x.map(strip)
        : x && typeof x === "object"
          ? Object.fromEntries(
              entries(x)
                .filter(([k]) => !drop.value.split(/\s*,\s*/).includes(k))
                .map(([k, v]) => [k, strip(v)]),
            )
          : x;
    add(
      text,
      bar(
        act("Format", () => json(obj())),
        act("Minify", () => JSON.stringify(obj())),
        act("Validate", () => {
          obj();
          return "Valid JSON";
        }),
      ),
      group(
        "Explore & clean",
        actions({
          Tree: () => tree(obj()),
          Table: () => table(obj()),
          Repair: () => jsonrepair(val()),
          Sort: () => sorted(obj()),
          Escape: () => json(val()),
          Unescape: obj,
          Analyze: () => {
            let fields = 0,
              depth = 0;
            const types = {};
            function walk(x, d) {
              depth = Math.max(depth, d);
              const k = Array.isArray(x)
                ? "array"
                : x === null
                  ? "null"
                  : typeof x;
              types[k] = (types[k] || 0) + 1;
              if (x && typeof x === "object")
                for (const v of Object.values(x)) {
                  fields++;
                  walk(v, d + 1);
                }
            }
            walk(obj(), 0);
            return { depth, fields, types };
          },
        }),
        path,
        act("Extract", () =>
          JSONPath({ path: path.value, json: obj(), eval: false }),
        ),
        drop,
        act("Remove fields", () => strip(obj())),
      ),
      group(
        "Compare & validate schema",
        second,
        actions({
          Compare: () =>
            difference(json(sorted(obj())), json(sorted(parse(second.value)))),
          "Check schema": () =>
            new Validator(parse(second.value)).validate(obj()),
        }),
      ),
      group(
        "Generate models",
        p("Uses all array entries. Missing fields become optional."),
        actions({
          TypeScript: () => "type Model = " + type(obj()),
          Zod: () =>
            'import { z } from "zod";\nconst Model = ' + type(obj(), true),
          Schema: () => schema(obj()),
          ...Object.fromEntries(
            ["Java", "Python", "Dart"].map((l) => [l, () => model(obj(), l)]),
          ),
        }),
      ),
      group(
        "CSV, YAML & XML",
        actions({
          "To CSV": () => Papa.unparse(obj(), { escapeFormulae: true }),
          "From CSV": () => Papa.parse(val(), { header: true }).data,
          "To YAML": () => YAML.stringify(obj()),
          "From YAML": () => YAML.parse(val()),
          "To XML": () => new XMLBuilder({ format: true }).build(obj()),
          "From XML": () =>
            new XMLParser({ processEntities: false }).parse(val()),
        }),
      ),
      button("Create mock API", () => go("hooks", json(obj()))),
    );
    if (selection)
      try {
        show(obj());
      } catch (e) {
        toast(e.message);
      }
  } else if (id === "convert") {
    const zone = input("IANA timezone", "UTC"),
      radix = select("Input base", [10, 2, 8, 16]),
      pattern = input("Regular expression"),
      file = input("Choose a file");
    file.type = "file";
    const fileBytes = async () => {
      if (!file.files.length) throw Error("Choose a file first");
      return new Uint8Array(await file.files[0].arrayBuffer());
    };
    const byteUnit = select("Input size unit", [
      "B",
      "KiB",
      "MiB",
      "GiB",
      "TiB",
      "KB",
      "MB",
      "GB",
      "TB",
    ]);
    const sizeUnits = {
      B: 1,
      KiB: 1024,
      MiB: 1024 ** 2,
      GiB: 1024 ** 3,
      TiB: 1024 ** 4,
      KB: 1000,
      MB: 1e6,
      GB: 1e9,
      TB: 1e12,
    };
    const cssUnit = select("Input CSS unit", ["px", "em", "rem", "vw", "vh"]);
    const rootSize = input("Root font size", "16"),
      emSize = input("Element font size", "16"),
      viewWidth = input("Viewport width", String(innerWidth)),
      viewHeight = input("Viewport height", String(innerHeight));
    function convert(units, unit) {
      if (
        !val().trim() ||
        !Number.isFinite(+val()) ||
        Object.values(units).some((v) => !(v > 0))
      )
        throw Error("Enter a number and positive dimensions");
      return entries(units).map(
        ([key, v]) => (Number(val()) * units[unit]) / v + " " + key,
      );
    }
    const date = () =>
      new Date(
        /^\d+$/.test(val())
          ? Number(val()) * (val().length <= 10 ? 1000 : 1)
          : val() || Date.now(),
      );
    const words = () =>
      val()
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(Boolean);
    const pascal = () =>
      words()
        .map((x) => x[0].toUpperCase() + x.slice(1))
        .join("");
    add(
      text,
      actions({
        "Base64 encode": () => base64(bytes(val())),
        Decode: () => decode(val()),
        "URL encode": () => encodeURIComponent(val()),
        "URL decode": () => decodeURIComponent(val()),
        JWT: () => {
          const [h, b] = val().split(".");
          const claims = parse(decode(b));
          return {
            verified: false,
            expired:
              typeof claims.exp === "number"
                ? claims.exp * 1000 <= Date.now()
                : null,
            header: parse(decode(h)),
            claims,
            expires: claims.exp ? new Date(claims.exp * 1000) : null,
          };
        },
        "SHA-256": () => hash(bytes(val())),
        UUID: () => crypto.randomUUID(),
        Password: password,
      }),
      group(
        "Text, URLs & colors",
        actions({
          "HTML encode": () =>
            el("span", "", val()).innerHTML.replaceAll('"', "&quot;"),
          "HTML decode": () => {
            const n = el("textarea");
            n.innerHTML = val().replaceAll("<", "&lt;");
            return n.value;
          },
          Unicode: () =>
            val()
              .split("")
              .map((c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"))
              .join(""),
          "Decode Unicode": () =>
            val().replace(/\\u([\da-f]{4})/gi, (_, x) =>
              String.fromCharCode(parseInt(x, 16)),
            ),
          "Case & slug": () => ({
            snake: words().join("_"),
            slug: words().join("-"),
            pascal: pascal(),
            camel: pascal().replace(/^./, (x) => x.toLowerCase()),
            upper: val().toUpperCase(),
            lower: val().toLowerCase(),
          }),
          URL: () => {
            const u = new URL(val());
            return {
              origin: u.origin,
              path: u.pathname,
              query: [...u.searchParams],
              hash: u.hash,
            };
          },
          "User agent": () => {
            const s = val() || navigator.userAgent;
            return {
              browser: s.match(/(?:Edg|Firefox|Chrome|Version)\/[\d.]+/g),
              platform: s.match(/\((.*?)\)/)?.[1],
              mobile: /Mobile|Android/.test(s),
            };
          },
          Color: () => ({
            hex: formatHex(val()),
            rgb: formatRgb(val()),
            hsl: formatHsl(val()),
          }),
        }),
      ),
      group(
        "Timestamps, numbers & units",
        zone,
        act("Convert date", () => ({
          iso: date().toISOString(),
          seconds: date().getTime() / 1000,
          local: date().toLocaleString(),
          selected: date().toLocaleString(undefined, { timeZone: zone.value }),
        })),
        radix,
        actions({
          "Number bases": () =>
            (() => {
              const base = Number(radix.value),
                source = val().trim();
              if (!/^-?[0-9a-f]+$/i.test(source))
                throw Error("Enter an integer.");
              let value = 0n;
              for (const digit of source.replace(/^-/, "")) {
                const index = parseInt(digit, 16);
                if (index >= base) throw Error("Digit outside selected base.");
                value = value * BigInt(base) + BigInt(index);
              }
              if (source.startsWith("-")) value = -value;
              return [2, 8, 10, 16].map((n) => n + " → " + value.toString(n));
            })(),
        }),
        byteUnit,
        act("Bytes", () => convert(sizeUnits, byteUnit.value)),
        cssUnit,
        group(
          "CSS dimensions",
          p("Root font, element font, viewport width and height in pixels"),
          rootSize,
          emSize,
          viewWidth,
          viewHeight,
        ),
        act("CSS pixels", () =>
          Object.fromEntries(
            convert(
              {
                px: 1,
                rem: +rootSize.value,
                em: +emSize.value,
                vw: +viewWidth.value / 100,
                vh: +viewHeight.value / 100,
              },
              cssUnit.value,
            ).map((v) => {
              const [n, k] = v.split(" ");
              return [k, Number(n)];
            }),
          ),
        ),
      ),
      group(
        "Regular expression",
        pattern,
        act(
          "Test pattern",
          () =>
            new Promise((resolve, reject) => {
              const w = new Worker("regex.js");
              const timer = setTimeout(() => {
                w.terminate();
                reject(Error("Regex timed out"));
              }, 1000);
              w.onmessage = (e) => {
                clearTimeout(timer);
                w.terminate();
                resolve(e.data);
              };
              w.postMessage([pattern.value, val()]);
            }),
        ),
      ),
      group(
        "Files & QR codes",
        act("Create QR", async () => {
          const img = el("img"),
            wrap = el("div", "stack"),
            save = el("a", "", "Download QR");
          img.src = await QRCode.toDataURL(val(), { width: 400, margin: 4 });
          save.download = "qr.png";
          save.href = img.src;
          wrap.append(img, save);
          return wrap;
        }),
        file,
        actions({
          "Read QR": async () => {
            const b = await createImageBitmap(file.files[0]);
            const t = el("canvas");
            t.width = b.width;
            t.height = b.height;
            const g = t.getContext("2d");
            g.drawImage(b, 0, 0);
            return (
              jsQR(
                g.getImageData(0, 0, b.width, b.height).data,
                b.width,
                b.height,
              )?.data || "No code found"
            );
          },
          "File checksum": async () => hash(await fileBytes()),
          "File to Base64": async () => base64(await fileBytes()),
          "Decode to file": () =>
            download(
              "decoded.bin",
              new Blob([
                Uint8Array.from(atob(val().replace(/^data:[^,]*,/, "")), (x) =>
                  x.charCodeAt(0),
                ),
              ]),
            ),
          "Image data URL": async () =>
            "data:" +
            file.files[0].type +
            ";base64," +
            base64(await fileBytes()),
        }),
      ),
    );
  } else if (id === "data") {
    const kind = select("Data type", [
      "Users",
      "Products",
      "Companies",
      "Dates",
      "Paragraphs",
      "Boundary inputs",
      "Custom JSON",
    ]);
    const count = input("Record count", "1"),
      from = input("Start", "2020-01-01"),
      to = input("End", "2030-01-01");
    const template = field(
      "Custom template",
      '{"name":"{{name}}","id":"{{id}}"}',
    );
    const name = input("Profile name");
    function generate() {
      const n = Number(count.value);
      if (!Number.isInteger(n) || n < 1 || n > 5000)
        throw Error("Use 1–5000 rows");
      return Array.from({ length: n }, () => {
        const user = {
          id: crypto.randomUUID(),
          name: faker.person.fullName(),
          email: faker.internet.email({ provider: "example.com" }),
          phone: "+1 202-555-01" + faker.string.numeric(2),
          address: faker.location.streetAddress(),
          city: faker.location.city(),
          company: faker.company.name(),
        };
        switch (kind.value) {
          case "Users":
            return user;
          case "Products":
            return {
              name: faker.commerce.productName(),
              price: faker.commerce.price(),
            };
          case "Companies":
            return {
              company: user.company,
              description: faker.company.catchPhrase(),
            };
          case "Dates":
            return {
              date: faker.date
                .between({ from: from.value, to: to.value })
                .toISOString(),
            };
          case "Paragraphs":
            return { text: faker.lorem.paragraph() };
          case "Boundary inputs":
            return {
              empty: "",
              long: "x".repeat(256),
              unicode: "☀️ 東京",
              whitespace: "   ",
            };
          default:
            return parse(
              template.value.replace(/\{\{(\w+)\}\}/g, (_, k) =>
                JSON.stringify(user[k] ?? "").slice(1, -1),
              ),
            );
        }
      });
    }
    const records = field("Generated records");
    const sqlRows = () =>
      parse(records.value)
        .map(
          (row) =>
            "INSERT INTO sample (" +
            Object.keys(row)
              .map((k) => '"' + k.replaceAll('"', '""') + '"')
              .join(", ") +
            ") VALUES (" +
            Object.values(row)
              .map((v) => "'" + String(v).replaceAll("'", "''") + "'")
              .join(", ") +
            ");",
        )
        .join("\n");
    add(
      kind,
      count,
      group("Dates & template", from, to, template),
      bar(
        button("Generate", () => (records.value = json(generate()))),
        act("UUID", () => crypto.randomUUID()),
        act("Password", password),
      ),
      records,
      actions({
        "SQL inserts": sqlRows,
        JSON: () => download("data.json", parse(records.value)),
        CSV: () =>
          download(
            "data.csv",
            Papa.unparse(parse(records.value), { escapeFormulae: true }),
          ),
        SQL: () => download("seed.sql", sqlRows()),
      }),
      group(
        "Profiles & autofill",
        name,
        button("Save profile", async () => {
          if (!name.value) throw Error("Name required");
          const data = parse(records.value);
          if (!Array.isArray(data)) throw Error("Expected a list of records");
          await store("profiles", [
            { name: name.value, data, template: template.value },
            ...(await load("profiles")).filter((r) => r.name !== name.value),
          ]);
          toast("Saved");
        }),
        button("Load profile", async () => {
          const r =
            (await load("profiles")).find((r) => r.name === name.value) ??
            (await load("profile:" + name.value, null));
          if (!r) throw Error("Profile missing");
          records.value = json(r.data);
          template.value = r.template;
        }),
        act("Fill empty fields", async () => {
          if (
            !approve(
              "profile-fill",
              "Fill empty form fields on this tab?",
              (await tab()).url,
            )
          )
            return;
          return run((row) => {
            let count = 0;
            for (const i of document.querySelectorAll(
              "input:not([disabled]):not([readonly])",
            )) {
              if (
                !["text", "email", "tel"].includes(i.type) ||
                i.value ||
                !i.getClientRects().length
              )
                continue;
              const key = (
                i.autocomplete +
                " " +
                i.name +
                " " +
                i.type +
                " " +
                i.placeholder
              ).toLowerCase();
              const k =
                ["email", "company", "phone", "city", "address", "name"].find(
                  (k) => key.includes(k),
                ) || (i.type === "tel" ? "phone" : "");
              if (k && row[k]) {
                Object.getOwnPropertyDescriptor(
                  HTMLInputElement.prototype,
                  "value",
                ).set.call(i, row[k]);
                i.dispatchEvent(new Event("input", { bubbles: true }));
                i.dispatchEvent(new Event("change", { bubbles: true }));
                count++;
              }
            }
            return { filled: count };
          }, parse(records.value)[0]);
        }),
      ),
    );
  } else {
    const name = input("Snippet name"),
      list = el("div", "stack");
    async function refresh() {
      list.replaceChildren();
      for (const record of await load("snippets"))
        list.append(
          bar(
            button(record.name, () => {
              text.value = record.text;
              name.value = record.name;
            }),
            button("Delete", async () => {
              await store(
                "snippets",
                (await load("snippets")).filter((x) => x.name !== record.name),
              );
              refresh();
            }),
          ),
        );
    }
    refresh();
    const fmt = (parser) =>
      format(val(), { parser, plugins: [babel, estree, css, html] });
    const tasks = el("div"),
      task = input("New task");
    async function todo() {
      tasks.replaceChildren();
      for (const t of await load("tasks"))
        tasks.append(
          button("✓ " + t, async () => {
            await store(
              "tasks",
              (await load("tasks")).filter((a) => a !== t),
            );
            todo();
          }),
        );
    }
    todo();
    const docs = el("div", "stack");
    for (const [label, url] of entries({
      MDN: "https://developer.mozilla.org/",
      React: "https://react.dev/",
      Next: "https://nextjs.org/docs",
      Git: "https://git-scm.com/docs",
      HTTP: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status",
    })) {
      const a = el("a", "", label);
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener";
      docs.append(a);
    }
    add(
      text,
      button("Save locally", () => {
        space.notes = val();
        save();
        toast("Notes saved");
      }),
      group(
        "Snippets & clipboard",
        name,
        button("Save snippet", async () => {
          if (!name.value) throw Error("Name required");
          await store("snippets", [
            { name: name.value, text: val() },
            ...(await load("snippets")).filter((r) => r.name !== name.value),
          ]);
          refresh();
        }),
        button(
          "Paste clipboard",
          async () => (text.value = await navigator.clipboard.readText()),
        ),
        list,
      ),
      group(
        "Format, preview & compare",
        actions({
          SQL: () => sql(val()),
          JavaScript: () => fmt("babel"),
          CSS: () => fmt("css"),
          HTML: () => fmt("html"),
          "Minify JSON": () => JSON.stringify(obj()),
          "Minify JS": async () =>
            (await jsMin(val(), { compress: false, mangle: false })).code,
          "Minify CSS": () => cssMin(val()).css,
          Markdown: () => {
            const div = el("div");
            div.innerHTML = DOMPurify.sanitize(marked.parse(val()), {
              ALLOWED_TAGS: [
                "p",
                "ul",
                "ol",
                "li",
                "strong",
                "em",
                "code",
                "pre",
                "blockquote",
                "h1",
                "h2",
                "h3",
                "br",
                "table",
                "tr",
                "th",
                "td",
              ],
              ALLOWED_ATTR: [],
            });
            return div;
          },
          "CSV editor": () =>
            table(Papa.parse(val(), { header: true }).data, true),
        }),
        second,
        act("Compare", () => difference(val(), second.value)),
      ),
      group(
        "Text & math",
        actions({
          Statistics: () => ({
            bytes: bytes(val()).length,
            words: val().match(/\S+/g)?.length || 0,
            characters: Array.from(val()).length,
            lines: lines().length,
          }),
          Unique: () => [...new Set(lines())].join("\n"),
          Sort: () => lines().sort().join("\n"),
          Calculate: () => calc(jsep(val())),
          Dependencies: () => ({
            ...obj().dependencies,
            ...obj().devDependencies,
          }),
        }),
      ),
      group(
        "Project tasks",
        task,
        button("Add task", async () => {
          if (task.value)
            await store("tasks", [...(await load("tasks")), task.value]);
          task.value = "";
          todo();
        }),
        tasks,
      ),
      group(
        "Quick reference",
        p("Enter a file extension, status code or Git keyword above."),
        actions({
          MIME: () =>
            mime.getType(val()) || mime.getExtension(val()) || "Unknown",
          HTTP: () =>
            [
              "200 OK",
              "201 Created",
              "204 No Content",
              "301 Moved Permanently",
              "302 Found",
              "304 Not Modified",
              "400 Bad Request",
              "401 Unauthorized",
              "403 Forbidden",
              "404 Not Found",
              "409 Conflict",
              "422 Unprocessable Content",
              "429 Too Many Requests",
              "500 Internal Server Error",
              "502 Bad Gateway",
              "503 Service Unavailable",
              "504 Gateway Timeout",
            ].filter((s) => s.toLowerCase().includes(val().toLowerCase())),
          Git: () =>
            [
              "git status — current changes",
              "git diff — compare changes",
              "git branch — list branches",
              "git log — history",
              "git switch — change branch",
              "git add — stage files",
              "git commit — record staged changes",
              "git fetch — download remote changes",
            ].filter((s) => s.includes(val())),
        }),
        docs,
      ),
    );
  }
}
