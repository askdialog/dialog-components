// @vitest-environment jsdom
import { consent, identifiers, init } from "@askdialog/tracker";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { connectInfiniteHits } from "../search/connectInfiniteHits";
import { createSearchController } from "../search/createSearchController";
import { SearchController } from "../search/types";

const index = "products_fr_be";
const query = "shirt";
const visitor = "0192ef0e-5a57-737a-b946-bf82bbcb190e";
const replacement = "0192ef0e-5a57-737a-b946-bf82bbcb190f";
const assign = (id: string): void => {
  document.cookie = `_dialog_visitor_id=${id}; path=/`;
};
const settle = () => vi.advanceTimersByTimeAsync(0);
const trackViewSearchResults = vi.fn();
const trackOpenedSearch = vi.fn();
let controller: SearchController;
const sent: {
  id: string | null;
  signal: AbortSignal | undefined;
  answer: (name: string, page?: number) => void;
}[] = [];

beforeEach(async () => {
  vi.useFakeTimers();
  Reflect.set(window, "dialogDataLayer", []);
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(
        private report: (entries: Partial<IntersectionObserverEntry>[]) => void,
      ) {}
      observe = (target: Element) =>
        this.report([{ target, intersectionRatio: 1 }]);
      disconnect = vi.fn();
    },
  );
  vi.stubGlobal("fetch", (url: string, request: RequestInit) => {
    const counts = url.endsWith("/facets");
    const { promise, resolve } = Promise.withResolvers<Response>();
    sent.push({
      id: new Headers(request.headers).get("dialog-visitor-id"),
      signal: request.signal ?? undefined,
      answer: (name, page = 0) => {
        const products = {
          index,
          page,
          query,
          queryID: name,
          nbPages: 4,
          hitsPerPage: 1,
          hits: [{ objectID: name, _display: { title: name, lines: [] } }],
          nbHits: 4,
        };
        resolve(
          Response.json(
            counts
              ? { facets: { color: { [name]: 1 } } }
              : { results: [products] },
          ),
        );
      },
    });

    return promise;
  });
  init({ apiKey: "key", pageViews: false });
  consent(true);
  await identifiers();
  assign(visitor);
  vi.resetModules();
  const { searchLexical } = await import("../services/search");
  controller = createSearchController({
    language: "fr",
    country: "BE",
    apiKey: "key",
    config: {},
    facets: true,
    transport: (request, options) => searchLexical("key", request, options),
    initialSearchState: { [index]: { query } },
    analytics: {
      surface: "search_page",
      trackOpenedSearch,
      trackViewSearchResults,
      trackSelectSearchResult: vi.fn(),
    },
  });
});

afterEach(() => {
  controller.dispose();
  consent(false);
  sent.length = 0;
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it.each([
  ["withdrawal", "products"],
  ["withdrawal", "counts"],
  ["replacement", "products"],
  ["replacement", "counts"],
])(
  "discards the previous visitor on %s with %s first",
  async (change, first) => {
    controller.open();
    controller.search();
    await settle();
    expect(sent.map(({ id }) => id)).toEqual([visitor, visitor]);
    const early = first === "counts" ? 0 : 1;
    sent[early].answer("old");
    await settle();
    if (change === "withdrawal") {
      consent(false);
    } else {
      assign(replacement);
      await identifiers();
    }
    expect(sent[1 - early].signal?.aborted).toBe(true);
    expect(controller.getSnapshot().results.products).toBeUndefined();
    expect(controller.getSnapshot().results.facets).toBeUndefined();
    consent(true);
    await settle();
    expect(sent.slice(2).map(({ id }) => id)).toEqual([null, null]);
    sent[2].answer("main");
    sent[3].answer("main");
    await settle();
    sent[1 - early].answer("stale");
    await settle();
    const { results } = controller.getSnapshot();
    expect(results.products?.queryID).toBe("main");
    expect(results.facets).toEqual({ color: { main: 1 } });
    expect(trackOpenedSearch).toHaveBeenCalledOnce();
    expect(trackViewSearchResults).not.toHaveBeenCalled();

    assign(replacement);
    controller.setSearchState({ [index]: { query: "shoes" } });
    await vi.advanceTimersByTimeAsync(100);
    expect(sent.slice(4).map(({ id }) => id)).toEqual([
      replacement,
      replacement,
    ]);
  },
);

it("forgets every accumulated page and cached count on replacement during pagination", async () => {
  const hits = connectInfiniteHits(controller);
  const pages = () => hits.getRenderState().hits.map(({ hit }) => hit.objectID);
  controller.search();
  await settle();
  sent[0].answer("old");
  sent[1].answer("first");
  await settle();
  hits.showMore();
  await settle();
  sent[2].answer("second", 1);
  await settle();
  expect(pages()).toEqual(["first", "second"]);

  assign(replacement);
  hits.showMore();
  await settle();
  expect(pages()).toEqual([]);
  expect(hits.getRenderState().nbHits).toBeUndefined();
  expect(controller.getSnapshot().results.facets).toBeUndefined();
  expect(sent.slice(3).map(({ id }) => id)).toEqual([null, null]);
  sent[3].answer("main");
  sent[4].answer("third", 2);
  await settle();
  expect(pages()).toEqual(["third"]);
  expect(controller.getSnapshot().results.facets).toEqual({
    color: { main: 1 },
  });
  hits.dispose();
});

it("discards pending views on replacement but flushes the new result on close", async () => {
  const view = async (position: number, name: string) => {
    await settle();
    sent[position].answer(name);
    await settle();
    controller.observeHit(document.createElement("div"), 0);
    await vi.advanceTimersByTimeAsync(1000);
  };
  controller.search();
  await view(1, "old");
  assign(replacement);
  await identifiers();
  await view(3, "main");
  controller.close();
  expect(trackViewSearchResults).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ query_id: "main" }),
  );
  expect(Reflect.get(window, "dialogDataLayer")).toMatchObject([
    { event: "dialog_product_list_view", query_id: "main" },
  ]);
});
