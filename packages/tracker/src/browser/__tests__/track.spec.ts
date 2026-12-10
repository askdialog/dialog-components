// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  closePage,
  openPage,
  readCookie,
  refuseCookies,
  settle,
  type TrackerPage,
  VISITOR_COOKIE,
  WINDOW_ID_KEY,
} from "./trackerPage.js";

const COLLECTOR_URL = "https://api.askdialog.ai/storefront-events/collect";

let page: TrackerPage;

beforeEach(async () => {
  page = await openPage();
});

afterEach(closePage);

describe("track", () => {
  it("sends a storefront event to the collector once consent is granted", async () => {
    page.tracker.init({ apiKey: "key", pageViews: false });
    page.tracker.consent(true);

    page.tracker.track("add_to_cart", { currency: "EUR", value: 12 });
    await settle();

    expect(page.collectorRequests()).toHaveLength(1);
    expect(page.collectorRequests()[0]?.[0]).toBe(COLLECTOR_URL);
    expect(page.sentEvents()).toEqual([
      expect.objectContaining({
        type: "com.dialog.storefront.add_to_cart",
        source: "sdk",
        data: {
          properties: { currency: "EUR", value: 12 },
          context: expect.objectContaining({
            page_location: "http://localhost:3000/",
            page_view_id: expect.any(String),
            window_id: sessionStorage.getItem(WINDOW_ID_KEY),
            dialog_visitor_id: readCookie(VISITOR_COOKIE),
            dialog_session_id: expect.any(String),
          }),
        },
      }),
    ]);
  });

  it("sends to the API origin init names", async () => {
    page.tracker.init({
      apiKey: "key",
      apiUrl: "http://localhost:3001",
      pageViews: false,
    });
    page.tracker.consent(true);

    page.tracker.track("view_cart", {});
    await settle();

    expect(page.collectorRequests()[0]?.[0]).toBe(
      "http://localhost:3001/storefront-events/collect",
    );
  });

  it("names the producer given as third argument", async () => {
    page.tracker.init({ apiKey: "key", pageViews: false });
    page.tracker.consent(true);

    page.tracker.track("purchase", {}, "gtm");
    await settle();

    expect(page.sentEvents()[0]?.source).toBe("gtm");
  });

  it.each(["page_view", "login", "dialogue_opened"])(
    "refuses %s with a warning naming it",
    async (name) => {
      const warn = vi
        .spyOn(console, "warn")
        .mockImplementation(() => undefined);
      page.tracker.init({ apiKey: "key", pageViews: false });
      page.tracker.consent(true);

      page.tracker.track(name as "view_item", {});
      await settle();

      expect(page.collectorRequests()).toHaveLength(0);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining(`"${name}"`));
    },
  );

  it("accepts the GA4 commerce events and any dialog_ name", async () => {
    page.tracker.init({ apiKey: "key", pageViews: false });
    page.tracker.consent(true);
    const names = [
      "view_item_list",
      "view_item",
      "add_to_cart",
      "remove_from_cart",
      "view_cart",
      "begin_checkout",
      "add_shipping_info",
      "add_payment_info",
      "purchase",
      "dialog_product_question_viewed",
    ] as const;

    names.forEach((name) => page.tracker.track(name, {}));
    await settle();

    expect(page.sentEvents().map((event) => event.type)).toEqual(
      names.map((name) => `com.dialog.storefront.${name}`),
    );
  });

  it("sends only when the visitor cookie is stored", async () => {
    let refusals = 1;
    refuseCookies((cookie) => {
      const refused = cookie.startsWith(`${VISITOR_COOKIE}=`) && refusals > 0;
      refusals -= refused ? 1 : 0;

      return refused;
    });
    page.tracker.init({ apiKey: "key", pageViews: false });
    page.tracker.consent(true);

    page.tracker.track("view_item", {});
    page.tracker.track("add_to_cart", {});
    await settle();

    expect(page.sentEvents().map((event) => event.type)).toEqual([
      "com.dialog.storefront.add_to_cart",
    ]);
  });
});

describe("on the host page", () => {
  it("never throws on wrong arguments or a call before init", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const anyTracker = page.tracker as unknown as Record<
      "track" | "consent" | "init",
      (...args: unknown[]) => void
    >;

    expect(() => {
      anyTracker.track("add_to_cart", "params", 42);
      anyTracker.track(Symbol("add_to_cart"));
      anyTracker.consent("yes");
      anyTracker.init();
      anyTracker.init({ apiKey: 1 });
    }).not.toThrow();
    expect(warn).toHaveBeenCalled();
  });

  it("never throws and sends nothing when storage is blocked", async () => {
    const blocked = (): never => {
      throw new DOMException("blocked", "SecurityError");
    };
    Object.defineProperty(document, "cookie", {
      configurable: true,
      get: blocked,
      set: blocked,
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);

    expect(() => {
      page.tracker.init({ apiKey: "key", pageViews: false });
      page.tracker.consent(true);
      page.tracker.track("add_to_cart", {});
      page.tracker.consent(false);
    }).not.toThrow();
    await settle();

    expect(page.collectorRequests()).toHaveLength(0);
  });
});
