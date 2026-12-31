# DevDock privacy policy

Draft for publisher review. Before publishing, confirm the operator, contact channel, service providers, retention periods and data-use commitments below against the production deployment. Replace this paragraph with the operator name and effective date.

DevDock is a Chrome side panel for testing and debugging web applications. This policy covers the extension and its connections to CronJobs and other services.

## Browser and workspace data

When you use a page tool, DevDock can process the selected tab's URL, title, selected text, page content, links, styles, form fields, performance measurements, errors and browser storage. Inspection and autofill run on the page you select. Cookie inspection requests separate permission for that site. Chrome returns matching cookies, and DevDock displays metadata such as names, domains, paths, expiration and security flags. The metadata view omits cookie values.

When you start network capture, DevDock can process request URLs, methods, timing, status and optionally response samples. You can export results or reuse a request in the tester. DevDock does not need permission to read Chrome's full browsing history. Page data, request samples, logs, exported files and text you enter can contain sensitive information. Use synthetic data and review what you send or share.

DevDock stores preferences, favorites, workspaces, saved requests, snippets and other saved items in your browser. Optional Chrome Sync copies theme and favorites through your Chrome account. When history is enabled, the default cleanup period for local request and AI history is seven days. You can adjust it from one to 365 days in Privacy. Explicit saves persist separately. Session storage is used for selected text, capture data and alert state. Clearing local data does not delete server records, synced settings, exported files or copies held by others.

## Connected features

- Account creation and sign-in send the details you enter, including email, password and registration name, to https://cronjobs.site over HTTPS. The service hashes account passwords and uses session cookies. The service can process IP addresses for security and rate limiting.
- Temporary mail processes mailbox identifiers, access tokens, addresses, messages, verification codes and links. Mail infrastructure processes incoming messages. Optional background alerts check a selected inbox or webhook about once a minute for up to 24 hours, including when the panel is closed. Chrome session storage holds alert credentials and item identifiers. Notifications announce new items without including message bodies.
- Direct API requests send the URL, parameters, headers, credentials and body you specify to the selected destination. Server mode sends request data through CronJobs to that destination. Website checks may contact the resources being checked. Use HTTPS and test credentials. Remote servers may log requests.
- Webhook, generated API and issue features send configuration, request data and debugging details to CronJobs. Public endpoints expose their configured responses to anyone with the URL. Use the management controls to pause or delete endpoints.
- AI features send submitted prompts, code or diagnostic context through CronJobs to Groq for processing. Do not include secrets or personal information in prompts.
- Optional sharing sends selected text or files to the HTTPS deployment you configure. The supplied sharing service uses Vercel Blob. Anyone with the link can download the shared content. Files are not automatically redacted. Revoking a link does not remove copies already downloaded.

## Controls, retention and contact

Use Privacy to limit integrated cloud calls, manage local history, stop alerts and clear local data. Chrome lets you revoke optional permissions. Use account and tool controls to manage remote items. Service-side records, logs and backups have separate retention periods governed by the applicable service. Contact the operator for account data access, correction or deletion requests.

DevDock uses data to provide and secure its user-facing developer tools. It does not sell user data, use it for advertising or lending decisions, or transfer it for unrelated purposes. Transfers are limited to supporting these features, security, legal obligations and other uses permitted under the Chrome Web Store User Data Policy, including its Limited Use requirements.

Contact: https://cronjobs.site/contact. Do not post private data, credentials or mailbox contents in public issues.
