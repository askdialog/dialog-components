import { afterEach, expect, it, vi } from "vitest";
import { reservePage } from "./registry.js";

const key = { apiKey: "test" };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("shares one reservation across bundles in the same window only", async () => {
  vi.resetModules();
  const second = await import("./registry.js");
  const frame = {};
  vi.stubGlobal("window", frame);
  const reservation = reservePage(key);
  expect(reservation).toEqual(key);
  expect(second.reservePage(key)).toBe(reservation);

  vi.stubGlobal("window", {});
  expect(second.reservePage(key)).not.toBe(reservation);
  vi.stubGlobal("window", frame);
  expect(reservePage(key)).toBe(reservation);
});

it("never keeps a server-side reservation", () => {
  expect(reservePage(key)).toBeUndefined();
});

it("fills missing shared values without retaining client settings or overriding false", () => {
  vi.stubGlobal("window", {});
  const first = {
    ...key,
    locale: "fr-FR",
    pageViews: false,
    callbacks: {},
    target: "#first",
  };
  const page = reservePage(first);
  expect(page?.currency ?? "USD").toBe("USD");
  reservePage({
    ...key,
    locale: "en-US",
    countryCode: "FR",
    currency: "EUR",
    platform: "custom",
    pageViews: true,
  });
  expect(page).toEqual({
    ...key,
    locale: "fr-FR",
    countryCode: "FR",
    currency: "EUR",
    platform: "custom",
    pageViews: false,
  });
});

it("retains the pixel for an older Shopify reservation without a commerce source", () => {
  vi.stubGlobal("window", {
    [Symbol.for("@askdialog/page/v1")]: {
      ...key,
      platform: "shopify",
      pageViews: false,
    },
  });
  const page = reservePage({ ...key, commerceSource: "sdk" });
  expect(page?.commerceSource).toBe("shopify-pixel");
});

it("refuses an incompatible key before it can fill any gaps", () => {
  vi.stubGlobal("window", {});
  const warnings: string[] = [];
  vi.spyOn(console, "warn").mockImplementation((message) =>
    warnings.push(message),
  );
  expect(reservePage({ apiKey: "  " })).toBeUndefined();
  const original = reservePage(key);
  expect(
    reservePage({ apiKey: "other", locale: "fr-FR", pageViews: false }),
  ).toBeUndefined();
  expect(original).toEqual(key);
  expect(warnings).toEqual([
    expect.stringContaining("non-empty"),
    expect.stringContaining("Another API key"),
  ]);
});
