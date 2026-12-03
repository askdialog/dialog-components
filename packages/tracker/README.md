# @askdialog/tracker

Dialog's storefront tracker. It depends on nothing from Dialog: its only runtime dependency is `uuidv7`.

## Entries

- `@askdialog/tracker/core` runs where `window` and `document` do not exist, such as the Shopify web pixel's sandbox. It builds storefront events, sends them to the collector and keeps the visitor and session cookies through a `CookieJar` it is given.
- `@askdialog/tracker` is the browser entry: the core, and `documentCookieJar`, the `CookieJar` of `document.cookie`.

## Core

- `createStorefrontEvent` and `attributeStorefrontEvent` build the event's CloudEvents envelope, typed `com.dialog.storefront.<name>` with a uuidv7 `id`.
- `sendStorefrontEvent(url, event)` sends in batches of up to 20 events, or after 1 s without a new one, each body under 60 kB, with `keepalive` when the page hides, and retries 3 times on no answer, 429 or 5xx. It never rejects. Without a page, it sends at once.
- `getOrCreateDialogVisitor(jar, location)` reads or creates `_dialog_visitor_id` (13 months, on the widest domain the browser accepts; undefined when the browser refuses it) and `_dialog_session_id` (30 min idle, 24 h at most). `deleteDialogVisitor(jar, location)` deletes both.
