// @vitest-environment jsdom
import {
  consent,
  identifiers,
  onVisitorChange,
  waitForVisitorId,
} from "@askdialog/tracker";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createSearchController } from "../search/createSearchController";
import {
  PreparedSearchVisitor,
  prepareSearchVisitor,
} from "../search/prepareSearchVisitor";
import { SearchController } from "../search/types";

vi.mock("@askdialog/tracker", { spy: true });

const visitor = "0192ef0e-5a57-737a-b946-bf82bbcb190e";
const page: Awaited<ReturnType<typeof identifiers>> = { page_view_id: "page" };
const index = "products_fr_be";
const sent: (string | null)[] = [];
let controller: SearchController;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      disconnect = vi.fn();
    },
  );
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
    sent.push(new Headers(init.headers).get("dialog-visitor-id"));
    const hit = {
      index,
      query: "shirt",
      hits: [],
      nbHits: 0,
      page: 0,
      queryID: "qid",
    };

    return Promise.resolve(
      Response.json(
        url.endsWith("/facets") ? { facets: {} } : { results: [hit] },
      ),
    );
  });
  controller = create();
});

const create = (initialVisitor?: PreparedSearchVisitor): SearchController =>
  createSearchController({
    initialVisitor,
    language: "fr",
    country: "BE",
    apiKey: "key",
    config: {},
    facets: true,
    initialSearchState: { [index]: { query: "shirt" } },
    analytics: {
      surface: "search_page",
      trackViewSearchResults: vi.fn(),
      trackSelectSearchResult: vi.fn(),
    },
  });

afterEach(() => {
  controller.dispose();
  sent.length = 0;
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("cancels both pending reads on withdrawal before the first send", async () => {
  const pending = Promise.withResolvers<typeof page>();
  vi.mocked(identifiers)
    .mockResolvedValue(page)
    .mockReturnValueOnce(pending.promise)
    .mockReturnValueOnce(pending.promise);
  controller.search();
  expect(identifiers).toHaveBeenCalledTimes(2);
  expect(onVisitorChange).toHaveBeenCalledOnce();
  consent(false);
  await vi.advanceTimersByTimeAsync(0);
  expect(sent).toEqual([null, null]);
  pending.resolve({ ...page, dialog_visitor_id: visitor });
  await vi.advanceTimersByTimeAsync(0);
  expect(sent).toHaveLength(2);
});

it("clears visible results during typing without interrupting the new query", async () => {
  vi.mocked(identifiers).mockResolvedValue({
    ...page,
    dialog_visitor_id: visitor,
  });
  controller.search();
  await vi.advanceTimersByTimeAsync(0);
  expect(controller.getSnapshot().results.products).toBeDefined();
  controller.setSearchState({ [index]: { query: "s" } });
  controller.setSearchState({ [index]: { query: "sh" } });
  expect(identifiers).toHaveBeenCalledTimes(2);
  consent(false);
  expect(controller.getSnapshot().results.products).toBeUndefined();
  consent(true);
  await vi.advanceTimersByTimeAsync(100);
  expect(sent).toEqual([visitor, visitor, visitor, visitor]);
  expect(identifiers).toHaveBeenCalledTimes(4);
  controller.close();
  consent(false);
  await vi.advanceTimersByTimeAsync(0);
  expect(identifiers).toHaveBeenCalledTimes(4);
});

it.each(["withdrawal", "timeout", "partial"])(
  "bounds anonymous fallback after startup succeeds but header rechecks stall on %s",
  async (change) => {
    controller.dispose();
    vi.mocked(waitForVisitorId).mockResolvedValueOnce(visitor);
    vi.mocked(identifiers).mockImplementation(() => new Promise(() => {}));
    if (change === "partial") {
      vi.mocked(identifiers).mockResolvedValueOnce({
        ...page,
        dialog_visitor_id: visitor,
      });
    }
    controller = create(prepareSearchVisitor("shirt"));
    controller.search();
    await vi.advanceTimersByTimeAsync(12);
    expect(identifiers).toHaveBeenCalledTimes(2);
    if (change === "withdrawal") {
      consent(false);
    }
    await vi.advanceTimersByTimeAsync(20);
    expect(sent).toEqual(
      change === "partial" ? [visitor, null, null] : [null, null],
    );
    await vi.advanceTimersByTimeAsync(1000);
    expect(identifiers).toHaveBeenCalledTimes(change === "withdrawal" ? 4 : 2);
  },
);
