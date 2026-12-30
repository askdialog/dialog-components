import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { reservePage } from "@askdialog/tracker/registry";
import { createDialog } from "../createDialog";
import * as loader from "../search/loadController";

const key = { apiKey: "fixture" };
const api = { init: vi.fn(), consent: vi.fn(), track: vi.fn() };
const layer: unknown[] = [];

beforeEach(() => {
  vi.stubGlobal("window", {
    dialogDataLayer: layer,
    __dialogTracker: { supportsPageRegistry: true, api },
  });
});
afterEach(() => {
  layer.length = 0;
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("keeps a refused key from touching either event route or the active consent", () => {
  const first = createDialog(key);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const other = createDialog({
    apiKey: "another",
    tracking: { commerce: "gtm" },
  });
  other.consent(true);
  other.track("purchase");
  other.track("dialog_product_add");
  expect(warn).toHaveBeenCalledOnce();
  expect(api.init).toHaveBeenCalledOnce();
  expect(api.consent).not.toHaveBeenCalled();
  expect(layer).toEqual([]);

  first.track("view_item");
  expect(api.track).toHaveBeenCalledExactlyOnceWith(
    "view_item",
    undefined,
    "sdk",
  );
});

it("uses the first explicit owner across clients without suppressing Dialog interactions", () => {
  const first = createDialog(key);
  createDialog({ ...key, tracking: { commerce: "gtm" } });
  const third = createDialog({ ...key, tracking: { commerce: "sdk" } });
  first.track("add_to_cart");
  third.track("purchase");
  first.track("dialog_product_add", { query_id: "query" });
  expect(api.track).not.toHaveBeenCalled();
  expect(layer).toEqual([{ event: "dialog_product_add", query_id: "query" }]);
});

it("keeps commerce with the Shopify pixel when another client requests SDK tracking", () => {
  const first = createDialog({ ...key, platform: "shopify" });
  const second = createDialog({
    ...key,
    tracking: { commerce: "sdk", pageViews: "sdk" },
  });
  first.track("purchase");
  second.track("add_to_cart");
  expect(api.init).toHaveBeenLastCalledWith(
    expect.objectContaining({ pageViews: false }),
  );
  expect(api.track).not.toHaveBeenCalled();
});

it("ignores Shopify defaults on a page already identified as custom", () => {
  const client = createDialog({ ...key, platform: "custom" });
  createDialog({ ...key, platform: "shopify" });
  client.track("purchase");
  expect(api.track).toHaveBeenCalledExactlyOnceWith(
    "purchase",
    undefined,
    "sdk",
  );
});

it("allows a Shopify storefront without a pixel to delegate only page views to GTM", () => {
  const client = createDialog({
    ...key,
    platform: "shopify",
    tracking: { pageViews: "gtm", commerce: "sdk" },
  });
  client.track("purchase", { value: 10 });
  expect(api.init).toHaveBeenCalledWith(
    expect.objectContaining({ pageViews: true, source: "gtm" }),
  );
  expect(api.track).toHaveBeenCalledExactlyOnceWith(
    "purchase",
    { value: 10 },
    "sdk",
  );
});

it("keeps an existing loader's page view opt-out", () => {
  reservePage({ ...key, pageViews: false });
  createDialog({ ...key, tracking: { pageViews: "sdk" } });
  expect(api.init).toHaveBeenCalledWith(
    expect.objectContaining({ pageViews: false }),
  );
});

it("keeps a server-side client inert if a browser becomes available later", () => {
  const page = window;
  vi.stubGlobal("window", undefined);
  const server = createDialog(key);
  vi.stubGlobal("window", page);
  createDialog(key);
  server.consent(true);
  server.track("purchase");
  server.track("dialog_product_add");
  expect(api.init).toHaveBeenCalledOnce();
  expect(api.consent).not.toHaveBeenCalled();
  expect(api.track).not.toHaveBeenCalled();
  expect(layer).toEqual([]);
});

it("retains the original checkout exception across client calls and merchant edits", () => {
  const commerceOverrides = { purchase: "sdk" } as const;
  const first = createDialog({
    ...key,
    tracking: { commerce: "gtm", commerceOverrides },
  });
  Object.assign(commerceOverrides, { purchase: "gtm" });
  const second = createDialog({
    ...key,
    tracking: { commerceOverrides: { purchase: "gtm", add_to_cart: "sdk" } },
  });
  first.track("add_to_cart");
  second.track("purchase", { transaction_id: "order" });
  expect(api.track).toHaveBeenCalledExactlyOnceWith(
    "purchase",
    { transaction_id: "order" },
    "sdk",
  );
});

it("refuses a Search controller from a conflicting key before attaching routing", async () => {
  createDialog(key);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const rejected = createDialog({ apiKey: "other" });
  await expect(
    rejected.createSearchController({
      language: "fr",
      country: "FR",
      analytics: { surface: "search_page" },
      routing: true,
    }),
  ).rejects.toThrow("inactive");
});

it("cancels a pending direct link when its surface disappears during loading", async () => {
  const client = createDialog(key);
  vi.spyOn(loader, "loadController").mockReturnValue(new Promise(() => {}));
  const abort = new AbortController();
  const cancel = vi.fn();
  const pending = client.createSearchController({
    language: "fr",
    country: "FR",
    analytics: { surface: "search_page" },
    signal: abort.signal,
    initialVisitor: { query: "coat", ready: new Promise(() => {}), cancel },
  });
  abort.abort();
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  expect(cancel).toHaveBeenCalledOnce();
});
