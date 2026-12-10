import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dialog } from "../Dialog";
import { DialogEvents } from "../types/events";

const buildDialog = () => {
  const dialog = Object.create(Dialog.prototype) as Dialog;
  const emitExternalEvent = vi.fn();
  Object.assign(dialog, {
    _eventsHandler: { emitExternalEvent },
    _userId: "shopper-1",
  });

  return { dialog, emitExternalEvent, track: vi.spyOn(dialog, "track") };
};

beforeEach(() => {
  vi.stubGlobal("window", {});
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Dialog legacy commerce tracking", () => {
  it("only sends checkout calls with an order total to the tracker", () => {
    const { dialog, emitExternalEvent, track } = buildDialog();
    const line = { productId: "product-1", quantity: 1, price: "13.50" };
    dialog.registerSubmitCheckoutEvent(line);
    dialog.registerSubmitCheckoutEvent({ orderValue: 0 });

    expect(emitExternalEvent).toHaveBeenNthCalledWith(
      1,
      DialogEvents.TRACK_SUBMIT_CHECKOUT,
      { userId: "shopper-1", ...line },
    );
    expect(track).toHaveBeenCalledExactlyOnceWith("purchase", { value: 0 });
  });

  it.each([
    ["13.50", 13.5],
    ["0", 0],
    ["", undefined],
    ["13,50", undefined],
    [undefined, undefined],
  ])("converts a cart price of %s to a GA4 price of %s", (price, expected) => {
    const { dialog, track } = buildDialog();
    dialog.registerAddToCartEvent({
      productId: "product-1",
      quantity: 1,
      price,
    });

    expect(track).toHaveBeenCalledExactlyOnceWith("add_to_cart", {
      items: [{ item_id: "product-1", quantity: 1, price: expected }],
    });
  });

  it("warns once for each commerce method across instances on a page", () => {
    const first = buildDialog().dialog;
    const second = buildDialog().dialog;
    for (const dialog of [first, second]) {
      dialog.registerAddToCartEvent({ productId: "product-1", quantity: 1 });
      dialog.registerSubmitCheckoutEvent({ orderValue: 13.5 });
    }

    expect(console.warn).toHaveBeenCalledTimes(2);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining("track('add_to_cart')"),
    );
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining("track('purchase')"),
    );
  });
});
