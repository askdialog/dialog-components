// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { reservePage } from "@askdialog/tracker/registry";
import { createDialog } from "../createDialog";
import { Dialog } from "../Dialog";

const options = { apiKey: "shop", locale: "fr-FR", currency: "EUR" };
const api = {
  init: vi.fn(),
  consent: vi.fn(),
  track: vi.fn(),
  identifiers: vi.fn(),
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("__dialogTracker", { supportsPageRegistry: true, api });
});

afterEach(() => {
  document.body.replaceChildren();
  delete window.dialog;
  Reflect.deleteProperty(window, Symbol.for("@askdialog/page/v1"));
  vi.useRealTimers();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const renderShopifyEmbed = (
  apiKey = "shop",
  marker = 'data-shop-country-code="FR"',
) => {
  vi.stubGlobal("DIALOG_VARIABLES", { apiKey });
  document.body.innerHTML = `<div id="dialog-shopify-ai" data-api-key="shop" ${marker}></div>`;
};

it("leaves page views and commerce to an embedded Shopify app before its scripts start", () => {
  renderShopifyEmbed();

  const client = createDialog(options);
  client.track("purchase");
  new Dialog(options).track("add_to_cart");

  expect(api.init).toHaveBeenCalledWith(
    expect.objectContaining({ pageViews: false }),
  );
  expect(api.track).not.toHaveBeenCalled();
});

it("keeps the explicit checkout exception on a matching Shopify embed", () => {
  renderShopifyEmbed();

  const client = createDialog({
    ...options,
    tracking: { pageViews: "gtm", commerceOverrides: { purchase: "sdk" } },
  });
  client.track("add_to_cart");
  client.track("purchase");

  expect(api.init).toHaveBeenCalledWith(
    expect.objectContaining({ pageViews: true, source: "gtm" }),
  );
  expect(api.track).toHaveBeenCalledExactlyOnceWith(
    "purchase",
    undefined,
    "sdk",
  );
});

it.each([
  ["different", 'data-shop-country-code="FR"'],
  ["shop", ""],
])(
  "keeps SDK coverage when the configuration key is %s and the root has %s",
  (apiKey, marker) => {
    vi.stubGlobal("Shopify", {});
    renderShopifyEmbed(apiKey, marker);

    createDialog(options).track("purchase");

    expect(api.track).toHaveBeenCalledExactlyOnceWith(
      "purchase",
      undefined,
      "sdk",
    );
  },
);

it("keeps a GTM page view claimed before the app scripts start", () => {
  reservePage({ apiKey: options.apiKey, pageViewSource: "gtm" });
  renderShopifyEmbed();

  createDialog(options);

  expect(api.init).toHaveBeenCalledWith(
    expect.objectContaining({ pageViews: true, source: "gtm" }),
  );
});

it("applies the same defaults to the constructor with a standalone 0.5 tracker", () => {
  vi.stubGlobal("__dialogTracker", { api });
  renderShopifyEmbed();

  new Dialog(options).track("purchase");

  expect(api.init).toHaveBeenCalledWith(
    expect.objectContaining({ pageViews: false }),
  );
  expect(api.track).not.toHaveBeenCalled();
  expect(Reflect.has(window, Symbol.for("@askdialog/page/v1"))).toBe(false);
});
