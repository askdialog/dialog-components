import { afterEach, beforeEach, expect, it, vi } from "vitest";

const options = { apiKey: "test", pageViews: false };
let layer: unknown[];

beforeEach(() => {
  vi.resetModules();
  layer = [];
  vi.stubGlobal("window", {
    dialogDataLayer: layer,
    location: new URL("https://store.example/"),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const createReceiver = async () => {
  const { createDialogLayerReader } = await import("../registry.js");
  const watch = createDialogLayerReader();
  const native: number[] = [];
  const posthog: number[] = [];
  const attach = () =>
    watch(layer, (index, allows) => {
      const entry = layer[index];
      if (typeof entry !== "number") return;
      if (allows("native")) native.push(entry);
      if (allows("posthog")) posthog.push(entry);
    });

  return { attach, native, posthog };
};

it.each(["before", "after", "late"])(
  "applies a batched refusal in array order with a reader loaded %s",
  async (order) => {
    const { init } = await import("../index.js");
    init(options);
    const receiver = await createReceiver();
    if (order === "before") receiver.attach();
    vi.resetModules();
    await import("./scriptTag.js");
    if (order === "after") receiver.attach();
    const batch = [["consent", false], 1, ["consent", true], 2];
    expect(layer.push(...batch)).toBe(batch.length);
    if (order === "late") receiver.attach();
    expect(layer.slice()).toEqual(batch);
    expect(receiver.native).toEqual([2]);
    expect(receiver.posthog).toEqual([2]);
  },
);

it("uses resolved direct decisions across bundles and repeated mounts", async () => {
  const { init, consent } = await import("../index.js");
  init(options);
  layer.push(0);
  consent(true);
  layer.push(1);
  consent(false);
  layer.push(2);
  consent(true, { source: "persisted" });
  layer.push(3);
  consent(true, { observedAt: 1 });
  layer.push(4);
  consent(true);
  layer.push(5);
  vi.resetModules();
  const receiver = await createReceiver();
  receiver.attach()();
  layer.push(6);
  receiver.attach();
  layer.push(7);
  expect(receiver.native).toEqual([5, 6, 7]);
  expect(receiver.posthog).toEqual([5, 6, 7]);
});

it.each([49, 50, 51, 60])(
  "limits %i actions before a grant but none after it",
  async (count) => {
    await import("./scriptTag.js");
    const pending = Array.from({ length: count }, (_, i) => i);
    layer.push(["init", options], ...pending, ["consent", true], 99);
    vi.resetModules();
    const receiver = await createReceiver();
    receiver.attach();
    layer.push(100);
    const expected = [...pending.slice(0, 50), 99, 100];
    expect(receiver.native).toEqual(expected);
    expect(receiver.posthog).toEqual(expected);
  },
);

it("rejects actions on a layer created during a refusal", async () => {
  Reflect.deleteProperty(window, "dialogDataLayer");
  const { init, consent } = await import("../index.js");
  init(options);
  consent(false);
  Object.assign(window, { dialogDataLayer: layer });
  layer.push(1);
  consent(true);
  layer.push(2);
  const receiver = await createReceiver();
  receiver.attach();
  expect(receiver.native).toEqual([2]);
  expect(receiver.posthog).toEqual([2]);
});

it("shares future consent decisions with a previous tracker across bundles", async () => {
  let decision: (granted: boolean) => void = () => {};
  const legacy = {
    api: { consent: (granted: boolean) => decision(granted) },
    subscribeConsent(listener: typeof decision) {
      decision = listener;
    },
  };
  Object.assign(window, { __dialogTracker: legacy });
  await import("./scriptTag.js");
  layer.push(0, ["consent", false], 1, ["consent", true], 2);
  vi.resetModules();
  const receiver = await createReceiver();
  receiver.attach();
  expect(receiver.native).toEqual([2]);
  expect(receiver.posthog).toEqual([2]);
});

it("preserves authorized actions when a previous tracker reports an existing grant", async () => {
  const legacy = {
    api: { consent: vi.fn() },
    subscribeConsent(listener: (granted: boolean) => void) {
      listener(true);
    },
  };
  Object.assign(window, { __dialogTracker: legacy });
  const granted = Array.from({ length: 60 }, (_, i) => i);
  layer.push(...granted);
  const receiver = await createReceiver();
  receiver.attach();
  expect(receiver.native).toEqual(granted);
  expect(receiver.posthog).toEqual(granted);
});

it("resolves preloaded consent commands before reading the following actions", async () => {
  const { init } = await import("../index.js");
  init(options);
  layer.push(["consent", false], 1, ["consent", true], 2);
  const receiver = await createReceiver();
  receiver.attach();
  expect(receiver.native).toEqual([]);
  vi.resetModules();
  await import("./scriptTag.js");
  expect(receiver.native).toEqual([2]);
  expect(receiver.posthog).toEqual([2]);
});

it("does not wait for another script when a previous tracker already owns commands", async () => {
  Object.assign(window, { __dialogTracker: { watchingLayer: true } });
  layer.push(["consent", true], 1);
  const receiver = await createReceiver();
  receiver.attach();
  layer.push(2);
  expect(receiver.native).toEqual([1, 2]);
  expect(receiver.posthog).toEqual([1, 2]);
});

it("opts into commands once even when the standalone script arrives later", async () => {
  const consent = vi.fn();
  const api = { consent };
  Object.assign(window, { __dialogTracker: { api } });
  layer.push(["consent", false]);
  const { watchTrackerCommands } = await import("../registry.js");
  expect(consent).not.toHaveBeenCalled();

  expect(watchTrackerCommands()).toBe(true);
  vi.resetModules();
  await import("./scriptTag.js");
  layer.push(["consent", true]);

  expect(consent.mock.calls.map(([granted]) => granted)).toEqual([false, true]);
});
