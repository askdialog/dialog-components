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

Define `dialogTrack()` in your page before loading the script.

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

- `track(name, params)` and the script's `event` command accept GA4 commerce events and names starting with `dialog_`.
- Tracking sends events and writes identifiers only after consent is granted. Events wait while consent is pending. Denial clears the queue.
- Page views are automatic at startup and when history navigation changes the URL. Set `pageViews: false` in the `init` options if another integration sends them.
- npm, the script and the SDK share one tracker per page. The first valid initialization sets the options.

See the [tracking overview](https://docs.askdialog.com/tracking/) for integration guidance.

## Other exports

- `identifiers()` returns the current `page_view_id` and, after initialization and consent, the available visitor, session and tab IDs.
- `@askdialog/tracker/core` provides event, sender and cookie helpers for runtimes without `window` or `document`, such as the Shopify web pixel.
