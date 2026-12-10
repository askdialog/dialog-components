// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";

import { closePage, openPage, settle } from "./trackerPage.js";

const { pushState, replaceState } = history;
const origin = window.location.origin;

const observePage = async () => {
  const page = await openPage();
  const listen = vi.spyOn(window, "addEventListener");

  return {
    ...page,
    stop: () => {
      for (const [type, listener] of listen.mock.calls) {
        if (type === "popstate") {
          window.removeEventListener(type, listener);
        }
      }
    },
    views: () =>
      page
        .sentEvents()
        .map(({ type, data: { context } }) => [
          type.replace("com.dialog.storefront.", ""),
          context.page_location,
          context.page_referrer,
        ]),
  };
};

let page: Awaited<ReturnType<typeof observePage>>;

afterEach(() => {
  page.stop();
  history.pushState = pushState;
  history.replaceState = replaceState;
  closePage();
});

it("counts the initial page and each distinct URL, including back navigation", async () => {
  page = await observePage();
  page.tracker.consent(true);
  page.tracker.init({ apiKey: "key" });
  page.tracker.init({ apiKey: "key" });

  history.pushState({ samePage: true }, "", "/");
  history.pushState(null, "", "/products");
  history.replaceState(null, "", "/products?sort=price");
  history.replaceState({ samePage: true }, "");
  history.back();
  await vi.runAllTimersAsync();

  expect(page.views()).toEqual([
    ["page_view", `${origin}/`, undefined],
    ["page_view", `${origin}/products`, `${origin}/`],
    ["page_view", `${origin}/products?sort=price`, `${origin}/products`],
    ["page_view", `${origin}/`, `${origin}/products?sort=price`],
  ]);
  for (const [, request] of page.fetch.mock.calls) {
    expect(request.headers).toHaveProperty("x-dialog-api-key", "key");
  }
});

it("holds page views in order with other events and keeps their original URLs", async () => {
  page = await observePage();
  page.tracker.init({ apiKey: "key" });
  page.tracker.track("view_cart");
  history.pushState(null, "", "/checkout");
  await settle();
  expect(page.fetch).not.toHaveBeenCalled();

  page.tracker.consent(true);
  await settle();

  expect(page.views()).toEqual([
    ["page_view", `${origin}/`, undefined],
    ["view_cart", `${origin}/`, undefined],
    ["page_view", `${origin}/checkout`, `${origin}/`],
  ]);
});

it("keeps automatic page views off when the first init disables them", async () => {
  page = await observePage();
  page.tracker.init({ apiKey: "key", pageViews: false });
  page.tracker.init({ apiKey: "key" });
  page.tracker.consent(true);
  history.pushState(null, "", "/checkout");
  page.tracker.track("view_cart");
  await settle();

  expect(page.views()).toEqual([
    ["view_cart", `${origin}/checkout`, undefined],
  ]);
});
