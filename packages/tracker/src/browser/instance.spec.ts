import { afterEach, expect, it, vi } from "vitest";

const key = { apiKey: "test" };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

it("keeps a reserved page idle until the matching init arrives", async () => {
  vi.stubGlobal("window", {});
  const { reservePage } = await import("../registry.js");
  const { init } = await import("../index.js");
  const warnings: string[] = [];
  vi.spyOn(console, "warn").mockImplementation((message) =>
    warnings.push(message),
  );
  reservePage({ ...key, pageViews: false });
  init({ apiKey: "wrong" });
  expect(window).not.toHaveProperty("__dialogTracker");
  expect(warnings).toEqual([expect.stringContaining("Another API key")]);
});

it("guards the tracker API exposed to older scripts before a second bundle initializes", async () => {
  vi.stubGlobal("window", {});
  const { getTrackerInstance } = await import("./instance.js");
  const owner = getTrackerInstance();
  vi.resetModules();
  const { reservePage } = await import("../registry.js");
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  owner.api?.init?.({ ...key, pageViews: false });
  expect(reservePage({ apiKey: "wrong" })).toBeUndefined();
  expect(reservePage(key)).toEqual({ ...key, pageViews: false });
});

it("keeps a legacy tracker with partial capabilities and consumes each command once", async () => {
  const warnings: string[] = [];
  vi.spyOn(console, "warn").mockImplementation((message) =>
    warnings.push(message),
  );
  const events: string[] = [];
  const legacy = { api: { track: (name: string) => events.push(name) } };
  const layer = [
    ["event", "view_item"],
    ["init", key],
    ["consent", true],
  ];
  vi.stubGlobal("window", { __dialogTracker: legacy, dialogDataLayer: layer });
  await import("./scriptTag.js");
  vi.resetModules();
  await import("./scriptTag.js");
  layer.push(["event", "purchase"]);
  const { waitForVisitorId } = await import("../index.js");
  expect(await waitForVisitorId({ timeoutMs: 32 })).toBeUndefined();
  expect(events).toEqual(["view_item", "purchase"]);
  expect(window).toHaveProperty("__dialogTracker", legacy);
  expect(warnings).toEqual([expect.stringContaining("cannot initialize")]);
  const { reservePage } = await import("../registry.js");
  expect(reservePage({ apiKey: "other" })).toBeUndefined();
});

const legacyTracker = (initial?: string) => {
  let active = initial;

  return {
    api: {
      init: ({ apiKey }: { apiKey: string }) => {
        active ??= apiKey;
      },
    },
    destination: () => active,
  };
};

it.each(["first", undefined])(
  "keeps a legacy tracker with collector %s in control without asserting its key",
  async (initial) => {
    const legacy = legacyTracker(initial);
    vi.stubGlobal("window", { __dialogTracker: legacy });
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { init } = await import("../index.js");
    const { reservePage } = await import("../registry.js");
    init(key);
    expect(legacy.destination()).toBe(initial ?? key.apiKey);
    expect(reservePage(key)).toBeUndefined();
    expect(window).toHaveProperty("__dialogTracker", legacy);
  },
);

it("respects a known older SDK key before handing initialization to its tracker", async () => {
  const legacy = legacyTracker();
  vi.stubGlobal("window", {
    __dialogTracker: legacy,
    dialog: { instance: key },
  });
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const { init } = await import("../index.js");
  init({ apiKey: "wrong" });
  init(key);
  expect(legacy.destination()).toBe(key.apiKey);
});

it("filters both queued and live script commands before handing them to the shared tracker", async () => {
  const events: string[] = [];
  const api = {
    init: () => undefined,
    track: (name: string) => events.push(name),
  };
  const layer: unknown[] = [
    [
      "init",
      { ...key, commerceSource: "gtm", commerceOverrides: { purchase: "sdk" } },
    ],
    ["event", "purchase", {}, "gtm"],
    ["event", "add_to_cart", {}, "gtm"],
  ];
  vi.stubGlobal("window", {
    __dialogTracker: { supportsPageRegistry: true, api },
    dialogDataLayer: layer,
  });
  await import("./scriptTag.js");
  layer.push(["event", "add_to_cart"], ["event", "purchase", {}, "invalid"]);
  layer.push(["event", "add_to_cart", {}, "gtm"]);
  expect(events).toEqual(["add_to_cart", "purchase", "add_to_cart"]);
});
