import { currentPageOptions } from "@askdialog/tracker/registry";
import { afterEach, expect, it, vi } from "vitest";
import { createDialog } from "../createDialog";
import { reserveStorefront } from "../storefront";

const legacyApi = () => ({
  init: vi.fn(),
  track: vi.fn(),
  consent: vi.fn(),
  identifiers: vi.fn(),
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("reserves the first profile before a matching SDK starts collection", () => {
  const init = vi.fn();
  vi.stubGlobal("window", {
    __dialogTracker: { supportsPageRegistry: true, api: { init } },
  });

  const reservation = reserveStorefront({
    apiKey: "shop",
    locale: "fr",
    tracking: { pageViews: "gtm", commerce: "gtm" },
  });
  expect(init).not.toHaveBeenCalled();
  createDialog({
    apiKey: "shop",
    locale: "en",
    countryCode: "FR",
    currency: "EUR",
    tracking: { pageViews: "sdk", commerce: "sdk" },
  });

  expect(init).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ source: "gtm" }),
  );
  expect(reservation?.page).toMatchObject({
    locale: "fr",
    countryCode: "FR",
    currency: "EUR",
    commerceSource: "gtm",
  });
});

it("leaves a legacy command queue with its reader without granting tracking access", () => {
  const api = legacyApi();
  const dialogDataLayer = [["consent", true]];
  vi.stubGlobal("window", { __dialogTracker: { api }, dialogDataLayer });

  expect(reserveStorefront({ apiKey: "shop" })).toEqual({ kind: "legacy" });
  createDialog({ apiKey: "shop" }).consent(false);

  expect(currentPageOptions()).toBeUndefined();
  expect(dialogDataLayer).toEqual([["consent", true]]);
  expect(api.init).not.toHaveBeenCalled();
  expect(api.consent).not.toHaveBeenCalled();
});

it("refuses a conflicting key even when a legacy tracker cannot identify its owner", () => {
  const api = legacyApi();
  vi.stubGlobal("window", {
    __dialogTracker: { api },
    dialog: { instance: { apiKey: "other" } },
  });
  vi.spyOn(console, "warn").mockImplementation(() => undefined);

  expect(reserveStorefront({ apiKey: "shop" })).toBeUndefined();
  expect(currentPageOptions()).toBeUndefined();
  expect(api.init).not.toHaveBeenCalled();
});
