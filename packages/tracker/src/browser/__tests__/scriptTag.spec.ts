// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";

import { closePage, openPage, settle } from "./trackerPage.js";

const { pushState, replaceState } = history;

afterEach(() => {
  history.pushState = pushState;
  history.replaceState = replaceState;
  closePage();
});

it("replays commands in order, preserves the widget's entries and attributes each event to its producer", async () => {
  const page = await openPage();
  const widgetEvent = { event: "dialog_product_question_viewed" };
  const layer: unknown[] = [
    ["init", { apiKey: "key", pageViews: false }],
    ["track", "view_item"],
    ["consent", false],
    widgetEvent,
    ["consent", true],
    ["event", "view_cart", {}, "gtm"],
  ];
  const widgetPush = vi.fn(layer.push.bind(layer));
  layer.push = widgetPush;
  Reflect.set(window, "dialogLayer", layer);
  await import("../scriptTag.js");

  const purchase = Reflect.apply(
    function (): IArguments {
      // eslint-disable-next-line prefer-rest-params -- The script snippet queues an arguments object.
      return arguments;
    },
    undefined,
    ["track", "purchase", { transaction_id: "1" }, "gtm"],
  );
  expect(layer.push(widgetEvent, purchase)).toBe(8);
  expect(widgetPush).toHaveBeenCalledWith(widgetEvent, purchase);
  expect(layer[3]).toBe(widgetEvent);
  expect(layer[6]).toBe(widgetEvent);
  await settle();

  expect(page.sentEvents().map(({ type, source }) => [type, source])).toEqual([
    ["com.dialog.storefront.view_cart", "gtm"],
    ["com.dialog.storefront.purchase", "gtm"],
  ]);
});

it.each(["npm", "script tag"])(
  "shares events and consent and keeps the first API key and page-view source when the %s starts first",
  async (first) => {
    const page = await openPage();
    const npmKey = "npm-key";
    const scriptKey = "script-key";
    const layer: unknown[] = [["init", { apiKey: scriptKey, source: "gtm" }]];
    Reflect.set(window, "dialogLayer", layer);
    if (first === "npm") {
      page.tracker.init({ apiKey: npmKey, source: "widget" });
    }

    vi.resetModules();
    await import("../scriptTag.js");
    const push = layer.push;
    vi.resetModules();
    await import("../scriptTag.js");
    expect(layer.push).toBe(push);
    const second = await import("../../index.js");
    second.init({ apiKey: "second-key", source: "pixel" });

    const beforeConsent = await page.tracker.identifiers();
    expect(beforeConsent).toEqual({ page_view_id: expect.any(String) });
    await expect(second.identifiers()).resolves.toEqual(beforeConsent);

    layer.push(["consent", true], ["track", "view_cart", {}, "gtm"]);
    const granted = await second.identifiers();
    expect(granted).toEqual({
      page_view_id: beforeConsent.page_view_id,
      dialog_visitor_id: expect.any(String),
      dialog_session_id: expect.any(String),
      window_id: expect.any(String),
    });
    await expect(page.tracker.identifiers()).resolves.toEqual(granted);

    second.track("dialog_product_question_clicked");
    history.pushState(null, "", "/checkout");
    await settle();
    const firstSource = first === "npm" ? "widget" : "gtm";
    expect(page.sentEvents().map(({ type, source }) => [type, source])).toEqual(
      [
        ["com.dialog.storefront.page_view", firstSource],
        ["com.dialog.storefront.view_cart", "gtm"],
        ["com.dialog.storefront.dialog_product_question_clicked", "sdk"],
        ["com.dialog.storefront.page_view", firstSource],
      ],
    );
    const firstKey = first === "npm" ? npmKey : scriptKey;
    for (const [, request] of page.fetch.mock.calls) {
      expect(request.headers).toHaveProperty("x-dialog-api-key", firstKey);
    }

    second.consent(false);
    const currentPageView = await page.tracker.identifiers();
    expect(currentPageView).toEqual({ page_view_id: expect.any(String) });
    await expect(second.identifiers()).resolves.toEqual(currentPageView);
  },
);
