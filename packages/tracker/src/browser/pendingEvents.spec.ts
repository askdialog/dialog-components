// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://localhost/account/private?key=secret"}
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { StorefrontEvent } from "../core/envelope.js";

vi.mock("./registry.js", async (original) => ({
  ...(await original<typeof import("./registry.js")>()),
  REPORT_QUEUE_FILL: true,
}));

const config = { apiKey: "test", pageViews: false };
const fillType = "com.dialog.storefront.dialog_consent_queue_fill";
const received: StorefrontEvent[] = [];
const reports = () => received.filter(({ type }) => type === fillType);
let failFirstReport = false;

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers({ now: new Date("2026-12-01T10:00:00Z") });
  vi.stubGlobal(
    "window",
    Object.assign(new EventTarget(), {
      location: window.location,
      history: {},
      screen,
    }),
  );
  vi.stubGlobal("fetch", async (_url: string, { body }: RequestInit) => {
    received.push(...(JSON.parse(String(body)) as StorefrontEvent[]));

    return { status: failFirstReport && reports().length === 1 ? 503 : 202 };
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  received.length = 0;
  failFirstReport = false;
});

it.each([
  [49, undefined],
  [50, 0],
  [51, 1],
  [100, 50],
] as const)(
  "reports the first saturation and drops for %i pending actions",
  async (count, dropped) => {
    const { init, track, consent } = await import("../index.js");
    init(config);
    let filledAt = "";
    for (let n = 1; n <= count; n++) {
      vi.advanceTimersByTime(10);
      track("view_item", { n, query_id: "secret" });
      if (n === 50) filledAt = new Date().toISOString();
    }
    await vi.runAllTimersAsync();
    expect(received).toEqual([]);
    consent(true);
    consent(true);
    await vi.runAllTimersAsync();
    expect(received.filter(({ type }) => type !== fillType)).toHaveLength(
      Math.min(50, count),
    );
    expect(reports()).toEqual(
      dropped === undefined
        ? []
        : [
            {
              specversion: "1.0",
              id: expect.any(String),
              type: fillType,
              source: "sdk",
              time: filledAt,
              data: {
                context: {
                  shop_domain: "localhost",
                  page_location: "https://localhost/",
                },
                properties: { dropped_count: dropped },
              },
            },
          ],
    );
  },
);

it("reserves the diagnostic for the tracker even before grant", async () => {
  const { init, track, consent } = await import("../index.js");
  init(config);
  track("dialog_consent_queue_fill", { dropped_count: 7 });
  consent(true);
  await vi.runAllTimersAsync();
  expect(received).toEqual([]);
});

it("keeps the original technical ID on retry", async () => {
  const { init, track, consent } = await import("../index.js");
  init(config);
  for (let n = 0; n < 51; n++) track("view_item");
  failFirstReport = true;
  consent(true);
  await vi.runAllTimersAsync();
  expect(reports()).toHaveLength(2);
  expect(reports()[1]).toEqual(reports()[0]);
});

it.each(["refuse", "withdraw", "cancel retry"])(
  "discards saturation on %s and a later grant",
  async (step) => {
    const { init, track, consent } = await import("../index.js");
    init(config);
    for (let n = 0; n < 51; n++) track("view_item");
    if (step !== "refuse") consent(true);
    if (step === "cancel retry") {
      failFirstReport = true;
      await vi.advanceTimersByTimeAsync(1000);
    }
    consent(false);
    consent(true);
    await vi.runAllTimersAsync();
    expect(reports()).toHaveLength(step === "cancel retry" ? 1 : 0);
  },
);

it.each([0, 1])(
  "excludes a late suppressed view with %i replacement",
  async (extra) => {
    const { init, track, consent } = await import("../index.js");
    init({ apiKey: "test" });
    for (let i = 0; i < 49; i++) track("view_item");
    init(config);
    vi.advanceTimersByTime(10);
    const time = new Date().toISOString();
    if (extra === 1) track("add_to_cart");
    consent(true);
    await vi.runAllTimersAsync();
    expect(reports()).toHaveLength(extra);
    if (extra === 1)
      expect(reports()[0]).toMatchObject({
        time,
        data: { properties: { dropped_count: 0 } },
      });
  },
);
