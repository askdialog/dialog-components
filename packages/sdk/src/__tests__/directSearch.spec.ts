// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  createSearchController,
  loadMerchantConfig,
  prepareSearchVisitor,
  type SearchController,
  type SearchControllerOptions,
} from "../search";
import { searchLexical } from "../services/search";

const visitorId = "0192ef0e-5a57-737a-b946-bf82bbcb190e";
const index = "products_fr_be";
const query = "shirt";
const color = { key: "color", type: "keyword", label: "Color", values: [] };
const config = { filterableAttributes: [color] };
const ids = {
  dialog_visitor_id: visitorId,
  page_view_id: "page",
  dialog_session_id: "session",
  window_id: "window",
};
const listeners = new Set<() => void>();
let state: "pending" | "ready" | "unavailable";
const change = (next: typeof state): void => {
  state = next;
  listeners.forEach((listener) => listener());
};
const page = { page_view_id: "page" };
const identifiers = vi.fn(async () => (state === "ready" ? ids : page));
const sent: { route: string; time: number; headers: Headers; body: string }[] =
  [];
let controller: SearchController;
let key = 0;
const start = (options: Partial<SearchControllerOptions> = {}) => {
  controller = createSearchController({
    language: "fr",
    country: "BE",
    apiKey: String(key),
    facets: true,
    routing: true,
    config: { searchConfig: { filterableAttributes: [] } },
    initialVisitor: options.initialVisitor ?? prepareSearchVisitor(query),
    analytics: {
      surface: "search_page",
      trackViewSearchResults: vi.fn(),
      trackSelectSearchResult: vi.fn(),
    },
    ...options,
  });
  controller.search();
};
const headers = () =>
  sent.map((request) => request.headers.get("dialog-visitor-id"));
const clock = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
beforeEach(() => {
  vi.useFakeTimers();
  key++;
  state = "pending";
  history.replaceState(null, "", "/search?q=shirt");
  class Observer {
    disconnect(): void {}
  }
  vi.stubGlobal("IntersectionObserver", Observer);
  vi.stubGlobal("__dialogTracker", {
    api: { identifiers },
    readiness: {
      current: () => state,
      subscribe: (listener: () => void) => {
        listeners.add(listener);

        return () => listeners.delete(listener);
      },
    },
  });
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
    if (url.includes("config")) {
      return new Promise<Response>((resolve) =>
        setTimeout(() => resolve(Response.json(config)), 80),
      );
    }
    const route = url.endsWith("/facets") ? "counts" : "products";
    sent.push({
      route,
      time: performance.now(),
      headers: new Headers(init.headers),
      body: String(init.body),
    });
    const hit = { index, query, hits: [], nbHits: 0, page: 0, queryID: "qid" };

    return Promise.resolve(Response.json({ facets: {}, results: [hit] }));
  });
});
afterEach(() => {
  controller.dispose();
  listeners.clear();
  sent.length = 0;
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("starts the config concurrently, sends products on readiness and defers only counts", async () => {
  start({ config: undefined, transport: searchLexical.bind(null, "key") });
  await clock(20);
  expect(sent).toHaveLength(0);
  change("ready");
  await clock();
  expect(controller.getSnapshot().results.products?.queryID).toBe("qid");
  const lateRead = Promise.withResolvers<typeof ids>();
  identifiers.mockReturnValueOnce(lateRead.promise);
  await clock(65);
  lateRead.resolve(ids);
  await clock();
  expect(sent.map(({ route, time }) => [route, time])).toEqual([
    ["products", 20],
    ["counts", 85],
  ]);
  expect(headers()).toEqual([visitorId, visitorId]);
});

it.each([20, 40])(
  "keeps the original deadline if consent arrives at %i ms before a slow filter config",
  async (delay) => {
    window.history.replaceState(null, "", "/search?q=shirt&f.color=blue");
    const initialVisitor = prepareSearchVisitor(query);
    const loading = loadMerchantConfig(String(key), "fr");
    await clock(delay);
    change("ready");
    await clock(80 - delay);
    start({ initialVisitor, config: await loading });
    await clock();
    const expected = delay < 32 ? visitorId : null;
    expect(headers()).toEqual([expected, expected]);
    for (const request of sent) {
      expect(request.time).toBe(80);
      expect(request.body).toContain("blue");
      expect(request.headers.get("dialog-page-view-id")).toBe("page");
      expect(request.headers.get("dialog-session-id")).toBe("session");
      expect(request.headers.get("dialog-window-id")).toBe("window");
    }
  },
);

it("waits at most once and keeps the anonymous decision through pagination", async () => {
  start();
  await clock(31);
  expect(sent).toHaveLength(0);
  await clock(1);
  expect(headers()).toEqual([null, null]);
  change("ready");
  controller.setSearchState({ [index]: { query, page: 1 } });
  await clock();
  expect(headers()).toEqual([null, null, null]);
});

it("includes a stalled header recheck in the original budget", async () => {
  start();
  await clock(21);
  identifiers
    .mockResolvedValueOnce(ids)
    .mockImplementation(() => new Promise(() => {}));
  change("ready");
  await clock(11);
  expect(headers()).toEqual([null, null]);
});

it("rechecks consent after readiness and before requests", async () => {
  change("ready");
  const initialVisitor = prepareSearchVisitor(query);
  await initialVisitor.ready;
  change("unavailable");
  start({ initialVisitor });
  await clock();
  expect(headers()).toEqual([null, null]);
});

it.each(["replace", "dispose"])(
  "cancels a waiting direct link on %s",
  async (action) => {
    start({ debounceMs: 5 });
    if (action === "replace") {
      controller.setSearchState({ [index]: { query: "shoes" } });
    } else {
      controller.dispose();
    }
    expect(listeners.size).toBe(0);
    await clock(5);
    change("ready");
    await clock(50);
    expect(sent).toHaveLength(action === "replace" ? 2 : 0);
    for (const request of sent) {
      expect(request.time).toBe(5);
      expect(request.body).toContain("shoes");
    }
  },
);
