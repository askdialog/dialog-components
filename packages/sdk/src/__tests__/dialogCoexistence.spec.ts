// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createDialog } from "../createDialog";
import { Dialog } from "../Dialog";
import { DIALOG_CUSTOM_EVENT, DialogEvents } from "../types/events";

const options = { apiKey: "shop", locale: "fr-FR", currency: "EUR" };
const api = {
  init: vi.fn(),
  consent: vi.fn(),
  track: vi.fn(),
  identifiers: vi.fn(),
};
const events: string[] = [];
const capture = (event: Event) =>
  events.push((event as CustomEvent).detail.type);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("__dialogTracker", { supportsPageRegistry: true, api });
  window.addEventListener(DIALOG_CUSTOM_EVENT, capture);
});

afterEach(() => {
  window.removeEventListener(DIALOG_CUSTOM_EVENT, capture);
  events.length = 0;
  document.body.replaceChildren();
  document.head.querySelectorAll("script").forEach((script) => script.remove());
  delete window.dialog;
  Reflect.deleteProperty(window, Symbol.for("@askdialog/page/v1"));
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("keeps the first assistant, customer and queued calls across deferred starts", () => {
  const snippet = Object.assign(() => undefined, {
    _queue: [["setVariant", "1"]],
  });
  vi.stubGlobal("dialog", snippet);
  const first = new Dialog({ ...options, userId: "first" });
  first.trackOpenedSearch({ surface: "autocomplete", search_type: "lexical" });
  const second = new Dialog({ ...options, userId: "other" });
  second.registerSubmitCheckoutEvent({ orderValue: 9 });
  vi.advanceTimersByTime(50);
  expect(window.dialog).toBe(snippet);
  expect(window.dialog?.instance).toBe(first);
  expect(document.querySelectorAll("#dialog-shopify-ai")).toHaveLength(1);
  expect(document.head.querySelectorAll("script")).toHaveLength(1);
  expect(second.userId).toBe("first");
  expect(localStorage.getItem("CUSTOMER_ID")).toBe("first");
  expect(events).toEqual([]);
  first.eventsHandler.notifyConsumerReady();
  second.trackOpenedSearch({ surface: "search_page", search_type: "lexical" });
  expect(events).toEqual([
    DialogEvents.TRACK_OPENED_SEARCH,
    DialogEvents.TRACK_SUBMIT_CHECKOUT,
    DialogEvents.TRACK_OPENED_SEARCH,
  ]);
});

it("uses the lightweight client's explicit locale and commerce owner without mounting early", () => {
  createDialog({
    apiKey: "shop",
    locale: "de-DE",
    tracking: { commerce: "gtm" },
  });
  expect(document.body.children).toHaveLength(0);
  const client = new Dialog(options);
  expect(client.locale).toBe("de-DE");
  expect(client.currency).toBe("EUR");
  expect(document.getElementById("dialog-shopify-ai")?.dataset.locale).toBe(
    "de",
  );
  client.track("purchase");
  expect(api.track).not.toHaveBeenCalled();
});

it("refuses a second key before side effects, including subsequent calls", async () => {
  const first = new Dialog({
    ...options,
    userId: "first",
    product: { id: "1" },
  });
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const addToCart = vi.fn();
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const refused = new Dialog({
    ...options,
    apiKey: "other",
    userId: "other",
    callbacks: { addToCart, getProduct: vi.fn() },
    analyticsConsent: "granted",
  });
  expect(warn).toHaveBeenCalledOnce();
  refused.consent(true);
  refused.track("purchase");
  refused.setLocale("de");
  refused.clearCurrentProduct();
  refused.eventsHandler.emitExternalEvent(DialogEvents.CLOSE_ASSISTANT);
  await refused.addToCart({ productId: "1", quantity: 1 });
  await expect(refused.search({ requests: [] })).rejects.toThrow(/inactive/);
  expect(window.dialog?.instance).toBe(first);
  expect(localStorage.getItem("CUSTOMER_ID")).toBe("first");
  expect(document.getElementById("dialog-shopify-ai")?.dataset).toMatchObject({
    productId: "1",
    locale: "fr",
  });
  expect(api.init).toHaveBeenCalledOnce();
  expect(api.consent).not.toHaveBeenCalled();
  expect(api.track).not.toHaveBeenCalled();
  expect(addToCart).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
  expect(events).toEqual([]);
});

it.each(["shop", "", "  "])(
  "reuses a compatible mount with data-api-key=%j",
  (apiKey) => {
    const root = document.createElement("div");
    root.id = "dialog-shopify-ai";
    Object.assign(root.dataset, { apiKey, userId: "customer", productId: "1" });
    document.body.appendChild(root);
    const client = new Dialog({ ...options, product: { id: "2" } });
    vi.advanceTimersByTime(50);
    expect(client.userId).toBe("customer");
    expect(document.head.querySelector("script")).toBeNull();
    expect(root.dataset.productId).toBe("1");
  },
);

it("respects a foreign mount even with a legacy tracker", () => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.stubGlobal("__dialogTracker", { api });
  document.body.innerHTML =
    '<div id="dialog-shopify-ai" data-api-key="other"></div>';
  const client = new Dialog(options);
  client.track("purchase");
  expect(api.track).not.toHaveBeenCalled();
  expect(api.init).not.toHaveBeenCalled();
  expect(window.dialog).toBeUndefined();
  expect(localStorage.length).toBe(0);
});

it("keeps a legacy tracker usable without claiming its unknown key", () => {
  const legacy = { api };
  vi.stubGlobal("__dialogTracker", legacy);
  const client = new Dialog(options);
  client.track("purchase");
  expect(api.track).toHaveBeenCalledOnce();
  expect(Reflect.get(window, "__dialogTracker")).toBe(legacy);
  expect(Reflect.has(window, Symbol.for("@askdialog/page/v1"))).toBe(false);
  expect(window.dialog?.instance).toBe(client);
});

it("does not claim a partial legacy tracker", () => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.stubGlobal("__dialogTracker", {
    api: { init: api.init, consent: api.consent },
  });
  const client = new Dialog(options);
  client.consent(true);
  expect(api.init).not.toHaveBeenCalled();
  expect(api.consent).not.toHaveBeenCalled();
  expect(window.dialog).toBeUndefined();
  expect(localStorage.length).toBe(0);
});

it("keeps Shopify commerce with the pixel when the legacy tracker has no registry", () => {
  vi.stubGlobal("__dialogTracker", { api });
  const shop = { ...options, platform: "shopify" };
  const client = new Dialog(shop);
  client.track("purchase");
  expect(api.track).not.toHaveBeenCalled();
});

it("keeps explicit choices local even when they match Dialog defaults", () => {
  const assistant = new Dialog(options);
  const title = { color: "#235689" };
  const fontFamily = "Inter, sans-serif";
  const theme = { capitalizeCtas: false, fontFamily, title };
  const themed = new Dialog({
    ...options,
    theme: { ...theme, primaryColor: undefined },
  });
  title.color = "#000000";

  expect(window.dialog?.instance?.themeOverrides).toStrictEqual({});
  expect(assistant.theme.fontFamily).toBe(fontFamily);
  expect(themed.themeOverrides).toStrictEqual({
    capitalizeCtas: false,
    fontFamily,
    title: { color: "#235689" },
  });
  expect(themed.theme.backgroundColor).toBe("#FFFFFF");
});
