import assert from "node:assert/strict";
import { test } from "node:test";
import { storefront } from "./gtm-page.mjs";

const cart = { items: [{ item_id: "SKU" }] };
const click = "dialog_product_question_clicked";
function question(client, id) {
  client.track(click, {
    product_question_id: id,
    position: 1,
    locale: "fr",
    product_id: "SKU",
    entry_point: "instant",
    surface: "product_block",
    recommendation_id: null,
  });
}
function questions(shop) {
  return shop.events
    .filter((e) => e.type.endsWith(".dialog_product_question_click"))
    .map((e) => e.data.properties.product_question_id);
}

test("a delayed tracker and a late PostHog receiver respect refusal and withdrawal", async (t) => {
  const shop = storefront(t, "full");
  const client = shop.sdk({ commerce: "gtm" });
  question(client, "pending");
  shop.gtm(false);
  question(client, "denied");
  await shop.flush();
  assert.deepEqual(shop.events, []);
  shop.loadTracker();
  shop.consent(true);
  question(client, "allowed");
  await shop.flush();
  assert.deepEqual(questions(shop), ["allowed"]);
  assert.deepEqual(shop.legacy, []);
  shop.attachPostHog();
  assert.deepEqual(shop.legacy, [[click, "allowed"]]);
  shop.consent(false);
  question(client, "withdrawn");
  shop.commerce("add_to_cart", cart);
  shop.consent(true);
  shop.attachPostHog();
  question(client, "fresh");
  await shop.flush();
  assert.deepEqual(questions(shop), ["allowed", "fresh"]);
  assert.equal(shop.events.length, 2);
  assert.deepEqual(shop.legacy, [
    [click, "allowed"],
    [click, "fresh"],
  ]);
});

test("a blocked tracker cannot be replaced by a competing commerce source", async (t) => {
  const shop = storefront(t, "tracking-only");
  const client = shop.sdk({ commerce: "gtm" });
  client.consent(true);
  shop.gtm(true);
  shop.commerce("add_to_cart", cart);
  client.track("add_to_cart", cart);
  await shop.flush();
  assert.deepEqual(shop.sources(), ["sdk/page_view"]);
  shop.loadTracker();
  shop.loadTracker();
  await shop.flush();
  assert.deepEqual(shop.sources(), ["sdk/page_view", "gtm/add_to_cart"]);
});

test("a retry keeps its event IDs and withdrawal cancels later attempts", async (t) => {
  const shop = storefront(t, "full");
  shop.gtm(true);
  shop.loadTracker();
  const client = shop.sdk({ commerce: "sdk" });
  shop.respond(503);
  client.track("add_to_cart", cart);
  await shop.flush();
  assert.deepEqual(shop.sources(), ["gtm/page_view", "sdk/add_to_cart"]);
  await shop.flush();
  assert.deepEqual(shop.events.slice(2), shop.events.slice(0, 2));
  shop.consent(false);
  shop.respond(202);
  shop.consent(true);
  await shop.flush();
  assert.equal(shop.events.length, 4);
});

test("without an explicit owner both integrations still report the same add", async (t) => {
  const shop = storefront(t, "tracking-only");
  const client = shop.sdk();
  shop.gtm(true);
  shop.loadTracker();
  shop.commerce("add_to_cart", cart);
  client.track("add_to_cart", cart);
  await shop.flush();
  assert.deepEqual(shop.sources(), [
    "gtm/page_view",
    "gtm/add_to_cart",
    "sdk/add_to_cart",
  ]);
});

test("a late SDK profile cannot undo a GTM event sent before it was declared", async (t) => {
  const shop = storefront(t, "full");
  shop.gtm(true);
  shop.commerce("add_to_cart", cart);
  shop.loadTracker();
  await shop.flush();
  assert.deepEqual(shop.sources(), ["gtm/page_view", "gtm/add_to_cart"]);
  const client = shop.sdk({ commerce: "sdk" });
  shop.commerce("add_to_cart", cart);
  client.track("add_to_cart", cart);
  await shop.flush();
  assert.deepEqual(shop.sources(), [
    "gtm/page_view",
    "gtm/add_to_cart",
    "sdk/add_to_cart",
  ]);
});
