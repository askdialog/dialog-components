// @vitest-environment jsdom
import { afterEach, assert, beforeEach, expect, it, vi } from "vitest";
import { createDialog } from "../createDialog";
import { Dialog } from "../Dialog";
import { getDialogEventBridge } from "../events/bridge";
import { bridgeKey } from "../events/bridgeState";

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
  Reflect.deleteProperty(window, bridgeKey);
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

const mountForeignAssistant = () => {
  const mounted = document.createElement("div");
  mounted.id = "dialog-shopify-ai";
  mounted.dataset.apiKey = "another";
  mounted.dataset.productId = "X";
  mounted.dataset.variantId = "1";
  document.body.append(mounted);

  return mounted;
};

it("leaves a late assistant from another shop untouched on navigation", () => {
  const page = createDialog(options);
  const mounted = mountForeignAssistant();
  const foreign = { productId: "X", variantId: "1" };

  page.setCurrentProduct("B", "2");
  expect(mounted.dataset).toMatchObject(foreign);
  page.clearCurrentProduct();
  expect(mounted.dataset).toMatchObject(foreign);
});

it("checks the constructor key when a legacy tracker has no page registry", () => {
  vi.stubGlobal("__dialogTracker", {
    api: {
      init: vi.fn(),
      identifiers: vi.fn(),
      consent: vi.fn(),
      track: vi.fn(),
    },
  });
  const owner = new Dialog(options);
  root()?.remove();
  const foreign = mountForeignAssistant();
  owner.setCurrentProduct("B", "2");
  owner.clearCurrentProduct();
  expect(foreign.dataset).toMatchObject({ productId: "X", variantId: "1" });
});

it.each(["client", "constructor"])(
  "captures the %s product before and after a foreign assistant mounts",
  (source) => {
    const track = vi.fn();
    const layer: unknown[] = [];
    vi.stubGlobal("dialogDataLayer", layer);
    let consent: (granted: boolean) => void = () => {};
    vi.stubGlobal("__dialogTracker", {
      supportsPageRegistry: true,
      supportsDialogBridge: true,
      api: { init: vi.fn(), track },
      subscribeConsent(listener: typeof consent) {
        consent = listener;

        return () => {};
      },
    });
    const interaction = {
      event: "dialog_product_question_clicked",
      product_question_id: "q",
    };
    const page = createDialog(options);
    const posthog = vi.fn();
    const bridge = getDialogEventBridge("shop");
    assert.isDefined(bridge);
    if (source === "constructor") {
      new Dialog({ ...options, product: { id: "A" } });
    } else {
      page.setCurrentProduct("A");
    }
    layer.push(interaction);
    root()?.remove();
    mountForeignAssistant();
    layer.push(interaction);
    page.setCurrentProduct("B");
    layer.push(interaction);
    page.clearCurrentProduct();
    layer.push(interaction);
    consent(true);
    bridge.attachPostHog(posthog);
    const products = ["A", "A", "B", undefined];
    expect(track.mock.calls.map(([, props]) => props.page_product_id)).toEqual(
      products,
    );
    expect(posthog.mock.calls.map(([, , at]) => at.page_product_id)).toEqual(
      products,
    );
  },
);
