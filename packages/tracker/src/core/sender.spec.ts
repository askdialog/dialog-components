import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createStorefrontEvent } from "./envelope.js";
import { cancelDeliveries, sendStorefrontEvent } from "./sender.js";

const event = {
  ...createStorefrontEvent({
    name: "view_item",
    page: { page_location: "https://shop.invalid/" },
    context: { shop_domain: "shop.invalid" },
    properties: {},
  }),
  source: "sdk" as const,
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it.each([429, 503, "offline"])(
  "a late %s after cancellation cannot restart delivery",
  async (failure) => {
    const requests: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, { body }: RequestInit) => {
      requests.push(String(body));
      if (typeof failure === "number") return { status: failure };
      throw new Error(failure);
    });

    const delivery = sendStorefrontEvent("/collect", event);
    expect(requests).toHaveLength(1);
    cancelDeliveries();
    await vi.runAllTimersAsync();
    await delivery;
    expect(requests).toHaveLength(1);
  },
);

it("limits retries to three and preserves the original event while consent holds", async () => {
  const requests: string[] = [];
  vi.stubGlobal("fetch", async (_url: string, { body }: RequestInit) => {
    requests.push(String(body));

    return { status: requests.length === 1 ? 429 : 503 };
  });

  const delivery = sendStorefrontEvent("/collect", event);
  await vi.runAllTimersAsync();
  await delivery;
  expect(requests).toEqual(Array(4).fill(JSON.stringify([event])));
});
