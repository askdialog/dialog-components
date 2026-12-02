---
"@askdialog/tracker": minor
---

`init({ apiKey })`, `consent(granted)` and `track(name, params)` send storefront events from the browser (DAT-2653). `track` accepts the nine GA4 commerce events and any `dialog_*` name, and warns on any other, `page_view` included. Nothing is sent and nothing is stored before `consent(true)`: up to 50 events wait, each with its page, and leave in order on the grant; `consent(false)` drops them and, after a grant on the same page, deletes the visitor and session cookies and the tab's id. An event is sent only once the visitor cookie is stored. No call throws. The root entry now exports `init`, `consent` and `track` in place of the core and `documentCookieJar`; `@askdialog/tracker/core` keeps what the Shopify pixel uses and adds `WINDOW_ID_STORAGE_KEY`. `source` is typed `StorefrontSource`: `gtm`, `sdk`, `widget` or `pixel`.
