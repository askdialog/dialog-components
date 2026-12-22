import { afterEach, expect, expectTypeOf, it, vi } from "vitest";
import {
  DialogEventComponent,
  DialogEventFeature,
  DialogEventListType,
  PRODUCT_ADD,
  PRODUCT_CLICK,
  PRODUCT_LIST_VIEW,
  ProductListProperties,
  trackDialogEvent,
} from "../events";
import { searchAi } from "../services/aiSearch";
import type { AiSearchRequest } from "../types/aiSearch";
import type { SearchProductHit, SearchResult } from "../types/search";
import { createSearchCatalogueTracking } from "../utils/searchCatalogueTracking";

const identity = { ranking_id: "ranking-1", search_turn_id: "turn-1" };
const location = {
  feature: DialogEventFeature.Search,
  component: DialogEventComponent.AiBar,
  list_type: DialogEventListType.SearchResults,
  query_id: "query-1",
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("preserves optional server identity on product events, including empty views", () => {
  vi.stubGlobal("window", {});
  const properties = {
    ...location,
    ...identity,
    items: [{ item_id: "101" }] as [{ item_id: string }],
  };
  trackDialogEvent(PRODUCT_LIST_VIEW, { ...properties, items: [] });
  trackDialogEvent(PRODUCT_CLICK, properties);
  trackDialogEvent(PRODUCT_ADD, properties);
  trackDialogEvent(PRODUCT_LIST_VIEW, { ...location, items: [] });
  expect(Reflect.get(window, "dialogDataLayer")).toEqual([
    { event: PRODUCT_LIST_VIEW, ...properties, items: [] },
    { event: PRODUCT_CLICK, ...properties },
    { event: PRODUCT_ADD, ...properties },
    { event: PRODUCT_LIST_VIEW, ...location, items: [] },
  ]);
});

it("restricts turn and ranking identity to search result lists", () => {
  type Invalid = {
    list_type: "recommendation" | "comparison" | "cross_sell";
    message_id: string;
    ranking_id: string;
    search_turn_id: string;
  };
  expectTypeOf<Invalid>().not.toMatchTypeOf<ProductListProperties>();
});

it("passes continuation identity and starts repeated explicit requests without it", async () => {
  const result = { queryID: "query-1", ...identity };
  const fetch = vi
    .fn()
    .mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ results: [result] }))),
    );
  vi.stubGlobal("fetch", fetch);
  const request: AiSearchRequest = {
    requests: [{ indexName: "products_fr_be", query: "robe rouge" }],
  };
  const response = await searchAi("key", request);
  expect(response.results[0]).toEqual(result);
  await searchAi("key", {
    ...request,
    search_turn_id: response.results[0].search_turn_id,
  });
  await searchAi("key", request);
  expect(fetch.mock.calls.map(([, init]) => JSON.parse(init.body))).toEqual([
    request,
    { ...request, search_turn_id: "turn-1" },
    request,
  ]);
});

it.each([false, true])(
  "keeps response identity on visible lists (empty: %s) and clicks",
  (empty) => {
    vi.useFakeTimers();
    let observe: IntersectionObserverCallback = () => undefined;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: IntersectionObserverCallback) {
          observe = callback;
        }
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
    vi.stubGlobal("window", {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    const tracking = createSearchCatalogueTracking("ai_bar");
    expect(tracking).toBeDefined();
    if (tracking === undefined) {
      throw new Error("Missing browser tracker");
    }
    const result = {
      queryID: "query-1",
      nbHits: empty ? 0 : 1,
      ...identity,
    } as SearchResult<SearchProductHit>;
    const item = { product_id: "101", position: 1 };
    tracking.onResponse(result);
    const target = {} as Element;
    if (empty) {
      tracking.observeEmptyState(target);
    } else {
      tracking.observeResult(target, item);
    }
    observe(
      [{ target, intersectionRatio: 0.5 } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    );
    vi.advanceTimersByTime(1000);
    // Replacing a response flushes the old identity before installing the new one.
    tracking.onResponse({
      ...result,
      queryID: "query-2",
      search_turn_id: "turn-2",
    });
    tracking.select(result, item);
    expect(Reflect.get(window, "dialogDataLayer")).toEqual([
      {
        event: PRODUCT_LIST_VIEW,
        ...location,
        ...identity,
        items: empty ? [] : [{ item_id: "101", index: 1 }],
      },
      {
        event: PRODUCT_CLICK,
        ...location,
        ...identity,
        items: [{ item_id: "101", index: 1 }],
      },
    ]);
    tracking.close();
  },
);
