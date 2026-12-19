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
