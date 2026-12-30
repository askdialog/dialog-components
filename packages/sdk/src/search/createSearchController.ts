import { searchIndexName } from "../services/search";
import { SearchStatus } from "../types/searchController";
import { createSearchDraft } from "./createSearchDraft";
import { createHitTracking } from "./hitTracking";
import { createListeners } from "./listeners";
import { createMerchantContext } from "./merchantConfig";
import { searchModeSetup } from "./searchMode";
import { createSearchRouter } from "./searchRouter";
import { createSearchRunner } from "./searchRunner";
import { nextSearchState, readIndexState, withIndexState } from "./searchState";
import {
  SearchController,
  SearchControllerOptions,
  SearchResults,
  SearchSnapshot,
  SearchState,
} from "./types";

export type BoundController = SearchController & { resumeOpen?(): void };

const IDLE: SearchResults = { status: SearchStatus.IDLE };

/** Hold the search state, the results and the context; send a request on each change. */
export function createSearchController(
  controllerOptions: SearchControllerOptions,
): SearchController {
  const {
    language,
    country,
    analytics,
    navigate,
    initialSearchState = {},
    debounceMs = 100,
    hitsPerPage = 12,
  } = controllerOptions;
  const indexName = searchIndexName("products", language, country);
  const merchant = createMerchantContext(controllerOptions);
  const listeners = createListeners<SearchSnapshot>();
  const router = createSearchRouter(controllerOptions, indexName, (restore) => {
    update({ searchState: restore(snapshot.searchState) });
    controller.search();
  });
  let snapshot: SearchSnapshot = {
    searchState: withIndexState(router.restore(initialSearchState), indexName),
    results: IDLE,
    context: { ...merchant.context, surface: analytics.surface },
  };
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;

  const update = (patch: Partial<SearchSnapshot>): void => {
    snapshot = { ...snapshot, ...patch };
    listeners.notify(snapshot);
  };

  const hitTracking = createHitTracking({
    analytics,
    navigate,
    storefrontRoot: merchant.context.storefrontRoot,
    products: () => snapshot.results.products,
  });

  const runner = createSearchRunner({
    ...searchModeSetup(controllerOptions),
    requestConfig: { indexName, language, country, hitsPerPage },
    filterableAttributes: () => snapshot.context.filterableAttributes,
    countsReady: merchant.known,
    onVisitorChange: () => hitTracking.close("discard"),
    onResults: (next) => {
      const results = next(snapshot.results);
      if (
        results.products !== undefined &&
        results.products !== snapshot.results.products
      ) {
        hitTracking.onProducts(results.products);
      }
      update({ results });
    },
  });

  // The merchant config loads at the first open or search; once it settles, the
  // refinements the last request dropped as unknown and its counts are sent.
  const loadConfig = (): void => {
    merchant.load((loaded) => {
      if (!disposed) {
        update({
          context: { ...snapshot.context, ...loaded },
          searchState: router.declare(snapshot.searchState, loaded),
        });
        runner.refresh();
      }
    });
  };

  const cancel = (nextQuery?: string): void => {
    clearTimeout(debounceTimer);
    debounceTimer = undefined;
    runner.cancel(nextQuery);
  };

  const send = (): void => {
    debounceTimer = undefined;
    loadConfig();
    router.write(snapshot.searchState);
    void runner.run(readIndexState(snapshot.searchState, indexName));
  };

  const resumeOpen = (): void => {
    if (disposed) return;
    loadConfig();
    const { status } = snapshot.results;
    const waiting =
      status !== SearchStatus.IDLE && status !== SearchStatus.ERROR;
    const query = readIndexState(snapshot.searchState, indexName).query;
    if (waiting || debounceTimer !== undefined || query !== "") {
      return;
    }
    send();
  };

  const controller: BoundController = {
    resumeOpen,
    getSnapshot: () => snapshot,
    subscribe: listeners.subscribe,

    setSearchState(updater) {
      if (disposed) return;
      const { searchState, change } = nextSearchState(
        snapshot.searchState,
        updater,
        indexName,
      );
      update({ searchState });
      // A subscriber can dispose the controller while notified.
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (disposed) {
        return;
      }
      if (change === "query") {
        loadConfig();
        cancel(readIndexState(searchState, indexName).query);
        debounceTimer = setTimeout(send, debounceMs);
      } else if (change === "other") {
        cancel();
        send();
      }
    },

    search() {
      if (disposed) return;
      cancel();
      send();
    },

    open() {
      if (disposed) return;
      hitTracking.open();
      resumeOpen();
    },

    close() {
      if (disposed) return;
      cancel();
      runner.stop();
      hitTracking.close();
      const searchState: SearchState = {
        ...snapshot.searchState,
        [indexName]: { query: "", page: 0 },
      };
      update({ searchState, results: IDLE });
      router.write(searchState);
    },

    retry() {
      const failed = runner.failed();
      if (disposed || failed === undefined) {
        return;
      }
      void runner.run(failed);
    },

    observeHit: hitTracking.observeHit,
    observeEmptyState: hitTracking.observeEmptyState,
    selectHit: hitTracking.selectHit,
    productUrl: hitTracking.productUrl,

    createDraft: () => createSearchDraft(controller),

    dispose() {
      disposed = true;
      cancel();
      runner.stop();
      router.stop();
      listeners.clear();
      hitTracking.dispose();
    },
  };

  return controller;
}
