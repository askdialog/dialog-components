// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StorefrontEvent } from "../envelope.js";
import { sendStorefrontEvent } from "../sender.js";

const COLLECTOR_URL = "https://collector.invalid/storefront-events/collect";

const event = (properties: Record<string, unknown> = {}): StorefrontEvent => ({
  specversion: "1.0",
  id: crypto.randomUUID(),
  source: "gtm",
  type: "com.dialog.storefront.view_item",
  time: "2026-10-08T10:00:00.000Z",
  data: {
    context: {
      shop_domain: "boutique.fr",
      page_location: "https://boutique.fr/",
    },
    properties,
  },
});

const sentBodies = (fetch: ReturnType<typeof vi.fn>): unknown[][] =>
  fetch.mock.calls.map(([, init]) => JSON.parse(init.body));

const hidePage = (): void => {
  Object.defineProperty(document, "visibilityState", {
    value: "hidden",
    configurable: true,
  });
  document.dispatchEvent(new Event("visibilitychange"));
};

describe("sendStorefrontEvent on a page", () => {
  let fetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    fetch = vi.fn().mockResolvedValue({ status: 204 });
    vi.stubGlobal("fetch", fetch);
  });

  afterEach(async () => {
    await vi.runAllTimersAsync();
    Object.defineProperty(document, "visibilityState", {
      value: "visible",
      configurable: true,
    });
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("sends the events of a second without a new one in one batch", async () => {
    void sendStorefrontEvent(COLLECTOR_URL, event());
    await vi.advanceTimersByTimeAsync(999);
    void sendStorefrontEvent(COLLECTOR_URL, event());
    await vi.advanceTimersByTimeAsync(999);

    expect(fetch).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);

    expect(sentBodies(fetch).map((body) => body.length)).toEqual([2]);
  });

  it("sends 20 events at once", async () => {
    for (let index = 0; index < 20; index += 1) {
      void sendStorefrontEvent(COLLECTOR_URL, event());
    }

    expect(sentBodies(fetch).map((body) => body.length)).toEqual([20]);
  });

  it("separates batches for different keys and unkeyed events at the same URL", async () => {
    const first = event();
    const second = event();
    const otherKey = event();
    const unkeyed = event();
    void sendStorefrontEvent(COLLECTOR_URL, first, "first-key");
    void sendStorefrontEvent(COLLECTOR_URL, second, "first-key");
    void sendStorefrontEvent(COLLECTOR_URL, otherKey, "second-key");
    void sendStorefrontEvent(COLLECTOR_URL, unkeyed);
    await vi.advanceTimersByTimeAsync(1000);

    expect(sentBodies(fetch)).toEqual([[first, second], [otherKey], [unkeyed]]);
    expect(
      fetch.mock.calls.map(
        ([, request]) => request.headers["x-dialog-api-key"],
      ),
    ).toEqual(["first-key", "second-key", undefined]);
  });

  it("keeps each body under 60 kB", async () => {
    const half = { text: "x".repeat(35_000) };
    void sendStorefrontEvent(COLLECTOR_URL, event(half));
    void sendStorefrontEvent(COLLECTOR_URL, event(half));
    await vi.advanceTimersByTimeAsync(1000);

    expect(sentBodies(fetch).map((body) => body.length)).toEqual([1, 1]);
  });

  it("sends with keepalive at once when the page hides", async () => {
    void sendStorefrontEvent(COLLECTOR_URL, event());
    hidePage();

    expect(fetch).toHaveBeenCalledWith(
      COLLECTOR_URL,
      expect.objectContaining({ keepalive: true }),
    );
  });

  it("keeps the batches it sends with keepalive under 60 kB together when the page hides", async () => {
    const half = { text: "x".repeat(35_000) };
    void sendStorefrontEvent(COLLECTOR_URL, event(half));
    void sendStorefrontEvent(COLLECTOR_URL, event(half));
    hidePage();

    expect(fetch.mock.calls.map(([, init]) => init.keepalive)).toEqual([
      true,
      false,
    ]);
  });

  it("sends at once an event that comes after the page hid", async () => {
    hidePage();
    void sendStorefrontEvent(COLLECTOR_URL, event());

    expect(fetch).toHaveBeenCalledOnce();
  });

  it("sends an event larger than the limit without keepalive", async () => {
    void sendStorefrontEvent(
      COLLECTOR_URL,
      event({ text: "x".repeat(70_000) }),
    );
    hidePage();

    expect(fetch).toHaveBeenCalledWith(
      COLLECTOR_URL,
      expect.objectContaining({ keepalive: false }),
    );
  });

  it.each([0, 429, 503])(
    "tries 3 more times on status %i, then gives up",
    async (status) => {
      fetch.mockResolvedValue({ status });

      const sent = sendStorefrontEvent(COLLECTOR_URL, event(), "key");
      await vi.runAllTimersAsync();

      await expect(sent).resolves.toBeUndefined();
      expect(fetch).toHaveBeenCalledTimes(4);
      for (const [, request] of fetch.mock.calls) {
        expect(request.headers).toHaveProperty("x-dialog-api-key", "key");
      }
    },
  );

  it("does not retry a refused event", async () => {
    fetch.mockResolvedValue({ status: 400 });

    void sendStorefrontEvent(COLLECTOR_URL, event());
    await vi.runAllTimersAsync();

    expect(fetch).toHaveBeenCalledOnce();
  });

  it("resolves on an event JSON cannot serialise", async () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;

    await expect(
      sendStorefrontEvent(COLLECTOR_URL, event(cyclic)),
    ).resolves.toBeUndefined();
  });
});
