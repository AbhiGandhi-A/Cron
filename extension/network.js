import { consoleControls } from "./live.js";
import { approve } from "./confirmations.js";
import { importHar, exportHar, redirectPaths } from "./har.js";
import { asCurl } from "./tester.js";
import { tab, run, redact, download, json } from "./shared.js";
import { difference } from "./studio.js";
export function network(c) {
  const {
    el,
    input,
    select,
    bar,
    button,
    add,
    go,
    act,
    group,
    p,
    show,
    repeat,
  } = c;
  let rows = [],
    baseline = "",
    stop = () => {};
  const filter = input("Filter by URL, method, status or resource type"),
    mode = select("Network filter", [
      "All",
      "Fetch / XHR",
      "Failed",
      "Slow > 1s",
      "Duplicates",
      "Redirects",
    ]);
  const list = el("section", "stack"),
    status = el("small");
  function render() {
    const totals = new Map();
    for (const r of rows) totals.set(r.url, (totals.get(r.url) || 0) + 1);
    const selected = rows.filter(
      (r) =>
        [r.method, r.status, r.url, r.type]
          .join(" ")
          .toLowerCase()
          .includes(filter.value.toLowerCase()) &&
        [
          true,
          /fetch|xhr|xmlhttprequest/i.test(r.type),
          r.status === 0 || r.status >= 400,
          r.ms > 1000,
          totals.get(r.url) > 1,
          !!r.redirect,
        ][mode.selectedIndex],
    );
    const start = Math.min(...rows.map((x) => x.start)),
      duration = Math.max(1, ...rows.map((x) => x.start - start + x.ms));
    list.replaceChildren(
      p(selected.length + " of " + rows.length + " requests"),
    );
    for (const r of selected) {
      const line = el("div");
      line.style.cssText =
        "height:5px;border-radius:3px;background:var(--accent);margin-left:" +
        (100 * (r.start - start)) / duration +
        "%;width:" +
        Math.max(0.5, (100 * r.ms) / duration) +
        "%";
      const d = group(
        [r.status, r.method, r.type, r.ms + "ms", r.url]
          .filter(Boolean)
          .join(" · "),
        el("pre", "", json(r)),
        bar(
          button("Edit request", () => go("api", r)),
          button("Copy cURL", async () => {
            await navigator.clipboard.writeText(asCurl(redact(r)));
            c.toast("Copied sanitized request");
          }),
          button("Set baseline", () => {
            baseline = r.body || r.response || "";
          }),
          act("Compare", () =>
            difference(baseline, r.body || r.response || ""),
          ),
        ),
      );
      list.append(line, d);
    }
  }
  filter.oninput = mode.onchange = render;
  const file = input("HAR file");
  file.type = "file";
  file.onchange = async () => {
    try {
      stop();
      const har = JSON.parse(await file.files[0].text());
      rows = importHar(har);
      render();
    } catch {
      c.toast("Invalid HAR file");
    }
  };
  async function capture(content) {
    const t = await tab(),
      origin = new URL(t.url).origin;
    if (
      !approve(
        content ? "capture-json" : "capture-metadata",
        "Open DevTools on your own application first. Capture " +
          (content ? "JSON samples and " : "") +
          "metadata from " +
          origin +
          " for up to 10 minutes? Review sensitive data before exporting.",
        origin,
      )
    )
      return;
    stop();
    const key = "session:" + t.id;
    await chrome.storage.session.set({
      [key]: {
        origin,
        on: true,
        content,
        until: Date.now() + 600000,
        rows: [],
      },
    });
    rows = [];
    render();
    status.textContent = "Listening · keep DevTools open";
    const cancel = repeat(async () => {
      const session = (await chrome.storage.session.get(key))[key];
      if (!session || Date.now() > session.until) {
        stop();
        return;
      }
      if (
        session.rows.length !== rows.length ||
        session.rows.at(-1)?.start !== rows.at(-1)?.start
      ) {
        rows = session.rows;
        render();
      }
    }, 1500);
    stop = () => {
      cancel();
      chrome.storage.session.remove(key);
      status.textContent = "Stopped";
    };
    c.signal.addEventListener("abort", stop, { once: true });
  }
  add(
    button("Load resource timings", async () => {
      stop();
      rows = await run(() =>
        performance
          .getEntriesByType("resource")
          .slice(-150)
          .filter((x) => /^https?:/.test(x.name))
          .map((x) => ({
            url: x.name.split(/[?#]/)[0],
            type: x.initiatorType,
            ms: Math.round(x.duration),
            status: x.responseStatus,
            start: performance.timeOrigin + x.startTime,
          })),
      );
      render();
    }),
    p(
      "For method, status and JSON samples, open DevTools before starting. Capture covers same-origin traffic until you leave this tool or reload the page.",
    ),
    bar(
      button("Start metadata", () => capture(false)),
      button("Include JSON", () => capture(true)),
      button("Stop", () => stop()),
    ),
    status,
    group("Page errors", consoleControls(c)),
    group(
      "HAR import & export",
      file,
      button("Export HAR", () => download("network.har", exportHar(rows))),
      button("Include sanitized JSON", () => {
        if (
          approve(
            "export-json",
            "Export captured JSON samples? Sensitive data may remain. Review before sharing.",
          )
        )
          download("network.har", exportHar(rows, true));
      }),
      act("Redirect chains", () => redirectPaths(rows)),
      act("Endpoint list", () => [...new Set(rows.map((x) => x.url))]),
    ),
    filter,
    mode,
    list,
  );
}
