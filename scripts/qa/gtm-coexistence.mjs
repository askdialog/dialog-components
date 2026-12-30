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

const cart = { items: [{ item_id: "SKU", quantity: 1 }] };
const orderData = { ...cart, transaction_id: "order-1" };

function both(shop, client, event, data) {
  shop.commerce(event, data);
  client.track(event, data);
}

function sources(events) {
  return events.map((e) => e.source + "/" + e.type.split(".").at(-1));
}

for (const mode of modes) {
  for (const order of orders) {
    for (const commerce of ["sdk", "gtm"]) {
      const purchase = commerce === "gtm" ? "sdk" : "gtm";
      test(`${mode}, ${order}, ${commerce} cart and ${purchase} purchase`, async (t) => {
        const shop = storefront(t, mode);
        const client = start(shop, order, {
          pageViews: "gtm",
          commerce,
          commerceOverrides: { purchase },
        });
        client.track("dialog_product_add", {
          feature: "search",
          component: "search_page",
          list_type: "search_results",
          query_id: "Q1",
          items: [{ item_id: "SKU", index: 1 }],
        });
        both(shop, client, "add_to_cart", cart);
        both(shop, client, "add_to_cart", cart);
        both(shop, client, "purchase", orderData);
        await shop.flush();
        assert.deepEqual(sources(shop.events), [
          "gtm/page_view",
          "sdk/dialog_product_add",
          commerce + "/add_to_cart",
          commerce + "/add_to_cart",
          purchase + "/purchase",
        ]);
        assertIdentity(shop.events);
        assert.equal(shop.events[1].data.properties.query_id, "Q1");
        assert.equal(
          shop.events.at(-1).data.properties.transaction_id,
          "order-1",
        );
      });
    }
  }
}

test("competing sends cannot fill the pending consent queue", async (t) => {
  const shop = storefront(t, "tracking-only");
  const client = shop.sdk({
    commerce: "sdk",
    commerceOverrides: { purchase: "gtm" },
  });
  shop.loadTracker();
  for (let i = 0; i < 50; i++) {
    shop.commerce("add_to_cart", cart);
    client.track("purchase", orderData);
  }
  client.track("add_to_cart", cart);
  shop.commerce("purchase", orderData);
  await shop.flush();
  assert.deepEqual(shop.events, []);
  shop.gtm(true);
  await shop.flush();
  assert.deepEqual(sources(shop.events), [
    "gtm/page_view",
    "sdk/add_to_cart",
    "gtm/purchase",
  ]);
});
