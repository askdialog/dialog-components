// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createStorefrontEvent } from "../../core/envelope.js";
import {
  closePage,
  openPage,
  refuseCookies,
  settle,
  type TrackerPage,
} from "./trackerPage.js";

let page: TrackerPage;

beforeEach(async () => {
  page = await openPage();
});

afterEach(closePage);

it("requests config once on init using the API key and storefront locale", async () => {
  document.documentElement.lang = "fr-FR";
  page.tracker.init({
    apiKey: "key",
    apiUrl: "https://api-staging.askdialog.ai/",
  });
  page.tracker.init({ apiKey: "another-key" });
  await settle();
  page.tracker.init({ apiKey: "another-key" });

  expect(page.fetch).toHaveBeenCalledExactlyOnceWith(
    "https://api-staging.askdialog.ai/widget/dialog-config?locale=fr",
    { headers: { "x-dialog-api-key": "key" } },
  );
});

it("holds at most 50 events while config is pending, then sends them with the organization slug", async () => {
  let answerConfig = () => {};
  const config = new Promise((resolve) => {
    answerConfig = () =>
      resolve({
        organizationSlug: "acme",
        gtmInstall: { ignoredHostnames: ["preprod.localhost"] },
      });
  });
  page.fetch.mockResolvedValueOnce({ ok: true, json: () => config });
  page.tracker.init({ apiKey: "key" });
  page.tracker.consent(true);
  for (let index = 0; index < 51; index += 1) {
    page.tracker.track("view_item", { index });
  }
  await settle();

  expect(page.collectorRequests()).toHaveLength(0);
  expect(document.cookie).toBe("");
  expect(sessionStorage.length).toBe(0);

  answerConfig();
  await settle();

  const events = page.sentEvents();
  expect(events).toHaveLength(50);
  events.forEach((event, index) => {
    expect(event.data.properties).toEqual({ index });
    expect(event.data.context.organization_slug).toBe("acme");
  });
});

it("drops events and skips every cookie write on an ignored hostname", async () => {
  const { hold } = await import("../tracker.js");
  const writeCookie = vi.fn(() => false);
  refuseCookies(writeCookie);
  page.fetch.mockResolvedValueOnce({
    ok: true,
    json: () => ({
      organizationSlug: "acme",
      gtmInstall: { ignoredHostnames: ["localhost"] },
    }),
  });
  page.tracker.consent(true);
  page.tracker.track("view_item", {});
  page.tracker.consent(false);
  page.tracker.init({ apiKey: "key" });
  page.tracker.consent(true);
  hold(
    createStorefrontEvent({
      name: "page_view",
      properties: {},
      page: { page_location: window.location.href },
      context: { shop_domain: window.location.hostname },
    }),
    "sdk",
  );
  page.tracker.track("add_to_cart", {});
  await settle();
  page.tracker.track("view_cart", {});
  page.tracker.consent(false);
  await settle();

  expect(page.collectorRequests()).toHaveLength(0);
  expect(writeCookie).not.toHaveBeenCalled();
  expect(sessionStorage.length).toBe(0);
});

it.each(["HTTP error", "network error", "invalid JSON"])(
  "keeps sending without a slug after a config %s",
  async (failure) => {
    if (failure === "HTTP error") {
      page.fetch.mockResolvedValueOnce({ ok: false, status: 503 });
    } else if (failure === "network error") {
      page.fetch.mockRejectedValueOnce(new TypeError("fetch failed"));
    } else {
      page.fetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.reject(new SyntaxError("invalid JSON")),
      });
    }

    page.tracker.init({ apiKey: "key" });
    page.tracker.consent(true);
    page.tracker.track("view_item", {});
    await settle();
    page.tracker.init({ apiKey: "key" });
    page.tracker.track("view_cart", {});
    await settle();

    expect(
      page.fetch.mock.calls.filter(([url]) =>
        String(url).includes("/widget/dialog-config"),
      ),
    ).toHaveLength(1);
    expect(page.sentEvents()).toHaveLength(2);
    for (const event of page.sentEvents()) {
      expect(event.data.context).not.toHaveProperty("organization_slug");
    }
  },
);
