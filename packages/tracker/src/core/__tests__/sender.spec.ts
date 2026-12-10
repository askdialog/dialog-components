import { afterEach, describe, expect, it, vi } from "vitest";

import { sendStorefrontEvent } from "../sender.js";

const event = () => ({
  specversion: "1.0" as const,
  id: "sh-0f1e2d3c",
  source: "pixel" as const,
  type: "com.dialog.storefront.page_view" as const,
  time: "2026-10-08T10:00:00.000Z",
  data: {
    context: {
      shop_domain: "dialog-dev.myshopify.com",
      page_location: "https://dialog-dev.myshopify.com/",
    },
    properties: {},
  },
});

describe("sendStorefrontEvent", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("resolves when the collector stays unreachable", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));

    const sent = sendStorefrontEvent(
      "https://collector.invalid/storefront-events/collect",
      event(),
    );
    await vi.runAllTimersAsync();

    await expect(sent).resolves.toBeUndefined();
  });
});
