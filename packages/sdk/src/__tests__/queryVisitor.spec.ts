// @vitest-environment jsdom
import { identifiers } from "@askdialog/tracker";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createSearchController } from "../search/createSearchController";
import { SearchController, SearchControllerOptions } from "../search/types";

vi.mock("@askdialog/tracker", () => ({ identifiers: vi.fn() }));

const visitor = "0192ef0e-5a57-737a-b946-bf82bbcb190e";
const replacement = "0192ef0e-5a57-737a-b946-bf82bbcb190f";
const page = { page_view_id: "page" };
const index = "products_fr_be";
const query = "shirt";
const sent: { route: string; id?: string }[] = [];
const settle = () => vi.advanceTimersByTimeAsync(0);
let controller: SearchController;
let fail = false;
const setVisitor = (id?: string) =>
  vi.mocked(identifiers).mockResolvedValue({ ...page, dialog_visitor_id: id });

const start = (options: Partial<SearchControllerOptions> = {}) => {
  controller = createSearchController({
    language: "fr",
    country: "BE",
    apiKey: "key",
    config: {},
    facets: true,
    sections: [{ index: "query_suggestions" }],
    initialSearchState: { [index]: { query } },
    analytics: {
      surface: "search_page",
      trackViewSearchResults: vi.fn(),
      trackSelectSearchResult: vi.fn(),
    },
    ...options,
  });
  controller.search();
};

beforeEach(() => {
  vi.useFakeTimers();
  setVisitor();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      disconnect(): void {}
    },
  );
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
    const route = url.endsWith("/facets") ? "counts" : "products";
    sent.push({
      route,
      id: new Headers(init.headers).get("dialog-visitor-id") ?? undefined,
    });
    if (fail && route === "products") {
      return Promise.reject(new Error("offline"));
    }
    const hit = { index, query, hits: [], nbHits: 0, page: 0, queryID: "qid" };
    const result =
      route === "counts"
        ? { facets: { color: { red: 2 } } }
        : { results: [hit] };

    return Promise.resolve(Response.json(result));
  });
});

afterEach(() => {
  controller.dispose();
  sent.length = 0;
  fail = false;
  vi.resetAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("keeps late counts anonymous until the shopper changes the query and types it again", async () => {
  // The storefront client can be loaded separately from the controller.
  vi.resetModules();
  const { searchLexical } = await import("../services/search");
  const config = Promise.withResolvers<Response>();
  const network = fetch;
  vi.stubGlobal("fetch", (url: string, init: RequestInit) =>
    url.includes("/lexical")
      ? network(url, init)
      : config.promise.then((response) => response.clone()),
  );
  start({
    config: undefined,
    transport: (request, options) => searchLexical("key", request, options),
  });
  await settle();
  expect(sent).toEqual([{ route: "products" }]);

  setVisitor(visitor);
  config.resolve(Response.json({ filterableAttributes: [] }));
  await settle();
  expect(sent).toEqual([{ route: "products" }, { route: "counts" }]);

  expect(controller.getSnapshot().results.facets).toBeDefined();
  const counts = Promise.withResolvers<typeof page>();
  vi.mocked(identifiers).mockReturnValueOnce(counts.promise);
  controller.setSearchState({ [index]: { query: "shoes" } });
  controller.setSearchState({ [index]: { query } });
  await vi.advanceTimersByTimeAsync(100);
  expect(sent[2]).toEqual({ route: "products", id: visitor });
  expect(controller.getSnapshot().results.facets).toBeUndefined();

  const identity = { ...page, dialog_visitor_id: visitor };
  counts.resolve(identity);
  await settle();
  expect(sent[3]).toEqual({ route: "counts", id: visitor });
});

it.each(["invalid", "unavailable"])(
  "stays anonymous if counts send first with an %s tracker ID",
  async (state) => {
    setVisitor(visitor);
    if (state === "invalid") {
      vi.mocked(identifiers).mockResolvedValueOnce({
        ...page,
        dialog_visitor_id: "bad",
      });
    } else {
      vi.mocked(identifiers).mockRejectedValueOnce(new Error("blocked"));
    }
    start();
    await settle();
    expect(sent).toEqual([{ route: "counts" }, { route: "products" }]);
  },
);

it("keeps a failed anonymous search anonymous on retry, sorting, filters and pagination", async () => {
  fail = true;
  start();
  await settle();
  fail = false;
  setVisitor(visitor);
  controller.retry();
  await settle();
  const filters = {
    numericFilters: [],
    facetFilters: [[{ attribute: "color", value: "red" }]],
  };
  controller.setSearchState({ [index]: { query, filters } });
  await settle();
  controller.setSearchState({ [index]: { query, filters, sort: "price_asc" } });
  await settle();
  controller.setSearchState({
    [index]: { query, filters, sort: "price_asc", page: 1 },
  });
  await settle();

  expect(sent).toHaveLength(7);
  expect(sent.every(({ id }) => id === undefined)).toBe(true);
});

it.each([undefined, replacement])(
  "drops a previous visitor when the tracker now returns %s",
  async (next) => {
    setVisitor(visitor);
    start();
    await settle();
    setVisitor(next);
    controller.search();
    await settle();
    setVisitor(visitor);
    controller.search();
    await settle();
    const ids = sent.map(({ id }) => id);
    expect(ids).toEqual([visitor, visitor, undefined, undefined]);
  },
);

it("drops both pending sends as soon as the query becomes obsolete", async () => {
  const pending = Promise.withResolvers<typeof page>();
  vi.mocked(identifiers).mockReturnValue(pending.promise);
  start();
  controller.setSearchState({ [index]: { query: "shoes" } });
  pending.resolve(page);
  await settle();
  expect(sent).toEqual([]);
  controller.search();
  controller.dispose();
  await settle();
  expect(sent).toEqual([]);
});

it("does not start products if the counts transport disposes the controller", async () => {
  start({
    facetsTransport: async () => {
      controller.dispose();

      return { facets: {}, nbHits: 0 };
    },
  });
  await settle();
  expect(sent).toEqual([]);
});
