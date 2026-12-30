import assert from "node:assert/strict";
import { URL } from "node:url";
import { test } from "node:test";
import { assertIdentity, storefront } from "./gtm-page.mjs";

const modes = ["full", "tracking-only"];
const orders = ["SDK first", "GTM first", "GTM queued while SDK starts"];

function start(shop, order, tracking) {
  if (order !== "SDK first") shop.gtm(true);
  if (order === "GTM first") shop.loadTracker();
  const owner = shop.w.__dialogTracker;
  const client = shop.sdk(tracking);
  const tracker = shop.w.__dialogTracker;
  if (order === "GTM first") assert.equal(tracker, owner);
  if (order === "SDK first") shop.gtm(true);
  shop.loadTracker();
  assert.ok(tracker);
  assert.equal(shop.w.__dialogTracker, tracker);
  return client;
}

for (const mode of modes) {
  for (const order of orders) {
    test(`${mode}, ${order} shares page views on navigation`, async (t) => {
      const shop = storefront(t, mode);
      const client = start(shop, order, { pageViews: "sdk" });
      const { history } = shop.w;
      history.pushState({}, "", "/product");
      history.replaceState({}, "", "/product");
      history.replaceState({}, "", "/cart");
      client.track("view_cart", {});
      await shop.flush();
      const { events } = shop;
      const source = order === "GTM first" ? "gtm" : "sdk";
      assert.deepEqual(
        events.map((e) => [
          e.type.split(".").at(-1),
          e.source,
          new URL(e.data.context.page_location).pathname,
        ]),
        [
          ["page_view", source, "/"],
          ["page_view", source, "/product"],
          ["page_view", source, "/cart"],
          ["view_cart", "sdk", "/cart"],
        ],
      );
      const pages = events.map((e) => e.data.context.page_view_id);
      assert.ok(pages.every(Boolean));
      assert.equal(new Set(pages.slice(0, 3)).size, 3);
      assert.equal(pages[2], pages[3]);
      assertIdentity(events);
    });
  }
}
