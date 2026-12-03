# @askdialog/tracker

## 0.1.0

### Minor Changes

- ce48bf5: New package `@askdialog/tracker`, the storefront tracker, with its core. `@askdialog/tracker/core` runs where `window` and `document` do not exist (the Shopify web pixel's sandbox): `createStorefrontEvent` and `attributeStorefrontEvent` build the `com.dialog.storefront.<name>` envelope; `sendStorefrontEvent` sends to a collector URL in batches (20 events or 1 s idle, bodies under 60 kB, `keepalive` within the browser's shared 64 kB budget, at once when the page hides, 3 retries on no answer, 429 or 5xx) and never rejects; `getOrCreateDialogVisitor` reads or creates the `_dialog_visitor_id` and `_dialog_session_id` cookies through a given `CookieJar`. The root entry adds `documentCookieJar`. Its only runtime dependency is `uuidv7`.
