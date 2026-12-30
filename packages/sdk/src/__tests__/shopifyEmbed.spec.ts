// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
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
