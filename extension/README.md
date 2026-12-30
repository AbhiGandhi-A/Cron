# Developer Toolbox 0.2

This directory is independent from the website. It builds a Manifest V3 Chrome side panel, a static web preview, and a downloadable ZIP. Only the optional sharing feature needs an extension-specific server route. There are no screenshot or scheduler tools.

## Install and deploy

Use Node 22.12+ in this directory.

```sh
npm ci
npm run build
```

1. Open chrome://extensions, turn on Developer mode and choose Load unpacked. Select the generated dist folder. After rebuilding, use Reload on the extension card.
2. Pin the toolbar icon. Click it on an ordinary HTTP(S) page to open the panel and grant temporary tab access. Some Chrome pages cannot be inspected.
3. Open Account, sign in or register on the website and then refresh the session. Chrome cookie and site-access settings can prevent the session from being shared. Use the website links if that happens.
4. For Vercel, create a separate project with **extension** as its root and the Other preset. The included vercel.json selects npm run build and public/. Use Settings in the web preview to download toolbox.zip, extract it and load the extracted directory. A hosted preview cannot act as Chrome's side panel.

Set NEXT_PUBLIC_APP_URL to the existing website origin. The build also accepts NEXTAUTH_URL and can read the two origin settings from .env or .env.local in this directory or its parent. Without configuration it uses the website's production origin. Local HTTP builds accept localhost and 127.0.0.1. The browser receives only the origin. Do not copy a website secrets file into this directory. Sign-in, registration, guest and account mail, server requests, test URLs, generated APIs, issues and Groq calls go through existing website routes.

## Where the roadmap lives

| Items | Open | Scope and boundaries |
| --- | --- | --- |
| 1–12 | Home, workspaces, settings | Ctrl/Cmd K, arrows and Enter for search. Star a tool to pin it. Context-menu actions accept selected JSON or text. Workspace history and preferences are separate from website accounts. |
| 13–24 | Temporary Email | Choose guest or account. Open a message to find its code and links. Autofill requires confirmation. Inbox and webhook alerts poll every 20 seconds while the tool is visible. Guest mailbox cookies and delivery depend on website configuration. Opening an account mailbox may rotate its token. |
| 25–46 | API Tester | Choose Direct browser for localhost. Grant the individual host when prompted. Server mode sends data to the website. Use {{baseUrl}} for variables and {{last.data.id}} for the previous JSON response. cURL supports common HTTP flags, Postman supports raw requests and headers, OpenAPI accepts JSON. Streaming connections last until disconnection or tool exit. |
| 47–62 | Network Inspector | Resource timing works without DevTools. Open DevTools on your application before starting same-origin capture. Up to 80 entries are held in Chrome session storage. Capture stops on navigation, panel exit or after ten minutes. Optional JSON samples are limited to 6,000 characters. HAR exports are metadata only. Console capture temporarily wraps console.error and observes error events on the selected page. |
| 63–77 | Webhooks & Mock APIs | Watch a webhook, inspect its requests, then set a destination in the tester. The JSON editor controls methods, sources, CORS and rate limits. Collections and proxy destinations must be allowed by the existing backend. Keep one-time secrets private. |
| 78–99 | JSON Studio | Tree, table, validation, comparison, repair, conversion, field extraction, type and schema generation. Arrays use the first item for inference. Java, Python and Dart generate top-level example models. JSONPath script evaluation is disabled. |
| 100–122 | Converters | Text, dates, timezone, units, SHA-256, IDs, QR, file and regex tools. Decoding JWTs does not authenticate them. Regex execution stops after a second. CSS units use the panel's viewport. |
| 123–138 | Test Data & Autofill | Generate synthetic rows, save name-based profiles, fill empty fields after confirmation or export JSON, CSV and SQL. Custom JSON accepts {{name}}, {{id}}, {{email}}, {{phone}}, {{city}}, {{address}} and {{company}}. |
| 139–160 | Frontend Inspector | Select a node or measure two points. Inspect styles, layout, assets and variables. Experiment with temporary CSS and generated layouts. Responsive testing uses a popup window, without device emulation. |
| 161–175 | Browser Storage | Inspect permitted storage, caches, database samples, service workers, page framework hints and cookie metadata. Use highlighted Chrome tabs for grouping. Clearing storage affects the selected area of the active site. |
| 176–193 | Website Quality | On-page SEO and accessibility heuristics, contrast, social preview, images, performance, PWA, site files and selected same-origin link checks. Metrics depend on Chrome's buffered observations. HEAD responses can differ from GET. |
| 194–210 | AI Assistant | Select a task, review the outgoing prompt, then confirm. Tasks share the website chat API. Create API uses the generator and creates a real endpoint. Recheck generated code before use. |
| 211–222 | Issues & Debugging | Review reports, edit severity, save local reproduction notes, export Markdown and retry issues with stored retry configurations. Retrying can repeat side effects. |
| 223–243 | Code & Snippets | Notes, snippets, Markdown preview, formatting, JSON minification, CSV editing, arithmetic, selected references, package manifest inspection and tasks. |
| 244–256 | Privacy and Workspaces | Local-only mode, history retention, excluded domains, private workspaces and permission controls. Private mode disables automatic history. Explicit saves remain. |
| 257–268 | Settings, Sharing, sync & backup and API Tester templates | Optional Chrome sync for theme and favorites. Expiring file or text links cover notes, snippets, JSON, datasets, docs, collections, templates and workspace exports. AI history stays local. Backups are manual snapshots. |

## Optional private Blob deployment

Only enable sharing for a trusted personal deployment. Attach a **private** Vercel Blob store to the extension project. Set BLOB_READ_WRITE_TOKEN on the server through the storage integration. Set TOOLBOX_UPLOAD_TOKEN to an independently generated random credential of at least 32 characters on that server. Do not reuse any website key. Neither credential belongs in the bundle. The upload credential is entered manually into Settings, is kept in the current form only, and grants upload and revocation rights for the entire deployment. Never give it to public extension users.

Enter your extension deployment's HTTPS origin. Review the data, select the lifetime and upload. POST /api/share requires the upload credential and accepts at most 1 MiB decoded. GET /api/share?id=… permits anyone with the random link to download before expiry. DELETE with the same query requires the upload credential. Revoke links to delete data. Expiry blocks downloads but does not delete stored bytes. Monitor quotas and remove old blobs. There is no public multi-user sharing account system or real-time collaboration.

## Privacy and verification

Redaction is best effort. Review URLs, paths, request bodies, headers, issue reports, exports and AI input. Files are uploaded unchanged. Notes, profiles and explicitly saved data are unencrypted. Avoid storing real credentials. History is pruned when the panel opens or privacy settings change. Local-only mode blocks integrated network calls. Opening external links and interacting with the current page can still trigger network activity. Site exclusions apply to tab tools.

After building, install test Chromium with `npx playwright install --with-deps chromium --no-shell`, then run `npm test`. Tests use an isolated Chromium profile, mock website responses, a sample page, DevTools fixtures and a simulated private Blob store. They do not use a live account, deliver email, spend Groq quota or deploy anything. Recheck these integrations separately before distributing the extension.
