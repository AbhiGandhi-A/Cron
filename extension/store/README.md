# DevDock | Chrome Web Store listing

Upload the extension package from `extension/public/devdock.zip` after running `npm ci` and `npm run build` in `extension`. The store artwork is uploaded separately.

| Field | Value |
| --- | --- |
| Title from package | DevDock |
| Version | 0.3.28 |
| Summary from package | Test APIs, format JSON, inspect network requests and check temporary email in a Chrome side panel. |
| Description | Copy [description.txt](description.txt) |
| Category | Developer Tools |
| Language | English |
| Store icon | [128 x 128 PNG](icon-128.png) |
| Global promo video | Leave blank unless you have a public or unlisted YouTube demo |
| Screenshots in order | [Home](01-home.png), [API Tester](02-api.png), [JSON Studio](03-json.png), [Test Data](04-data.png), [Converters](05-convert.png) |
| Small promo tile | [440 x 280 PNG](promo-small.png) |
| Marquee promo tile | [1400 x 560 PNG](promo-marquee.png) |
| Official URL | Select the verified DevDock site if available. Otherwise leave blank. |
| Homepage URL | https://devdock-extension.vercel.app/ |
| Support URL | https://github.com/AbhiGandhi-A/Cron/issues |
| Mature content | No |
| Item support | On |
| Visibility | Public if releasing to everyone |

The homepage is the backend project's site. Use the dedicated DevDock landing page instead once its deployment URL is available. Support and visibility are recommended settings. Configure them in the publisher dashboard.

## Regenerating assets

From the extension folder, run `node store/capture.mjs icons`, `npm run build`, then `node store/capture.mjs` with Playwright Chromium installed. The capture script opens the unpacked extension in a temporary browser profile and uses sample inputs. No live account is needed.


### Site recognition and page analysis

**tabs justification** — DevDock reads the active tab URL to display the current host in its side panel and request access only to that host. This works across tab changes, including before a host has been authorized. DevDock does not query browsing history. The tabs permission alone cannot inject scripts.

**Optional host permissions** — Grant site access opens Chrome’s permission dialog for the displayed site. Approval allows page tools to work across visits. Users can revoke permission through Chrome. The activeTab permission also supports temporary toolbar and context menu actions.

Review the website content and browsing activity disclosures. AI page analysis sends the current site origin, masked title, structure, performance measurements and available error codes after site-specific approval. Publish the updated privacy page before submission.
