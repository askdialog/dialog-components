# @askdialog/tracker

## npm

```sh
npm install @askdialog/tracker
```

```ts
import { consent, init, track } from "@askdialog/tracker";

init({ apiKey: "YOUR_API_KEY" });

// From your consent banner, when the shopper's choice is known or changes.
consent(true);

// Call when the shopper adds an item to the cart.
track("add_to_cart", {
  currency: "EUR",
  value: 29.9,
  items: [{ item_id: "SKU-1", price: 29.9, quantity: 1 }],
});
```

## Script tag

This snippet requires tracker 0.4.0 on the CDN. Define `dialogTrack()` in your page before loading the script.

```html
<script>
  window.dialogDataLayer = window.dialogDataLayer || [];
  function dialogTrack() {
    window.dialogDataLayer.push(arguments);
  }

  dialogTrack("init", { apiKey: "YOUR_API_KEY" });

  // From your consent banner, when the shopper's choice is known or changes.
  dialogTrack("consent", true);

  // Call when the shopper adds an item to the cart.
  dialogTrack("event", "add_to_cart", {
    currency: "EUR",
    value: 29.9,
    items: [{ item_id: "SKU-1", price: 29.9, quantity: 1 }],
  });
</script>
<script async src="https://cdn.askdialog.com/assets/tracker.js"></script>
```

The script replays queued commands in order and handles new pushes as they arrive.

## Events, consent and page views

- `track(name, params)` and the script's `event` command accept names starting with `dialog_` and nine GA4 commerce events (`view_item_list`, `view_item`, `add_to_cart`, `remove_from_cart`, `view_cart`, `begin_checkout`, `add_shipping_info`, `add_payment_info`, `purchase`).
- Page views are automatic at startup and when history navigation changes the URL. A manual `page_view` logs a warning and sends nothing. Set `pageViews: false` in the `init` options if another integration sends page views.
- npm, the script and the SDK share one tracker and consent state per page. The first valid initialization sets the destination. The first explicit `pageViews` value wins across compatible bundles. If initially omitted, a later `false` suppresses pending and future automatic page views up to the point they enter the sender. Batches and retries already in the sender are unchanged. While consent is pending, the first 50 eligible events (including automatic page views) wait in page memory only. The tracker writes no identifiers. A grant replays those events in occurrence order with their original page, time and properties. Refusal discards pending and subsequent actions until a fresh grant. Withdrawing consent after a grant on the same page also deletes the `_dialog_visitor_id` and `_dialog_session_id` cookies and the tab ID.
- Declare the producer of each commerce action before the first event on each host. For example, `init({ apiKey, commerceSource: "sdk", commerceOverrides: { purchase: "gtm" } })` keeps cart events with the SDK and accepts purchases only from GTM. The script's `init` command accepts the same options. The SDK equivalent is `createDialog({ apiKey, tracking: { commerce: "sdk", commerceOverrides: { purchase: "gtm" } } })`.
- A script call defaults to the SDK source. Dialog’s GTM template passes the fourth argument automatically. Custom GTM commands must do the same, e.g. `dialogTrack("event", "purchase", params, "gtm")`.
- The first explicit commerce owner locks the family, including its exceptions. Page views are independent. Without a declaration or Shopify default, existing calls still pass through. Sending the same action from multiple integrations can count it twice.
- With `platform: "shopify"`, the pixel owns page views and commerce by default. Without the pixel, explicitly enable `pageViews: true` and set `commerceSource` to `"sdk"` or `"gtm"` on the first tracker call. The page cannot disable an isolated pixel.

See the [tracking overview](https://docs.askdialog.com/tracking/) for integration guidance.

## Consent adapters

Keep using `consent(true)` or `consent(false)` for a live shopper decision. The tracker treats an untimed call as a new decision. An adapter that finishes asynchronously should pass the original observation time so a delayed grant cannot override a more recent refusal.

```ts
const observedAt = Date.now();
const granted = await readConsent();
consent(granted, { source: "cmp", observedAt });
```

- The SDK and script accept the same options. For example, `dialogTrack("consent", true, { source: "gtm", observedAt })`.
- On a storefront exposing `window.Shopify`, a grant requires `Shopify.customerPrivacy.analyticsProcessingAllowed()` to return true. Relay the decision again once the API is ready. A headless `platform: "shopify"` client without the global can relay the actual Shopify decision via `consent(granted)` or `{ source: "shopify" }`.
- `declared` and `persisted` are initial defaults only. They cannot restore a revoked grant. Live decisions propagate to open same-origin tabs with the same API key when BroadcastChannel is available. The channel carries no visitor or event data. Platform adapters remain responsible for initial and restored decisions.
- `onConsentChange(listener)` reports the known decision once initialized, then each change, and returns an unsubscribe function. It returns `undefined` when an older tracker owns the page without this capability. In that case keep using the existing adapter. Older trackers can ignore the second argument to `consent`.

## Other exports

- `identifiers()` returns the current `page_view_id` and, after initialization and consent, the available visitor, session and tab IDs.
- `onVisitorChange(listener)` returns an unsubscribe function. It notifies the listener immediately when consent is withdrawn or the tracker becomes unavailable. It also notifies the listener when a later `identifiers()` read finds a previously observed visitor ID has changed or disappeared. It never reads storage itself. Older page trackers may lack one or both notifications, so always check current identifiers before sending a request.
- `waitForVisitorId({ timeoutMs, signal? })` waits for initialization and consent. The positive timeout in milliseconds includes the identifier read. It resolves to the Dialog visitor ID or `undefined` on denial, withdrawal, unavailable storage, timeout or cancellation. If an older tracker owns the page, it makes one bounded `identifiers()` call using that tracker’s current consent. A fresh request can try again after consent changes.
- `reservePage(options)` from `@askdialog/tracker/registry` returns the shared explicit settings, or `undefined` when the caller must stop (including an unknown owner). An older tracker can still accept its own `init` calls, but cannot confirm the key it actually kept.
- `@askdialog/tracker/core` provides event, sender and cookie helpers for runtimes without `window` or `document`, such as the Shopify web pixel.
