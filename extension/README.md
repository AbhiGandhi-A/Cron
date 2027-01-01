# DevDock 0.3.1

This directory is independent from the website. It builds a Manifest V3 Chrome side panel, a static web preview, and a downloadable ZIP. Only the optional sharing feature needs an extension-specific server route. There are no screenshot or scheduler tools.

## Install and deploy

Use Node 22.12+ in this directory.

```sh
npm ci
npm run build
```

1. Open chrome://extensions, turn on Developer mode and choose Load unpacked. Select the generated dist folder. After rebuilding, use Reload on the extension card.
2. Pin the toolbar icon. Click it on an ordinary HTTP(S) page to open the panel and grant temporary tab access. Some Chrome pages cannot be inspected.
3. Open Account in the installed extension to register or sign in. The session is shared with the website. If unavailable, check Chrome cookie and site access settings and refresh the session.
4. For Vercel, create a separate project with **extension** as its root and the Other preset. The included vercel.json selects npm run build and public/. Use Download ZIP on the landing page to download devdock.zip, extract it and load the extracted directory. A hosted preview cannot act as Chrome's side panel.

The landing page includes the live preview from preview.html. Get Extension opens the manual installation steps until you set CHROME_WEB_STORE_URL to the full https://chromewebstore.google.com/detail/... listing URL in .env.local or Vercel and rebuild.

Set NEXT_PUBLIC_APP_URL to the existing website origin. The build also accepts NEXTAUTH_URL and can read the two origin settings from .env or .env.local in this directory or its parent. Without configuration it uses the website's production origin. Local HTTP builds accept localhost and 127.0.0.1. The browser receives only the origin. Do not copy a website secrets file into this directory. Sign-in, registration, guest and account mail, server requests, test URLs, generated APIs, issues and Groq calls go through existing website routes.

## Where the roadmap lives

| Items | Open | Scope and boundaries |
| --- | --- | --- |
| 1–12 | Home, workspaces, settings | Ctrl/Cmd K, arrows and Enter for search. Star a tool to pin it. Context-menu actions accept selected JSON or text. Workspace history and preferences are separate from website accounts. |
| 13–24 | Temporary Email | Choose guest or account. Open a message to find its code and links. Autofill asks once per action and site. Inbox and webhook views refresh every 20 seconds while visible. Optional background alerts check once a minute, with backoff, for up to 24 hours. Chrome keeps item IDs and mailbox credentials in extension session memory. The latest watch of each kind applies across workspaces. Stop alerts under Privacy. Guest mailbox cookies and delivery depend on website configuration. Opening an account mailbox may rotate its token. |
| 25–46 | API Tester | Choose Direct browser for localhost. Grant the individual host when prompted. Server mode sends data to the website. Use {{baseUrl}} for variables and {{last.data.id}} for the previous JSON response. cURL supports common HTTP flags, Postman supports nested folders, parameters, raw, URL-encoded and GraphQL requests. File and multipart Postman entries are rejected explicitly. Swagger and OpenAPI support JSON, YAML and local references. Streaming connections last until disconnection or tool exit. |
| 47–62 | Network Inspector | Resource timing works without DevTools. Open DevTools on your application before starting same-origin capture. Up to 80 entries are held in Chrome session storage. Capture stops on navigation, panel exit or after ten minutes. Optional JSON samples are limited to 6,000 characters. HAR exports default to metadata. JSON samples require opt-in. Query strings, cookies and credentials are excluded from capture. Console capture temporarily wraps console.error and observes error events on the selected page. |
| 63–77 | Webhooks & Mock APIs | Generate random API in API Tester or Webhooks & Mock APIs creates a public GET endpoint with five synthetic products after initial confirmation. It counts toward the account limit. Use List APIs to pause or delete it. Watch a webhook, inspect its requests, then set a destination in the tester. The JSON editor controls methods, sources, CORS and rate limits. Collections and proxy destinations must be allowed by the existing backend. Keep one-time secrets private. |
| 78–99 | JSON Studio | Tree, table, validation, comparison, repair, conversion, field extraction, type and schema generation. Array inference merges all records, infers missing fields and recognizes mixed types. Java, Python and Dart emit nested classes. Heterogeneous fields use a fallback object type in Java and Dart. JSONPath script evaluation is disabled. |
| 100–122 | Converters | Text, dates, timezone, units, SHA-256, IDs, QR, file and regex tools. Decoding JWTs does not authenticate them. Regex execution stops after a second. CSS conversions have configurable font and viewport dimensions. |
| 123–138 | Test Data & Autofill | Generate synthetic rows, save name-based profiles, fill empty fields after initial confirmation or export JSON, CSV and SQL. Custom JSON accepts {{name}}, {{id}}, {{email}}, {{phone}}, {{city}}, {{address}} and {{company}}. |
| 139–160 | Frontend Inspector | Select a node or measure two points. Inspect styles, layout, assets and variables. Experiment with temporary CSS and generated layouts. Responsive testing uses a popup window, without device emulation. |
| 161–175 | Browser Storage | Inspect permitted storage, caches, paged database records, service workers, page framework hints and cookie metadata. Use highlighted Chrome tabs for grouping. Clearing storage affects the selected area of the active site. |
| 176–193 | Website Quality | On-page SEO, accessibility heuristics and a local axe-core audit, contrast, social preview, images, performance, PWA, site files and selected same-origin link checks. Metrics depend on Chrome's buffered observations. HEAD responses can differ from GET. |
| 194–210 | AI Assistant | Select a task, review the outgoing prompt, then confirm on first use. Tasks share the website chat API. Create API uses the generator and creates a real endpoint. Recheck generated code before use. |
| 211–222 | Issues & Debugging | Review reports, edit severity, save local reproduction notes, export Markdown and retry issues with stored retry configurations. Retrying can repeat side effects. |
| 223–243 | Code & Snippets | Notes, snippets, Markdown preview, formatting, JavaScript, CSS and JSON minification, CSV editing, arithmetic, selected references, package manifest inspection and tasks. |
| 244–256 | Privacy and Workspaces | Local-only mode, history retention, excluded domains, private workspaces and permission controls. Private mode disables automatic history. Explicit saves remain. |
| 257–268 | Settings, Sharing, sync & backup and API Tester templates | Optional Chrome sync for theme and favorites. Expiring file or text links cover notes, snippets, JSON, datasets, docs, collections, templates and workspace exports. AI history stays local. Manual backups include favorites, workspace notes, request collections, snippets, tasks, profiles, templates, bookmarks and environments. History, authentication and permissions are excluded. |

## Optional private Blob deployment

Only enable sharing for a trusted personal deployment. Attach a **private** Vercel Blob store to the extension project. Set BLOB_READ_WRITE_TOKEN on the server through the storage integration. Set TOOLBOX_UPLOAD_TOKEN to an independently generated random credential of at least 32 characters on that server. Do not reuse any website key. Neither credential belongs in the bundle. The upload credential is entered manually into Settings, is kept in the current form only, and grants upload and revocation rights for the entire deployment. Never give it to public extension users.

Enter your extension deployment's HTTPS origin. Review the data, select the lifetime and upload. POST /api/share requires the upload credential and accepts at most 1 MiB decoded. GET /api/share?id=… permits anyone with the random link to download before expiry. DELETE with the same query requires the upload credential. Revoke links to delete data. Expiry blocks downloads but does not delete stored bytes. Monitor quotas and remove old blobs. There is no public multi-user sharing account system or real-time collaboration.

## Privacy and verification

Redaction is best effort. Review URLs, paths, request bodies, headers, issue reports, exports and AI input. Files are uploaded unchanged. Notes, profiles and explicitly saved data are unencrypted. Avoid storing real credentials. History is pruned when the panel opens or privacy settings change. Local-only mode blocks integrated network calls. Opening external links and interacting with the current page can still trigger network activity. Site exclusions apply to tab tools.

## Running the checks

Run these commands in the extension directory. The integration suite also needs the website dependencies installed in the repository root. It creates an isolated copy and a temporary MongoDB using mongodb-memory-server. The first run may download its matching MongoDB binary.

```sh
npm ci
npx playwright install --with-deps chromium --no-shell
npm run test:all
```

Set CHECK_COMPILERS=1 to also compile generated Java and Python. This requires javac and python3 on PATH. The tests do not require production secrets.

| Test | What it exercises |
| --- | --- |
| feature.test.mjs | Mixed JSON models, schema validation, TypeScript and Zod syntax, cURL, Postman, Swagger, OpenAPI, HAR, notification deduplication and backoff |
| checks.mjs | Masking, request restrictions, simulated private Blob upload, download and revocation, DevTools fixtures |
| installed.mjs | Unpacked Chrome extension, website fixtures, OTP and registration autofill, snippets, formatting, accessibility, Web Vitals, sync storage, backup restore and local-only mode |
| tab.mjs | Chrome DevTools capture against an HTTP fixture, redaction, opening a request in the tester, autofill, storage edits, temporary CSS, picking elements and broken links |
| offline.mjs and test.mjs | Browser interactions, file downloads and conversions with network blocked, references, responsive layout, keyboard search, workspaces and navigation |
| integration.mjs | Real local Next.js handlers, NextAuth, MongoDB, signed mail webhook, guest and account inboxes, webhook recording, generated endpoints, CORS and API keys, AI routes, issue resolution and retry, HTTP, WebSockets and event streams |

External mail alias provisioning, Groq responses, upstream HTTP responses for the website proxy and Blob storage are fixtures. These tests do not certify external delivery, production cookie policies, live AI quality, operating-system notification display, browser-account replication across devices or deployed Blob quotas. The Dart output is structurally checked, without a Dart compiler. No test publishes the extension or changes website source files.

### Minimize and reopen

In Chrome 141 or later, open the extension from its toolbar icon on a regular website. Click the down arrow to minimize, then use the purple tab on the right edge of that page to reopen. Reloading the page removes the tab. The toolbar icon also reopens the panel. Restricted pages and domains excluded in Privacy cannot host the tab. The preview demonstrates this interaction inside the preview page.

The installed extension keeps the current tool and eligible text fields in Chrome session storage until reopened or the tab closes. Files, password fields and detected secrets are skipped. Detection is best effort. Do not rely on this for saving work.

Keep extension settings in the ignored `.env.local` using `.env.example` as a template. Set the same server variables in Vercel for optional Blob sharing. Rebuild and reload the unpacked extension after changing the website origin.

### Grant access to a page

DevDock shows the current host on Home, AI Assistant and page tools. Choose **Grant site access** and approve Chrome’s prompt. Chrome remembers that host for DevDock across tools and visits in this profile until revoked. A different scheme or subdomain may need its own permission. Remove a grant in Chrome’s extension site settings. The toolbar icon still provides temporary activeTab access. Chrome restricts internal pages and the Web Store. DevDock also respects Privacy exclusions.

Choose **Analyze current page** in AI Assistant or ask “Analyze my current website”. DevDock reads the selected page at send time. Expand **Page report** to inspect what it used. The first analysis on each site asks separately to share diagnostics with CronJobs and Groq. Only the origin, masked title, structural counts, availability of metadata, timing and available failure codes are included, with no form values, cookies or raw page content. Open DevTools for more network diagnostics. Use Live Console for JavaScript errors.

### Remembered confirmations

Choose OK to remember the action in this browser profile across sessions and workspaces. Cancel skips the action without storing approval. AI chat, issue analysis and AI endpoint creation use different approvals. Site-specific tools remember each origin separately. Use Privacy → Reset remembered approvals to start over. Privacy → Remember destructive actions is off by default. Turning it off again removes the saved destructive approvals. Clearing all local data and warnings for potentially exposed API secrets still ask each time. Chrome controls browser permission prompts separately.

### Tool help, chat and Live Console

Open a tool, choose **?**, then choose a button to read its explanation. **Done** or Escape exits help. Expand a section before using help to inspect its nested controls.

In AI Assistant, Enter sends and Shift+Enter adds a line. Up to three recent exchanges fit into the 4,000-character request limit. **New chat** drops active context. **Local conversations** reads saved history. Private workspaces skip automatic history.

Choose **Live Console → Listen for new errors** on a test page, then reproduce the problem. DevDock checks the selected top-level document every half second for console.error, uncaught exceptions, unhandled promise rejections, resource failures and available HTTP error statuses. Keep Chrome DevTools open on the monitored tab for network timeouts and other failed requests, including third-party requests. DevDock imports up to 100 recent failures retained for the current page, then listens for new failures. It shows only the method, host, time and status or error code. Earlier JavaScript console messages and browser-only diagnostics outside the network log are unavailable. It retains up to 100 groups in the panel and groups repeats. Close the tool, navigate, press Stop or wait ten minutes to end capture.

Local hints work without signing in. **Enable Groq suggestions** sends masked error text through the website with your account. The latest ten groups and new groups are eligible. At most ten suggestions queue at a time, with six seconds between starts. Masking is best effort. Never turn on automated sharing for a page containing private data. AI output is unverified and never executed. **Stop Groq suggestions** drops pending work. Requests already submitted may finish.
