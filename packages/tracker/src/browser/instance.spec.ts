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
  expect(reservePage({ apiKey: "other" })).toEqual({ apiKey: "other" });
});
