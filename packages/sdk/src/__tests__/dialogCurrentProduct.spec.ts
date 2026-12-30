// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createDialog } from "../createDialog";
import { Dialog } from "../Dialog";

const options = { apiKey: "shop", locale: "fr-FR", currency: "EUR" };
const root = () => document.getElementById("dialog-shopify-ai");

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("__dialogTracker", {
    supportsPageRegistry: true,
    api: { init: vi.fn() },
  });
});

afterEach(() => {
  document.body.replaceChildren();
  delete window.dialog;
  Reflect.deleteProperty(window, Symbol.for("@askdialog/page/v1"));
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("keeps the active product and variant for an assistant loaded after navigation", () => {
  const page = createDialog(options);
  page.setCurrentProduct("A", "1");
  const other = createDialog(options);
  other.setCurrentProduct("B", "2");
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const refused = createDialog({ apiKey: "another" });
  refused.clearCurrentProduct();
  refused.setCurrentProduct("wrong");
  expect(root()).toBeNull();

  new Dialog({ ...options, product: { id: "A" } });
  expect(root()?.dataset).toMatchObject({ productId: "B", variantId: "2" });
});

it("keeps an explicit collection page clear even if a late constructor supplies a product", () => {
  const page = createDialog(options);
  page.setCurrentProduct("A", "1");
  page.clearCurrentProduct();

  new Dialog({ ...options, product: { id: "A", variantId: "1" } });
  expect(root()?.dataset).not.toHaveProperty("productId");
  expect(root()?.dataset).not.toHaveProperty("variantId");
});

it("updates the existing assistant from both APIs without retaining a stale variant", () => {
  const assistant = new Dialog({
    ...options,
    product: { id: "A", variantId: "1" },
  });
  const mounted = root();
  expect(mounted?.dataset).toMatchObject({ productId: "A", variantId: "1" });

  const page = createDialog(options);
  page.setCurrentProduct("B");
  expect(mounted?.dataset.productId).toBe("B");
  expect(mounted?.dataset).not.toHaveProperty("variantId");

  assistant.setCurrentProduct("C", "3");
  expect(mounted?.dataset).toMatchObject({ productId: "C", variantId: "3" });
  assistant.clearCurrentProduct();
  expect(mounted?.dataset).not.toHaveProperty("productId");
  expect(mounted?.dataset).not.toHaveProperty("variantId");
  expect(root()).toBe(mounted);
});

it("ignores an invalid initial product or update without clearing a valid declaration", () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const assistant = new Dialog({ ...options, product: { id: "" } });
  expect(root()?.dataset).not.toHaveProperty("productId");
  assistant.setCurrentProduct("A");
  assistant.setCurrentProduct("  ");
  expect(root()?.dataset.productId).toBe("A");
  expect(console.error).toHaveBeenCalledTimes(2);
});

it("reports invalid constructor options even when the page already owns the product", () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
  createDialog(options).setCurrentProduct("A");
  const invalid = { ...options, product: { id: "" } };
  new Dialog(invalid);
  new Dialog(invalid);
  expect(error).toHaveBeenCalledTimes(2);
  expect(root()?.dataset.productId).toBe("A");
});
