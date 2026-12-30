// @vitest-environment jsdom
import { afterEach, assert, beforeEach, expect, it, vi } from "vitest";
import { init } from "@askdialog/tracker";
import { createDialog } from "../createDialog";
import { Dialog } from "../Dialog";
import { getDialogEventBridge, startDialogEventBridge } from "../events/bridge";
import { bridgeKey } from "../events/bridgeState";
import { DIALOG_CUSTOM_EVENT } from "../types/events";

const options = { apiKey: "shop", locale: "fr-FR", currency: "EUR" };
const layer: unknown[] = [];
const track = vi.fn();
const received: string[] = [];
const capture = (event: Event) => {
  const { productId, surface } = (event as CustomEvent).detail.payload;
  received.push(productId ?? surface);
};
let consent: (granted: boolean) => void;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("dialogDataLayer", layer);
  vi.stubGlobal("__dialogTracker", {
    supportsPageRegistry: true,
    supportsDialogBridge: true,
    api: { init: vi.fn(), track },
    subscribeConsent(listener: typeof consent) {
      consent = listener;

      return () => {};
    },
  });
  window.addEventListener(DIALOG_CUSTOM_EVENT, capture);
});

afterEach(() => {
  window.removeEventListener(DIALOG_CUSTOM_EVENT, capture);
  delete window.dialog;
  Reflect.deleteProperty(window, bridgeKey);
  Reflect.deleteProperty(window, Symbol.for("@askdialog/page/v1"));
  Reflect.deleteProperty(layer, "push");
  received.length = layer.length = 0;
  track.mockClear();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const interaction = {
  event: "dialog_product_question_clicked",
  product_question_id: "one",
  position: 1,
};
const receive = (_name: string, properties: Record<string, unknown>) => {
  received.push(String(properties.product_question_id));
};

it("delivers queued and repeated interactions once across lightweight clients without UI", () => {
  layer.push(interaction);
  expect(startDialogEventBridge("other")).toBeUndefined();
  expect(getDialogEventBridge("shop")).toBeUndefined();
  expect(track).not.toHaveBeenCalled();
  createDialog(options);
  const owner = getDialogEventBridge("shop");
  createDialog(options);
  expect(owner).toBeDefined();
  expect(startDialogEventBridge("shop")).toBe(owner);
  expect(getDialogEventBridge("other")).toBeUndefined();
  layer.push(
    interaction,
    { event: "dialog_message_submit" },
    { event: "dialog_message_submit", message_id: "m" },
  );
  expect(track.mock.calls.map(([event]) => event)).toEqual([
    "dialog_product_question_click",
    "dialog_product_question_click",
    "dialog_message_submit",
  ]);
  expect(track.mock.calls[2][1].message_id).toBe("m");
  expect(interaction).not.toHaveProperty("catalogue_tracked");
  expect(document.body.children).toHaveLength(0);
});

it("leaves an existing widget in charge", () => {
  vi.stubGlobal("DialogTracking", {});
  createDialog(options);
  expect(getDialogEventBridge("shop")).toBeUndefined();
  layer.push(interaction);
  expect(track).not.toHaveBeenCalled();
});

it("retains the first 50 pending callbacks across both sources and drains new actions last", () => {
  const client = new Dialog(options);
  const owner = getDialogEventBridge("shop");
  assert.isDefined(owner);
  const emit = (i: number) =>
    client.registerAddToCartEvent({ productId: "sdk" + i, quantity: 1 });
  for (let i = 0; i < 30; i++) {
    emit(i);
    layer.push({ ...interaction, product_question_id: "layer" + i });
  }
  owner.attachPostHog((name, properties) => {
    receive(name, properties);
    if (received.length === 2) emit(99);
  });
  client.eventsHandler.notifyConsumerReady();
  expect(received).toEqual([]);
  consent(true);
  expect(received).toEqual([
    ...Array.from({ length: 25 }, (_, i) => ["sdk" + i, "layer" + i]).flat(),
    "sdk99",
  ]);
});

it("purges both streams on denial and preserves authorized actions beyond the pending limit", () => {
  const client = new Dialog(options);
  const owner = getDialogEventBridge("shop");
  assert.isDefined(owner);
  client.registerAddToCartEvent({ productId: "before", quantity: 1 });
  layer.push(interaction);
  consent(false);
  layer.push(interaction);
  consent(true);
  for (let i = 0; i < 51; i++)
    layer.push({ ...interaction, product_question_id: String(i) });
  const detach = owner.attachPostHog(receive);
  detach();
  owner.attachPostHog(receive);
  expect(received).toEqual(Array.from({ length: 51 }, (_, i) => String(i)));
});

it("attributes queued actions to the initial product and live actions to the current product", () => {
  layer.push(interaction);
  const client = new Dialog({ ...options, product: { id: "initial" } });
  client.setCurrentProduct("next");
  layer.push(interaction);
  expect(track.mock.calls.map(([, props]) => props.page_product_id)).toEqual([
    "initial",
    "next",
  ]);
});

it("captures the widget market on first read and keeps the original values through consent and detach", () => {
  const first = { locale: "fr", country_code: "FR", page_product_id: "p1" };
  const market = { ...first };
  const original = { locale: "en", country_code: "US", page_product_id: "p0" };
  const read = () => market;
  init({ apiKey: "shop", pageViews: false });
  layer.push(interaction, { ...interaction, ...original });
  const owner = startDialogEventBridge("shop", "with-posthog", read);
  assert.isDefined(owner);
  const detach = owner.attachContext(read);
  const posthog = vi.fn();
  owner.attachPostHog(posthog);
  startDialogEventBridge("shop", "with-posthog", () => original);
  market.page_product_id = "p2";
  layer.push({ event: "dialog_product_list_view" });
  detach();
  layer.push(interaction);
  consent(true);

  expect(track.mock.calls).toHaveLength(4);
  expect(track.mock.calls[0][1]).toMatchObject(first);
  expect(track.mock.calls[1][1]).toMatchObject(original);
  expect(track.mock.calls[2][1]).toMatchObject(market);
  expect(track.mock.calls[3][1]).not.toHaveProperty("page_product_id");
  expect(posthog.mock.calls).toHaveLength(3);
  expect(posthog.mock.calls[0][2]).toMatchObject(first);
  expect(posthog.mock.calls[1][2]).toMatchObject(original);
  expect(posthog.mock.calls[2][2]).not.toHaveProperty("page_product_id");
});

it("uses the page queue only for Search callbacks the integrator did not supply", async () => {
  const client = createDialog(options);
  const trackOpenedSearch = vi.fn();
  const analytics = { surface: "autocomplete", trackOpenedSearch } as const;
  const search = {
    language: "fr",
    country: "FR",
    initialSearchState: { products_fr_fr: { query: "coat" } },
    config: {},
  };
  const page = await client.createSearchController({
    ...search,
    analytics: { surface: "search_page" },
  });
  const bar = await client.createSearchController({ ...search, analytics });
  page.open();
  bar.open();
  page.dispose();
  bar.dispose();
  expect(trackOpenedSearch).toHaveBeenCalledOnce();
  expect(received).toEqual([]);
  consent(true);
  getDialogEventBridge("shop")?.attachPostHog(receive);
  expect(received).toEqual(["search_page"]);
  expect(layer).toHaveLength(2);
});
