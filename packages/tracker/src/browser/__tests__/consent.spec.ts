// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  closePage,
  openPage,
  readCookie,
  SESSION_COOKIE,
  settle,
  type TrackerPage,
  VISITOR_COOKIE,
  WINDOW_ID_KEY,
} from "./trackerPage.js";

let page: TrackerPage;

beforeEach(async () => {
  page = await openPage();
});

afterEach(closePage);

describe("consent", () => {
  it("holds up to 50 events before a grant, each on its page, without storing anything", async () => {
    page.tracker.init({ apiKey: "key", pageViews: false });
    for (let index = 0; index < 51; index += 1) {
      history.replaceState(null, "", `/products/${index}`);
      page.tracker.track("view_item", { index });
    }
    await settle();

    expect(page.collectorRequests()).toHaveLength(0);
    expect(document.cookie).toBe("");
    expect(sessionStorage.length).toBe(0);

    page.tracker.consent(true);
    await settle();

    const events = page.sentEvents();
    expect(events).toHaveLength(50);
    events.forEach((event, index) => {
      expect(event.data.properties).toEqual({ index });
      expect(event.data.context.page_location).toBe(
        `http://localhost:3000/products/${index}`,
      );
    });
  });

  it("sends a held event with its params as they were when tracked", async () => {
    page.tracker.init({ apiKey: "key", pageViews: false });
    const items = [{ item_id: "sku-1" }];
    page.tracker.track("view_cart", { items });

    items.push({ item_id: "sku-2" });
    page.tracker.consent(true);
    await settle();

    expect(page.sentEvents()[0]?.data.properties).toEqual({
      items: [{ item_id: "sku-1" }],
    });
  });

  it("holds the events tracked before init", async () => {
    page.tracker.consent(true);
    page.tracker.track("view_item", {});

    page.tracker.init({ apiKey: "key", pageViews: false });
    await settle();

    expect(page.sentEvents()).toHaveLength(1);
  });

  it("drops the held events on a denial, and keeps the cookies on a first one", async () => {
    document.cookie = `${VISITOR_COOKIE}=visitor-1; path=/`;
    page.tracker.init({ apiKey: "key", pageViews: false });
    page.tracker.track("view_item", {});

    page.tracker.consent(false);
    page.tracker.consent(true);
    await settle();

    expect(page.collectorRequests()).toHaveLength(0);
    expect(readCookie(VISITOR_COOKIE)).toBe("visitor-1");
  });

  it("deletes the visitor, session and window ids when withdrawn after a grant", async () => {
    page.tracker.init({ apiKey: "key", pageViews: false });
    page.tracker.consent(true);
    page.tracker.track("view_item", {});
    await settle();
    expect(readCookie(VISITOR_COOKIE)).toBeDefined();

    page.tracker.consent(false);
    await settle();

    expect(readCookie(VISITOR_COOKIE)).toBeUndefined();
    expect(readCookie(SESSION_COOKIE)).toBeUndefined();
    expect(sessionStorage.getItem(WINDOW_ID_KEY)).toBeNull();
  });

  it("follows the last call", async () => {
    page.tracker.init({ apiKey: "key", pageViews: false });
    page.tracker.consent(true);
    page.tracker.track("view_item", {});
    page.tracker.consent(false);
    page.tracker.track("view_item_list", {});
    page.tracker.consent(true);
    page.tracker.track("add_to_cart", {});
    await settle();

    expect(page.sentEvents().map((event) => event.type)).toEqual([
      "com.dialog.storefront.add_to_cart",
    ]);
  });
});
