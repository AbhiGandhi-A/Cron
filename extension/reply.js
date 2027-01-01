import { marked } from "marked";
import DOMPurify from "dompurify";

// Keep generated markup inert, including raw HTML examples and image URLs.
const escapeText = (text) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const renderer = new marked.Renderer();
renderer.html = (token) => escapeText(token.text);
renderer.image = (token) => escapeText(token.text);
export function renderReply(text) {
  const root = document.createElement("div");
  root.className = "reply";
  try {
    const html = marked.parse(text, {
      renderer,
      gfm: true,
      breaks: true,
      async: false,
    });
    root.append(
      DOMPurify.sanitize(html, {
        RETURN_DOM_FRAGMENT: true,
        ALLOWED_TAGS: [
          "p",
          "strong",
          "em",
          "del",
          "code",
          "pre",
          "br",
          "hr",
          "h1",
          "h2",
          "h3",
          "h4",
          "h5",
          "h6",
          "ul",
          "ol",
          "li",
          "blockquote",
          "a",
          "table",
          "thead",
          "tbody",
          "tr",
          "th",
          "td",
        ],
        ALLOWED_ATTR: ["href", "start"],
        ALLOW_DATA_ATTR: false,
        ALLOW_ARIA_ATTR: false,
      }),
    );
    for (const link of root.querySelectorAll("a")) {
      if (!/^https?:\/\//i.test(link.getAttribute("href") || "")) {
        link.replaceWith(...link.childNodes);
        continue;
      }
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.title = link.href;
    }
    for (const table of root.querySelectorAll("table")) {
      const frame = document.createElement("div");
      frame.className = "reply-table";
      frame.tabIndex = 0;
      table.replaceWith(frame);
      frame.append(table);
      if (table.rows[0]?.cells.length === 2) table.className = "pair";
    }
  } catch {
    root.textContent = text;
  }
  return root;
}
