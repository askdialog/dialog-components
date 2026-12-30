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
