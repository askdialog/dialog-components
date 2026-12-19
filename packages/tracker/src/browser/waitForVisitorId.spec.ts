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

it.each(["withdrawal", "timeout"])(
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
    const pending = waitForVisitorId(options);
    await vi.advanceTimersByTimeAsync(0);
    if (reason === "withdrawal") {
      consent(false);
      consent(true);
    } else {
      await vi.advanceTimersByTimeAsync(options.timeoutMs);
    }
    expect(await pending).toBeUndefined();
    finishRead();
    expect(await waitForVisitorId(options)).toBe("shopper");
  },
);
