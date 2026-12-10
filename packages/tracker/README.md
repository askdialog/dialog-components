# @askdialog/tracker

Dialog's storefront tracker. It depends on nothing from Dialog: its only runtime dependency is `uuidv7`.

## Install with npm

```sh
npm install @askdialog/tracker
```

```ts
import { consent, init, track } from "@askdialog/tracker";

init({ apiKey: "<your Dialog API key>" });

// From your consent banner, each time the shopper's choice is known or changes.
consent(true);

track("add_to_cart", {
  currency: "EUR",
  value: 29.9,
  items: [{ item_id: "SKU-1", item_name: "T-shirt", price: 29.9, quantity: 1 }],
});
```

- `init({ apiKey })` starts the tracker. Every collector request carries the key in the `x-dialog-api-key` header for the collector to resolve the organization.
- `consent(granted)` passes the shopper's consent. Nothing is sent and no cookie or storage is written before `consent(true)`: until then up to 50 events wait, each with the page it happened on, and leave in order on the grant. `consent(false)` drops them; after a grant on the same page, it also deletes the `_dialog_visitor_id` and `_dialog_session_id` cookies and the tab's id. The last call wins.
- `track(name, params)` sends a GA4 commerce event (`view_item_list`, `view_item`, `add_to_cart`, `remove_from_cart`, `view_cart`, `begin_checkout`, `add_shipping_info`, `add_payment_info`, `purchase`) or a Dialog event, any name starting with `dialog_`, with its GA4 parameters. Any other name, `page_view` included, sends nothing and logs a console warning.
- `await identifiers()` returns the event's `page_view_id` for the current page display. It changes when the URL changes. Before `init`, before consent or after `consent(false)`, this is the only ID returned and the call writes nothing to cookies or storage. After `init` and `consent(true)`, it also returns the available `dialog_visitor_id`, `dialog_session_id` and `window_id` used on storefront events. It creates missing identity cookies and extends the session as an event does. If the browser refuses the visitor cookie, only `page_view_id` is returned. If it blocks `sessionStorage`, `window_id` is omitted. The call never rejects.

The tracker records a page view at startup and when a history navigation changes the URL. On navigation, `page_referrer` is the previous URL. Page views follow the same consent rules as other storefront events. Use `init({ apiKey, pageViews: false })` if another storefront producer, such as the Shopify web pixel, already sends them.

Page views capture the title at the time of the URL change. If a router sets the title later, the event can carry the previous page's title.

No call throws: an unknown event name, a `consent` value other than a boolean or an `init` without `apiKey` logs a warning; `params` that are not an object are sent as `{}`; and a browser that refuses Dialog's cookies only stops the events from being sent.

Events and page views follow the same tracking rules on every hostname. They can be sent after initialization and consent without loading the organization's configuration.

## Entries

- `@askdialog/tracker` is the browser entry: `init`, `consent`, `track` and `identifiers`.
- `@askdialog/tracker/core` runs where `window` and `document` do not exist, such as the Shopify web pixel's sandbox. It builds storefront events, sends them to the collector and keeps the visitor and session cookies through a `CookieJar` it is given.

## Install with a script tag

```html
<script>
  window.dialogLayer = window.dialogLayer || [];
  function dialog() {
    window.dialogLayer.push(arguments);
  }

  dialog("init", { apiKey: "<your Dialog API key>" });
  // Call with the shopper's choice from your consent banner.
  dialog("consent", true);
  dialog("track", "add_to_cart", { currency: "EUR", value: 29.9 });
</script>
<script async src="https://cdn.askdialog.com/assets/tracker.js"></script>
```

To self-host the script, serve `dist/tracker.js` from the npm package and use its URL in the script tag.

The queue accepts argument lists as above or arrays of the same arguments. It replays commands in order when the script loads and processes later pushes as they arrive. `init` takes the same options as the npm API, `consent` takes a boolean, and `track` accepts the [event names listed under npm installation](#install-with-npm). `event` is an alias for the `track` command.

GTM names itself as the producer with `dialog("track", name, params, "gtm")`. Valid producers are `gtm`, `sdk` (the default), `widget` and `pixel`. Objects with an `event` key stay in the queue for the widget.

The npm API and the script share one tracker and the latest consent choice per page. The first valid `init` configures it. If GTM already sends a commerce event on the page, use GTM as the sole producer of that event.

## Core

- `createStorefrontEvent` and `attributeStorefrontEvent` build the event's CloudEvents envelope, typed `com.dialog.storefront.<name>` with a uuidv7 `id`, its `source` naming the producer: `gtm`, `sdk`, `widget` or `pixel`.
- `sendStorefrontEvent(url, event, apiKey?)` sends in batches of up to 20 events, or after 1 s without a new one, each body under 60 kB, with `keepalive` within the browser's shared 64 kB budget, and retries 3 times on no answer, 429 or 5xx. It groups batches by URL and API key and sends `x-dialog-api-key` when given a key. The Shopify web pixel can omit the key and supply its own `organization_slug`. Without a page, or once the page is hidden, the sender sends at once. It never rejects.
- `getOrCreateDialogVisitor(jar, location)` reads or creates `_dialog_visitor_id` (13 months, on the widest domain the browser accepts; undefined when the browser refuses it) and `_dialog_session_id` (30 min idle, 24 h at most).
- `WINDOW_ID_STORAGE_KEY` is the sessionStorage key of the tab's id, which the browser tracker creates once consent is granted.
