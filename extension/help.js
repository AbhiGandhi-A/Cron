const start = {
  mail: "Choose Guest inbox for a temporary address, or My inbox for your account. Create an inbox, copy its address into a test form and open incoming messages here.",
  api: "Choose a method and URL. Direct browser sends from this computer. Website server sends through your account. Check headers and body before sending.",
  network:
    "Load timings for the current page, or open Chrome DevTools first and start capture. Reproduce the request, then choose it in the list.",
  console:
    "Choose Listen for new errors and reproduce the problem on the selected page. New errors appear above older ones. The × count groups repeats. Groq is optional.",
  hooks:
    "Sign in and name an endpoint. A webhook receives requests for inspection. A mock API sends a configured response. List your endpoints to copy or test a URL.",
  issues:
    "Enter a title and details, choose severity and save a report. Find issues loads saved reports. Open one to record steps or retry.",
  json: 'Paste JSON such as {"id":1} and validate it. Open a section for comparisons, schema checks, data conversion or model generation.',
  convert:
    "Enter a value in the first field, then choose a conversion. Results appear below the controls. Only use test credentials.",
  data: "Choose a record type and count, then generate sample records. Review them before exporting or filling a test form.",
  code: "Paste code or notes, then open a section to format, compare or save them. Snippets and tasks stay in this workspace.",
  frontend:
    "Use Pick element and click an element on the current page, or enter its CSS selector. Inspect styles and measure layout before trying changes.",
  storage:
    "Choose local or session storage. List keys first, then enter a key to read it. Editing storage can sign you out or change page behavior.",
  quality:
    "Open the page you want to test and grant access. Choose a check, then review the results below. Automated accessibility tests require manual follow-up.",
  ai: "Choose a task and type a question. Press Enter to send or Shift + Enter for a new line. Follow-ups include up to three recent exchanges. New chat starts without that context.",
  account:
    "Sign in with your website account or create one. Refresh the session after signing in on the website.",
  privacy:
    "Control saved history, blocked sites, approvals and cloud access. Check what is stored before clearing local data.",
  workspace:
    "Create or switch workspaces to separate favorites, notes and saved items. Your website account is shared.",
  settings:
    "Adjust appearance, preferences and optional sharing. Review exported data before giving it to anyone.",
};
const tips = {
  "Analyze current page":
    "Collect the active page’s title, site, accessibility checks, loading measurements and available HTTP failures. Review the first sharing prompt for this site. Open the Page report in your message to see what was measured.",
  "Apply parameters":
    "Rebuild the URL using the query parameters in the editor.",
  Bookmark: "Save the current URL in this workspace for reuse.",
  "Remove bookmark": "Remove this saved address from the list.",
  "Preview CSS":
    "Show your CSS in an isolated preview before changing the page.",
  "Preview SVG":
    "Render a sanitized preview of SVG markup pasted into the editor.",
  "Edit request":
    "Load the captured method and URL in API Tester. Review missing or masked values before sending.",
  "Edit generated request":
    "Load the suggested request into API Tester for review. Nothing is sent until you choose Send request.",
  "Open in tester":
    "Copy the selected request into the API editor without sending it.",
  "Open JSON Studio":
    "Move the response into JSON Studio to inspect or format it.",
  "Use example": "Load sample values into the request editor.",
  Environments:
    "Open saved sets of variables and choose one to use for your request.",
  "My templates": "Browse request patterns saved locally.",
  "Save template": "Save the current fields as a reusable starting point.",
  Collections:
    "Find locally saved requests by collection and load one for editing.",
  "Save profile":
    "Give your generated data a name so you can use it again in this workspace.",
  "Load profile":
    "Enter a saved profile name to restore its records and template.",
  "Save locally":
    "Save the current editor text as workspace notes on this device.",
  "Paste clipboard":
    "Replace the editor contents with plain text from the clipboard.",
  "Test pattern":
    "Enter a regular expression, flags and sample text to see which parts match.",
  "Number bases":
    "Enter a number to see how it is represented in different bases.",
  "User agent":
    "Paste a browser identifier to inspect platform and browser information. Leave it blank for this browser.",
  Color: "Enter a CSS color to see equivalent color formats.",
  "Next rows": "View the next 100 matching records.",
  "Previous rows": "Go back one page of matching records.",
  "Next page": "Load the next page of matching reports.",
  "Previous page": "Go back one page of matching reports.",
  Next: "Open the Next.js documentation in a new tab.",
  "Retry inbox":
    "Check the existing mailbox again without creating another one.",
  "Start again": "Request a new inbox after the previous address has expired.",
  Collection:
    "Load a data collection template. Review the methods and sample records before creating it.",
  Proxy:
    "Load a forwarding template. Enter your upstream API address and review the forwarding rules.",
  "Save privacy settings":
    "Apply excluded domains and local history retention, then remove expired entries.",
  "Stop all background alerts": "Stop background inbox and webhook checks.",
  "Clear local data":
    "Delete this extension’s local workspaces, preferences, notes and remembered approvals.",
  "Manage extension permissions":
    "Open Chrome’s extension settings to review access to sites.",
  "Manage workspaces":
    "Open the switcher for your local groups of tools, favorites and notes.",
  "Create workspace":
    "Enter a new name to create a separate set of local tools and data.",
  "Create account":
    "Open registration or submit the completed name, email and password to create your website account.",
  "Sign up":
    "Open registration with your name, email and a password of at least 12 characters.",
  "Sign in":
    "Open Account or submit the entered website credentials to unlock connected tools.",
  "Sign out":
    "End the session shared with the website. Local workspace data remains.",
  "Sync theme & favorites to Chrome":
    "Save the theme and favorite tool choices in Chrome Sync.",
  "Restore Chrome preferences":
    "Apply the theme and favorites previously synced to this browser profile.",
  "Prepare workspace backup":
    "Place the workspace export into the text editor for review.",
  "Restore workspace from downloaded file":
    "Select your backup JSON file. Restoring replaces saved workspace items.",
  "Save as local API template":
    "Keep the request in this workspace for reuse in API Tester.",
  "Share file or text":
    "Upload the chosen content to your configured service. Anyone with the resulting link can download it.",
  "Revoke link":
    "Delete the shared content from your configured service. Downloaded copies remain.",
  "Import API templates from text":
    "Read request templates from the pasted JSON into this workspace.",
  "SQL inserts":
    "Turn generated records into SQL INSERT statements without running them.",
  Markdown: "Preview formatted Markdown with unsafe markup removed.",
  Calculate: "Enter a mathematical expression to see the result.",
  Dependencies:
    "Paste package.json to combine dependencies and devDependencies.",
  MIME: "Enter a file extension or media type to find its matching type or extension.",
  HTTP: "Enter a status code or keyword to filter the HTTP reference list.",
  Git: "Enter a keyword to find matching Git commands. Commands are never executed.",
  Open: "Open the edited address in a new browser tab.",
  "Use current URL": "Read the address from the selected browser tab.",
  Retry: "Try the last failed operation again.",

  "Guest inbox":
    "Open the mailbox linked to this browser cookie. A new guest address expires after 24 hours.",
  "My inbox": "Load your signed-in mailbox and messages.",
  "Create inbox": "Request a new address and show its expiration timer.",
  "New identity": "Generate a test name and password paired with this mailbox.",
  "Fill registration":
    "Put the test identity into empty registration fields without submitting.",
  "Fill OTP":
    "Insert the code into a matching empty verification field on this page.",
  "Fill email": "Insert the inbox address into an empty email field.",
  Refresh: "Check the server for new messages now.",
  "Mark read": "Update the message’s read status on the server.",
  Newer: "Show the previous page of newer messages.",
  Older: "Show the next page of older messages.",
  "Send request":
    "Send the selected method, URL, headers and body. Inspect status, time and response below.",
  "Generate random API":
    "Create a real public or private bearer-key endpoint with five sample products and load it into the tester.",
  "GraphQL template":
    "Prefill the method and body for a GraphQL query. Enter the endpoint before sending.",
  "Check response":
    "Run the selected assertion against your latest response. Set the field and expected value first.",
  "Diff response":
    "Compare response text against the comparison input to identify changes.",
  "Import cURL":
    "Paste a cURL command. Load its URL, method, headers and body into the editor without sending.",
  "Export cURL":
    "Convert this request into a command. Review credentials before sharing.",
  "Import Postman":
    "Paste collection JSON and import its requests into your workspace.",
  "Explore OpenAPI":
    "Paste a JSON or YAML specification to list available operations.",
  "Use operation": "Load the chosen API operation into the request editor.",
  "Generate code":
    "Turn the current request into a code sample in your chosen language.",
  "Save environment":
    "Save named variables for use in request fields. Avoid storing production secrets.",
  "Save request": "Keep a copy in the selected local collection.",
  History: "Load recent requests saved in this workspace.",
  Connect: "Open a WebSocket or event stream to the entered URL.",
  Disconnect: "Close the current connection.",
  "Send socket message": "Send the typed message through the open WebSocket.",
  "Load resource timings":
    "List recent page resources with duration and available status codes. No DevTools recording is needed.",
  "Start metadata":
    "With DevTools open, log new same-origin requests without response samples.",
  "Include JSON":
    "Capture same-origin request metadata and JSON samples while DevTools is open. Samples may contain sensitive data.",
  Stop: "End active network capture.",
  "Set baseline":
    "Save the current request list as a reference for comparison.",
  "Read errors":
    "Refresh the error feed immediately. While listening it also updates automatically.",
  "Listen for new errors":
    "Monitor this page for up to ten minutes. Reproduce the bug after starting. Keep DevTools open to include recent failed requests on this page and new network errors. Earlier JavaScript console messages are unavailable.",
  "Enable Groq suggestions":
    "Send up to ten recent and then new distinct errors for plain-language suggestions. Requires sign-in. Review the site for private data first.",
  "Stop Groq suggestions":
    "Discard queued analyses and keep collecting errors locally. Requests already sent may finish.",
  "Stop listening":
    "Detach the page listeners and stop automatic suggestions. Current results stay visible.",
  "Clear errors":
    "Remove displayed errors and queued suggestions. Listening continues if active.",
  "Ask in chat":
    "Open the assistant with this error in the draft. Review it before sending.",
  "Export HAR": "Download a network archive without captured response bodies.",
  "Include sanitized JSON":
    "Download a HAR with masked response samples. Check the file for remaining secrets.",
  "Redirect chains":
    "Follow recorded redirect destinations to identify extra hops or loops.",
  "Endpoint list": "List distinct request URLs in the capture.",
  "New webhook":
    "Create a receiving URL. Send a test event to it, then open List webhooks.",
  "List webhooks":
    "Load your webhook URLs and open one to inspect incoming requests.",
  "Watch requests": "Refresh the request list while this tool is open.",
  "List APIs": "Show saved endpoints and controls to copy, edit or test them.",
  "Create API":
    "Save the configuration as an endpoint. Public endpoints can be called by anyone with the URL.",
  "Test API": "Open the endpoint in API Tester without executing it.",
  Regenerate:
    "Replace the current endpoint address or credentials. Existing callers may stop working.",
  "Generate with AI":
    "Open the assistant in Create API mode. Describe the endpoint before sending.",
  "Find issues":
    "Filter your saved reports by search text and resolution status.",
  "Analyze error": "Send the report to Groq for a diagnosis and suggested fix.",
  "Save steps": "Keep reproduction steps with this issue in your workspace.",
  "Create issue":
    "Prepare a report for your account. Review the details before saving.",
  "Apply selected severity":
    "Update this issue with the severity selected above.",
  "Ask assistant":
    "Send the current prompt through CronJobs to Groq. Create API makes a real endpoint with AI-selected, public or private bearer-key authentication.",
  "New chat":
    "Clear the active thread and start with no previous messages. Saved local history remains.",
  "Local conversations":
    "Read previously saved exchanges for this workspace without sending them to Groq.",
  "Clear conversations":
    "Erase this workspace’s saved chat history and clear the current thread.",
  SEO: "Read the title, description, headings, canonical URL and structured data from the active page.",
  Accessibility:
    "Look for missing language, image descriptions and labels on page controls.",
  "Run accessibility audit":
    "Run axe checks on the page. Review violations and items needing manual checks.",
  Performance:
    "Read timing and Web Vitals metrics. Interact with the page first for more complete results.",
  Images:
    "List page images and inspect their source, descriptions and dimensions.",
  PWA: "Check for web app metadata and service worker support.",
  "Social preview":
    "Show Open Graph and Twitter metadata used for shared links.",
  "Check contrast":
    "Enter foreground and background colors to see the contrast ratio.",
  "List same-site links":
    "Collect links on the current site before checking their responses.",
  "Pick element":
    "Activate the picker, then click a page element to capture its selector.",
  Inspect:
    "Enter a CSS selector to see the matching element, XPath and computed styles.",
  Measure: "Read the position and size of the selected element.",
  "Colors & fonts": "Summarize colors and typefaces used on this page.",
  "Layout problems":
    "Look for elements that extend beyond the visible viewport.",
  "CSS variables": "Read custom CSS properties from the page.",
  "Grid overlay": "Toggle a layout grid over the page.",
  Outline: "Toggle outlines around page elements.",
  "Apply / remove":
    "Toggle the entered CSS on the active page. Reloading also removes it.",
  "Open responsive window":
    "Open the page at the chosen window dimensions to test smaller screens.",
  "Pick color": "Choose a screen pixel with the eyedropper and read its color.",
  Keys: "List stored key names for the chosen storage area.",
  Read: "Enter a key to show its saved value.",
  Set: "Enter a key and value to create or replace stored data.",
  Remove: "Delete the named key from the selected storage area.",
  Clear: "Erase all keys in the selected area for this site.",
  "Cookie metadata":
    "Request access to this site’s cookies and show their attributes without displaying values.",
  "Storage usage": "Estimate storage used by this origin.",
  Cache: "List browser caches for this site.",
  Databases: "List the site’s IndexedDB databases.",
  "Browse database": "Inspect the selected IndexedDB store and its records.",
  "Use current page": "Load the active page URL into the editor.",
  "Clean trackers": "Remove known tracking parameters from the URL.",
  "Switch origin":
    "Replace the URL origin while keeping the rest of the address.",
  "Group selected tabs": "Put highlighted browser tabs into one group.",
  Format: "Indent the pasted JSON for reading.",
  Minify: "Remove unnecessary JSON whitespace.",
  Validate: "Check the syntax without changing your input.",
  Tree: "Expand nested keys and values.",
  Table: "Show records as a filterable table.",
  Repair: "Try fixing malformed JSON. Review the proposed output.",
  Sort: "Arrange the input in sorted order.",
  Escape: "Convert raw text to a quoted JSON string.",
  Unescape: "Parse a quoted JSON string to recover its text.",
  Analyze: "Count fields, nesting depth and value types.",
  Extract: "Enter a JSONPath such as $.items[*] to select nested values.",
  "Remove fields": "Enter field names to strip them from nested JSON.",
  Compare: "Provide both inputs to see differences.",
  "Check schema":
    "Paste a JSON Schema in the second field and validate the first input.",
  Schema: "Infer a JSON Schema from the sample values.",
  Zod: "Generate a Zod validation model from your sample JSON.",
  "Create mock API": "Use this JSON as the response for a new mock endpoint.",
  JWT: "Paste a test token to decode its header, claims and expiry. This does not verify its signature.",
  "SHA-256": "Compute a digest of your input locally.",
  Decode: "Decode Base64 into readable text.",
  "Case & slug": "Convert text into naming styles and URL slugs.",
  URL: "Split an absolute URL into origin, path, query and fragment.",
  "Convert date": "Enter a timestamp or date to see equivalent date formats.",
  Bytes: "Choose the input unit and convert a size across byte units.",
  "CSS pixels": "Set font and viewport dimensions to compare CSS lengths.",
  "Create QR": "Turn the input into a QR code.",
  UUID: "Generate a random unique identifier.",
  Password: "Generate a new random password locally.",
  Generate:
    "Create the requested number of sample records and put them in the records editor.",
  "Fill empty fields":
    "Use the generated profile on the current page. Existing values are preserved.",
  "Save snippet": "Store your code with its name in this workspace.",
  "Add task": "Add the entered task to your local checklist.",
  "CSV editor": "Parse comma-separated text into an editable table.",
  Unique: "Remove duplicate lines.",
  Statistics: "Count text and line statistics.",
  "Grant site access":
    "Choose Allow in Chrome to remember access for this site across DevDock tools.",
  "Check access":
    "Check the current page permission again after granting access.",
  "Refresh session":
    "Check your current website login without submitting the form.",
  "Reset remembered approvals":
    "Clear DevDock approvals so the next action asks again. Chrome permissions are separate.",
};
export function installHelp({ id, main, top, signal, btn, el }) {
  const help = btn(
    "?",
    () => toggle(!main.classList.contains("explaining")),
    "help-toggle",
  );
  help.title = "How to use this tool";
  help.setAttribute("aria-label", help.title);
  help.setAttribute("aria-pressed", "false");
  top.append(help);
  const guide = el("aside", "stack guide"),
    heading = el("strong"),
    detail = el("p");
  const close = btn("Done", () => toggle(false), "outline");
  guide.append(
    heading,
    detail,
    el(
      "small",
      "",
      "Choose a ? control for an explanation. Done restores normal actions.",
    ),
    close,
  );
  guide.setAttribute("aria-live", "polite");
  function toggle(on) {
    main.classList.toggle("explaining", on);
    help.setAttribute("aria-pressed", String(on));
    if (!on) {
      guide.remove();
      return;
    }
    heading.textContent = "How to use " + top.querySelector("h1").textContent;
    detail.textContent =
      start[id] || "Choose a control below to see what happens.";
    top.after(guide);
  }
  main.addEventListener(
    "click",
    (e) => {
      if (!guide.isConnected) return;
      const b = e.target.closest("button,summary,a");
      if (!b || guide.contains(b) || top.contains(b)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const name = (b.getAttribute("aria-label") || b.textContent).trim();
      heading.textContent = name.slice(0, 80);
      const section = b
        .closest("details")
        ?.querySelector("summary")?.textContent;
      const conversion = /^(To|From) (CSV|YAML|XML)$/.exec(name);
      const specific = {
        "issues:Retry":
          "Repeat the saved API request on the website. Review it first because it may change remote data.",
        "data:JSON": "Download the generated rows as a JSON file.",
        "data:CSV": "Download the generated rows as a comma-separated file.",
        "data:SQL":
          "Download INSERT statements as a SQL file. They are not run.",
        "network:Compare":
          "Compare loaded requests with your baseline to see changes.",
        "json:Compare":
          "Paste another JSON document into the second field to see the changes.",
      };
      const fields =
        b.tagName === "SUMMARY"
          ? [
              ...b.parentElement.querySelectorAll(
                "button, input, textarea, select",
              ),
            ]
              .map(
                (el) => el.getAttribute("aria-label") || el.textContent.trim(),
              )
              .filter(Boolean)
              .slice(0, 6)
          : [];
      const prefixTips = [
        [
          /^Local-only mode/,
          "Toggle website calls. Local tools remain accessible while cloud features are blocked.",
        ],
        [
          /^Remember destructive/,
          "Allow separate one-time approvals for actions such as deletions. Switching it off clears those approvals.",
        ],
        [
          /^Save tool, request/,
          "Choose whether recent tools, requests and AI history are saved locally.",
        ],
        [/^Switch to/, "Change the panel theme between light and dark."],
        [
          /^Minify /,
          "Remove unnecessary whitespace from the code and show the compact result.",
        ],
        [/^Stop .*alerts/, "Turn off background checks for the selected item."],
        [/^✓ /, "Remove this completed task from the workspace checklist."],
      ];
      detail.textContent =
        specific[id + ":" + name] ||
        (b.tagName === "A" && b.target === "_blank"
          ? "Open " + name + " in a new tab."
          : "") ||
        (id === "code" && /^(SQL|JavaScript|CSS|HTML)$/.test(name)
          ? "Paste " +
            name +
            " in the editor and format it with consistent spacing. The code is not executed."
          : "") ||
        (fields.length
          ? "Expand this section to use " +
            fields.join(", ") +
            ". Open the section before entering help mode to explore individual controls."
          : "") ||
        prefixTips.find(([pattern]) => pattern.test(name))?.[1] ||
        (Object.hasOwn(tips, name) ? tips[name] : "") ||
        (b.tagName === "SUMMARY"
          ? "Open this section to see its fields and actions. " +
            (start[id] || "")
          : conversion
            ? "Convert " +
              (conversion[1] === "To"
                ? "JSON into " + conversion[2]
                : conversion[2] + " into JSON") +
              " in the result area."
            : /^(Java|Dart|Python|TypeScript)$/.test(name)
              ? "Generate a " +
                name +
                " model from sample JSON. Missing properties become optional."
              : /^Copy/.test(name)
                ? "Put the selected value on your clipboard. Check it for sensitive data before sharing."
                : /^(Export|Download)/.test(name)
                  ? "Save a local file with the current data. Review it before sharing."
                  : /^Delete/.test(name)
                    ? "Remove this item. Check the selection before continuing."
                    : /^Enable .* alerts/.test(name)
                      ? "Check for new items once per minute for up to 24 hours. Chrome may request notification permission."
                      : /^(Base64|URL|HTML|Unicode|Decode)/.test(name)
                        ? "Use the text field as input. This operation converts the encoding and shows a new value below."
                        : (section
                            ? "In " +
                              section +
                              ", use the fields above this control. "
                            : "") +
                          (start[id] || "Select the item to open it."));
      guide.scrollIntoView({ block: "nearest" });
    },
    { capture: true, signal },
  );
  signal.addEventListener("abort", () => toggle(false), { once: true });
}
