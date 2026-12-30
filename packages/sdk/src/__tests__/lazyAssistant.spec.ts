// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createDialog } from "../createDialog";
import { Dialog } from "../Dialog";

const settings = { apiKey: "shop", locale: "fr-FR", currency: "EUR" };
const ready = () => window.dispatchEvent(new Event("dialogAssistant:ready"));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("__dialogTracker", {
    supportsPageRegistry: true,
    api: { init: vi.fn(), consent: vi.fn(), track: vi.fn() },
  });
});

afterEach(() => {
  document.body.replaceChildren();
  document.head.querySelectorAll("script").forEach((script) => script.remove());
  delete window.dialog;
  Reflect.deleteProperty(window, Symbol.for("@askdialog/page/v1"));
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("shares one load and waits past script execution until the widget is ready", async () => {
  const a = createDialog(settings);
  const b = createDialog(settings);
  expect(window.dialog?.instance).toBeUndefined();
  const attempt = a.loadAssistant({ userId: "first" });
  expect(b.loadAssistant({ userId: "other" })).toBe(attempt);
  await vi.dynamicImportSettled();
  vi.advanceTimersByTime(50);
  expect(window.dialog?.instance?.userId).toBe("first");
  expect(document.scripts).toHaveLength(1);
  document.scripts[0].dispatchEvent(new Event("load"));
  expect(b.loadAssistant()).toBe(attempt);
  ready();
  await attempt;
});

it("retries a failed constructor script once with the original identity and options", async () => {
  const owner = new Dialog({
    ...settings,
    userId: "visitor",
    disableAddToCart: true,
  });
  const a = createDialog(settings);
  const failed = a.loadAssistant();
  vi.advanceTimersByTime(50);
  const script = document.scripts[0];
  script.dispatchEvent(new Event("error"));
  await expect(failed).rejects.toThrow(/failed to load/);
  expect(document.getElementById("dialog-shopify-ai")).toBeNull();
  const retry = a.loadAssistant();
  expect(createDialog(settings).loadAssistant()).toBe(retry);
  vi.advanceTimersByTime(50);
  expect(window.dialog?.instance).toBe(owner);
  expect(document.getElementById("dialog-shopify-ai")?.dataset).toMatchObject({
    userId: "visitor",
    disableAddToCart: "true",
  });
  expect(document.scripts).toHaveLength(1);
  expect(document.scripts[0].src).not.toBe(script.src);
  ready();
  await retry;
});

it("shares one configuration retry after a mounted widget times out", async () => {
  const client = createDialog(settings);
  const first = client.loadAssistant();
  await vi.dynamicImportSettled();
  vi.advanceTimersByTime(50);
  document.scripts[0].dispatchEvent(new Event("load"));
  const root = document.getElementById("dialog-shopify-ai");
  if (root === null) throw new Error("Missing assistant mount");
  const recover = vi.fn(() => setTimeout(ready, 0));
  Object.assign(root, {
    [Symbol.for("@askdialog/widget/retry-config")]: recover,
  });
  vi.advanceTimersByTime(60_000);
  await expect(first).rejects.toThrow(/timed out/);

  const retry = client.loadAssistant();
  expect(createDialog(settings).loadAssistant()).toBe(retry);
  expect(recover).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(0);
  await retry;
  expect(document.getElementById("dialog-shopify-ai")).toBe(root);
  expect(document.scripts).toHaveLength(1);
});

it("stops waiting for an existing mount without removing it or taking it over", async () => {
  const root = document.createElement("div");
  root.id = "dialog-shopify-ai";
  document.body.appendChild(root);
  const client = createDialog(settings);
  const attempt = client.loadAssistant();
  vi.advanceTimersByTime(60_000);
  await expect(attempt).rejects.toThrow(/timed out/);
  expect(document.getElementById(root.id)).toBe(root);
  vi.stubGlobal("dialogAssistant", { isReady: true });
  await client.loadAssistant();
  expect(window.dialog?.instance).toBeUndefined();
  expect(document.scripts).toHaveLength(0);
});

it("rejects foreign clients before they mount or access an assistant", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const first = createDialog(settings);
  const second = createDialog({ apiKey: "other" });
  await expect(second.loadAssistant()).rejects.toThrow(/inactive/);
  const pending = first.loadAssistant();
  document.body.innerHTML =
    '<div id="dialog-shopify-ai" data-api-key="other"></div>';
  ready();
  await expect(pending).rejects.toThrow(/incompatible/);
  await expect(first.loadAssistant()).rejects.toThrow(/inactive/);
  expect(window.dialog?.instance).toBeUndefined();
  expect(document.scripts).toHaveLength(0);
});

it.each(["change", "clear"])(
  "keeps a product %s and language switch on retry",
  (action) => {
    const owner = new Dialog({
      ...settings,
      product: { id: "A", variantId: "1" },
    });
    vi.advanceTimersByTime(50);
    owner.setCurrentProduct("B", "2");
    owner.setLocale("de", "AT");
    document.scripts[0].dispatchEvent(new Event("error"));
    if (action === "clear") createDialog(settings).clearCurrentProduct();
    new Dialog(settings);
    const dataset = document.getElementById("dialog-shopify-ai")?.dataset;
    expect(dataset?.productId).toBe(action === "clear" ? undefined : "B");
    expect(dataset?.variantId).toBe(action === "clear" ? undefined : "2");
    expect(dataset).toMatchObject({ locale: "de", countryCode: "AT" });
  },
);

it("retries under the same owner without claiming a legacy tracker", () => {
  const tracker = {
    api: {
      init: vi.fn(),
      identifiers: vi.fn(),
      track: vi.fn(),
      consent: vi.fn(),
    },
  };
  vi.stubGlobal("__dialogTracker", tracker);
  const owner = new Dialog({ ...settings, product: { id: "A" } });
  vi.advanceTimersByTime(50);
  document.scripts[0].dispatchEvent(new Event("error"));
  owner.setCurrentProduct("B");
  new Dialog(settings);
  vi.advanceTimersByTime(50);
  expect(document.scripts).toHaveLength(1);
  expect(window.dialog?.instance).toBe(owner);
  expect(document.getElementById("dialog-shopify-ai")?.dataset.productId).toBe(
    "B",
  );
  expect(Reflect.get(window, "__dialogTracker")).toBe(tracker);
  expect(Reflect.has(window, Symbol.for("@askdialog/page/v1"))).toBe(false);
  owner.track("purchase");
  expect(tracker.api.track).toHaveBeenCalledOnce();
});

it("passes an explicit widget consent grant through the same assistant owner", async () => {
  const attempt = createDialog(settings).loadAssistant({
    analyticsConsent: "granted",
  });
  await vi.dynamicImportSettled();
  expect(
    document.getElementById("dialog-shopify-ai")?.dataset.analyticsConsent,
  ).toBe("granted");
  ready();
  await attempt;
});
