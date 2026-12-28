import { afterEach, beforeEach, expect, it, vi } from "vitest";

const config = { apiKey: "test", pageViews: false };

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("window", { location: new URL("https://store.example/") });
  vi.stubGlobal("document", { cookie: "_dialog_visitor_id=shopper" });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("requires the live Shopify decision even for legacy or persisted grants", async () => {
  const { init, consent, identifiers, onConsentChange } = await import(
    "../index.js"
  );
  const shopify = {};
  Object.assign(window, { Shopify: shopify });
  init(config);
  const changes: boolean[] = [];
  onConsentChange((granted) => changes.push(granted));
  consent(true);
  consent(true, { source: "persisted" });
  expect((await identifiers()).dialog_visitor_id).toBeUndefined();
  const allowed = vi
    .fn()
    .mockImplementationOnce(() => {
      throw new Error("not ready");
    })
    .mockReturnValueOnce(false)
    .mockReturnValue(true);
  Object.assign(shopify, {
    customerPrivacy: { analyticsProcessingAllowed: allowed },
  });
  consent(true);
  consent(true);
  expect(changes).toEqual([]);
  consent(true);
  expect(changes).toEqual([true]);
  expect((await identifiers()).dialog_visitor_id).toBe("shopper");
  allowed.mockReturnValue(false);
  consent(true);
  expect(changes).toEqual([true, false]);
  expect((await identifiers()).dialog_visitor_id).toBeUndefined();
});

it("accepts a headless Shopify relay but no inferred grant", async () => {
  const { init, consent, identifiers } = await import("../index.js");
  init({ ...config, platform: "shopify" });
  consent(true, { source: "declared" });
  consent(true, { source: "cmp" });
  expect((await identifiers()).dialog_visitor_id).toBeUndefined();
  consent(true);
  expect((await identifiers()).dialog_visitor_id).toBe("shopper");
});

it("replays the current decision to a later bundle and ignores stale grants after refusal", async () => {
  vi.useFakeTimers();
  const first = await import("../index.js");
  first.init(config);
  first.consent(true, { source: "declared" });
  const observedAt = Date.now();
  vi.resetModules();
  const { init, consent, onConsentChange } = await import("../index.js");
  init(config);
  const changes: boolean[] = [];
  const stop = onConsentChange((granted) => changes.push(granted));
  consent(true);
  vi.advanceTimersByTime(10);
  consent(false);
  first.consent(true, { source: "persisted" });
  first.consent(true, { source: "declared" });
  first.consent(true, { source: "cmp", observedAt });
  first.consent(true, { source: "cmp", observedAt: Date.now() });
  expect(changes).toEqual([true, false]);
  vi.advanceTimersByTime(10);
  first.consent(true, { source: "onetrust", observedAt: Date.now() });
  stop?.();
  consent(false);
  expect(changes).toEqual([true, false, true]);
});

it("shares only live decisions across tabs and never echoes remote changes", async () => {
  vi.useFakeTimers();
  const postMessage = vi.fn();
  let deliver: (data: unknown) => void = () => {
    throw new Error("missing subscription");
  };
  class Channel {
    constructor(public name: string) {
      expect(name).toContain(config.apiKey);
      deliver = (data) => this.onmessage?.({ data });
    }
    onmessage?: (event: { data: unknown }) => void;
    postMessage = postMessage;
  }
  Object.assign(window, { BroadcastChannel: Channel });
  const { init, consent, onConsentChange } = await import("../index.js");
  init(config);
  const changes: boolean[] = [];
  onConsentChange((granted) => changes.push(granted));
  consent(true, { source: "persisted" });
  const stale = Date.now();
  vi.advanceTimersByTime(5);
  consent(false);
  deliver({ granted: true, observedAt: stale });
  deliver({ granted: true });
  expect(changes).toEqual([true, false]);
  vi.advanceTimersByTime(5);
  deliver({ granted: true, observedAt: Date.now() });
  deliver({ granted: false, observedAt: Date.now(), withdrawn: true });
  deliver({ granted: true, observedAt: Date.now() });
  expect(changes).toEqual([true, false, true, false, true]);
  expect(postMessage.mock.calls).toEqual([
    [{ granted: false, observedAt: stale + 5, withdrawn: true }],
  ]);
});

it("keeps local decisions working when cross-tab messaging is blocked", async () => {
  Object.assign(window, {
    BroadcastChannel: function () {
      throw new Error("blocked");
    },
  });
  const { init, consent, onConsentChange } = await import("../index.js");
  init(config);
  const changes: boolean[] = [];
  onConsentChange(() => {
    throw new Error("broken consumer");
  });
  onConsentChange((granted) => changes.push(granted));
  consent(true);
  consent(false);
  expect(changes).toEqual([true, false]);
});

it("rechecks a queued grant if Shopify becomes available before initialization", async () => {
  const { init, consent, identifiers, onConsentChange } = await import(
    "../index.js"
  );
  const report = vi.fn();
  onConsentChange(report);
  consent(true);
  onConsentChange(report);
  Object.assign(window, { Shopify: { shop: "demo.myshopify.com" } });
  init(config);
  expect((await identifiers()).dialog_visitor_id).toBeUndefined();
  expect(report).not.toHaveBeenCalled();
});

it("relays an early refusal when the tracker connects, once and with its original time", async () => {
  vi.useFakeTimers();
  const postMessage = vi.fn();
  Object.assign(window, {
    BroadcastChannel: class {
      postMessage = postMessage;
    },
  });
  const { init, consent, onConsentChange } = await import("../index.js");
  const report = vi.fn();
  const observedAt = Date.now();
  consent(false);
  onConsentChange(report);
  vi.advanceTimersByTime(10);
  init(config);
  init(config);
  expect(report).toHaveBeenCalledExactlyOnceWith(false);
  expect(postMessage).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ granted: false, observedAt }),
  );
});
