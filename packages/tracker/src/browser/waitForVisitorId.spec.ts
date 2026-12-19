import { afterEach, beforeEach, expect, it, vi } from "vitest";

const options = { timeoutMs: 40 };
const config = { apiKey: "test", pageViews: false };

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.stubGlobal("window", { location: new URL("https://store.example/") });
  vi.stubGlobal(
    "document",
    Object.freeze({ cookie: "_dialog_visitor_id=shopper" }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each(["init", "consent"])(
  "waits for both conditions with %s first",
  async (first) => {
    const { init, consent, identifiers, waitForVisitorId } = await import(
      "../index.js"
    );
    const pending = waitForVisitorId(options);
    const initialize = (): void => init(config);
    const grant = (): void => consent(true);
    const [start, complete] =
      first === "init" ? [initialize, grant] : [grant, initialize];
    start();
    await vi.advanceTimersByTimeAsync(39);
    expect(await identifiers()).toEqual({ page_view_id: expect.any(String) });
    complete();
    expect(await pending).toBe("shopper");
    expect(await waitForVisitorId(options)).toBe("shopper");
    expect(vi.getTimerCount()).toBe(0);
  },
);

it("ends a pending wait on denial and lets a new grant qualify a fresh request", async () => {
  const { init, consent, waitForVisitorId } = await import("../index.js");
  init(config);
  const pending = waitForVisitorId(options);
  consent(false);
  const denied = waitForVisitorId(options);
  consent(true);
  expect(await pending).toBeUndefined();
  expect(await denied).toBeUndefined();
  expect(await waitForVisitorId(options)).toBe("shopper");
});

it("ends the current wait on failed initialization even if another script succeeds", async () => {
  const { init, consent, waitForVisitorId } = await import("../index.js");
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  consent(true);
  const pending = waitForVisitorId(options);
  init({ apiKey: "" });
  init(config);
  expect(await pending).toBeUndefined();
  expect(await waitForVisitorId(options)).toBe("shopper");
});

it("leaves a shopper anonymous when storage throws", async () => {
  const { init, consent, waitForVisitorId } = await import("../index.js");
  vi.stubGlobal("document", {
    get cookie(): string {
      throw new Error("storage blocked");
    },
  });
  init(config);
  consent(true);
  expect(await waitForVisitorId(options)).toBeUndefined();
});

it("expires even if the tracker never starts", async () => {
  const { waitForVisitorId } = await import("../index.js");
  const pending = waitForVisitorId(options);
  await vi.advanceTimersByTimeAsync(options.timeoutMs);
  expect(await pending).toBeUndefined();
});

it.each(["withdrawal", "timeout", "cancellation"])(
  "discards a pending storage read on %s",
  async (reason) => {
    const identity = await import("./identity.js");
    const { init, consent, waitForVisitorId } = await import("../index.js");
    let finishRead = (): void => {
      throw new Error("Identity read has not started");
    };
    vi.spyOn(identity, "readDialogIdentity").mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishRead = () => resolve({ dialog_visitor_id: "previous" });
        }),
    );
    init(config);
    consent(true);
    const controller = new AbortController();
    const pending = waitForVisitorId({ ...options, signal: controller.signal });
    await vi.advanceTimersByTimeAsync(0);
    if (reason === "withdrawal") {
      consent(false);
      consent(true);
    } else if (reason === "cancellation") {
      controller.abort();
    } else {
      await vi.advanceTimersByTimeAsync(options.timeoutMs);
    }
    expect(await pending).toBeUndefined();
    finishRead();
    expect(await waitForVisitorId(options)).toBe("shopper");
  },
);

it("cancels just one caller before readiness, leaving the other deadline intact", async () => {
  const { init, consent, waitForVisitorId } = await import("../index.js");
  const controller = new AbortController();
  const request = { ...options, signal: controller.signal };
  const canceled = waitForVisitorId(request);
  const other = waitForVisitorId(options);
  controller.abort();
  expect(await canceled).toBeUndefined();
  expect(vi.getTimerCount()).toBe(1);
  init(config);
  consent(true);
  expect(await other).toBe("shopper");
  expect(await waitForVisitorId(request)).toBeUndefined();
  expect(vi.getTimerCount()).toBe(0);
});

it("uses the first tracker's consent across independently loaded bundles", async () => {
  const script = await import("../index.js");
  script.init(config);
  vi.resetModules();
  const sdk = await import("../index.js");
  const pending = sdk.waitForVisitorId(options);
  script.consent(true);
  expect(await pending).toBe("shopper");
  sdk.consent(false);
  expect(await script.identifiers()).toEqual({
    page_view_id: expect.any(String),
  });
});

it("respects the current consent of a tracker without readiness support", async () => {
  const script = await import("../index.js");
  script.init(config);
  const { getTrackerInstance } = await import("./instance.js");
  delete getTrackerInstance().readiness;
  vi.resetModules();
  const sdk = await import("../index.js");
  expect(await sdk.waitForVisitorId(options)).toBeUndefined();
  script.consent(true);
  expect(await sdk.waitForVisitorId(options)).toBe("shopper");
});

it("rejects a slow legacy read even before the deadline timer can run", async () => {
  const { waitForVisitorId } = await import("../index.js");
  const clock = vi.spyOn(performance, "now").mockReturnValue(0);
  vi.stubGlobal("window", {
    __dialogTracker: {
      api: {
        identifiers: async () => {
          clock.mockReturnValue(options.timeoutMs);

          return { dialog_visitor_id: "late" };
        },
      },
    },
  });
  expect(await waitForVisitorId(options)).toBeUndefined();
});

it("withholds eligibility when page view setup fails after the collector starts", async () => {
  vi.stubGlobal("window", {
    location: new URL("https://store.example/"),
    get history(): History {
      throw new Error("blocked history");
    },
  });
  const { init, consent, identifiers, waitForVisitorId } = await import(
    "../index.js"
  );
  consent(true);
  const pending = waitForVisitorId(options);
  init({ apiKey: "test" });
  expect(await pending).toBeUndefined();
  expect(await waitForVisitorId(options)).toBeUndefined();
  expect((await identifiers()).dialog_visitor_id).toBe("shopper");
});
