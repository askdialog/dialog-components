# @askdialog/tracker

## 0.7.0

### Minor Changes

- 22474d4: Expose reserveStorefront and watchTrackerCommands from @askdialog/dialog-sdk/storefront so browser adapters can share page ownership, tracking and consent with the SDK without loading UI or requesting a separate tracker script.

## 0.6.2

### Patch Changes

- 197a17c: Report pending queue saturation once after consent is granted, including the number of dropped actions.

## 0.6.1

### Patch Changes

- 9519ff6: Share consent decisions and pending limits with Dialog interaction readers that attach after the tracker starts.

## 0.6.0

### Minor Changes

- 1471490: Reserve the native consent queue saturation diagnostic and expose its catalogue type. Reporting stays disabled until the collector and analytics readers are ready.
- 47d6972: Add `reservePage` from `@askdialog/tracker/registry` for lightweight loaders. Compatible bundles share explicit settings and refuse another API key before starting the tracker.
- 844a65a: Use `createDialog` to initialize tracking without mounting the assistant. Compatible clients share the page's tracking settings. A refused API key cannot send events or change consent through its client.
- b41a63f: Keep the first 50 pending SDK tracking callbacks and replay them in order after consent and widget readiness. A compatible tracker discards pending callbacks on refusal or withdrawal. The tracker registry exports the shared pending event limit and a synchronous availability check.
- 8a66584: Add an optional SDK bridge for native Dialog interactions before the widget loads. Compatible receivers share pending analytics callbacks in occurrence order. Existing integrations keep their current delivery path.
- b103d5d: Share consent transitions across compatible clients and same-origin tabs. Check Shopify Customer Privacy before accepting grants on Shopify storefronts. Consent adapters can subscribe to accepted decisions and pass the observation time of delayed signals.
- 272f6b6: Choose a producer for each commerce action with commerceOverrides at initialization. SDK and script calls respect the same choices, including split checkouts where a different integration reports purchases.

### Patch Changes

- 53747b8: Keep Shopify commerce events with the pixel when another SDK client starts on the same page. Stores without the pixel can still select SDK or GTM tracking on the first Shopify call.
- 57f451c: Discard queued storefront events and cancel retries when a shopper withdraws consent. A failure from an earlier request can no longer restart delivery.

## 0.5.0

### Minor Changes

- 86c5fe3: Add `waitForVisitorId({ timeoutMs, signal })` for callers that can briefly wait for tracker initialization and consent.
- 589d3cc: Expose `onVisitorChange` on the tracker. Lexical search clears previous products, pages and facet counts on withdrawal or an observed visitor change, then resumes the same query anonymously.

## 0.4.0

### Minor Changes

- cb1d8a8: Use `window.dialogDataLayer` for tracker script commands and SDK event objects. Pass `init`, `consent` and `event` commands as arrays or argument lists. Use `event` for script events and `track()` for npm and SDK calls.

## 0.3.0

### Minor Changes

- dce31a7: Allow storefront producers to set the source of their automatic page views.

## 0.2.0

### Minor Changes

- c31e05d: Record storefront page views automatically at startup and when history navigation changes the URL. Page views follow the existing consent rules. Set `pageViews: false` in `init` when another storefront producer already sends them.
- 173de1f: `init({ apiKey })`, `consent(granted)` and `track(name, params)` send storefront events from the browser (DAT-2653). `track` accepts the nine GA4 commerce events and any `dialog_*` name, and warns on any other, `page_view` included. Nothing is sent and nothing is stored before `consent(true)`: up to 50 events wait, each with its page, and leave in order on the grant; `consent(false)` drops them and, after a grant on the same page, deletes the visitor and session cookies and the tab's id. An event is sent only once the visitor cookie is stored. No call throws. Breaking, from 0.1.0: the root entry exports `init`, `consent` and `track` (and their types) in place of the core and `documentCookieJar`. `@askdialog/tracker/core` keeps what the Shopify pixel uses (`createStorefrontEvent`, `attributeStorefrontEvent`, `sendStorefrontEvent`, `getOrCreateDialogVisitor` and their types) and adds `WINDOW_ID_STORAGE_KEY`; it no longer exports `deleteDialogVisitor`, `getOrCreateDialogVisitorId`, `getOrCreateDialogSessionId`, the cookie name constants, `STOREFRONT_EVENT_TYPE_PREFIX` and `storefrontEventType`. `source` is typed `StorefrontSource`: `gtm`, `sdk`, `widget` or `pixel`.
- 8b35e89: Load the storefront tracker through a script tag and queue commands while it loads. The script and npm API share one tracker, consent state and set of identifiers per page.
- 3d495e9: Expose `identifiers()` to read the current page view ID and, with consent, the visitor, session and window IDs used on storefront events.

### Patch Changes

- ba46844: The browser tracker sends the API key from `init` in the `x-dialog-api-key` header of each collector request. Events and page views can be sent after consent without a configuration request. The collector can use the key to resolve the organization. The core sender also accepts events without a key, including Shopify web pixel events that supply their own `organization_slug`.

## 0.1.0

### Minor Changes

- ce48bf5: New package `@askdialog/tracker`, the storefront tracker, with its core. `@askdialog/tracker/core` runs where `window` and `document` do not exist (the Shopify web pixel's sandbox): `createStorefrontEvent` and `attributeStorefrontEvent` build the `com.dialog.storefront.<name>` envelope; `sendStorefrontEvent` sends to a collector URL in batches (20 events or 1 s idle, bodies under 60 kB, `keepalive` within the browser's shared 64 kB budget, at once when the page hides, 3 retries on no answer, 429 or 5xx) and never rejects; `getOrCreateDialogVisitor` reads or creates the `_dialog_visitor_id` and `_dialog_session_id` cookies through a given `CookieJar`. The root entry adds `documentCookieJar`. Its only runtime dependency is `uuidv7`.
