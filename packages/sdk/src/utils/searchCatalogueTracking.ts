// Search's events in the Dialog event catalogue, sent next to the legacy search
// messages: the open, the results seen under the Dialog view rule, the empty
// state included, and each click. A click never counts as a view.
import {
  COMPONENT_OPEN,
  DialogEventComponent,
  DialogEventFeature,
  DialogEventListType,
  PRODUCT_CLICK,
  PRODUCT_LIST_VIEW,
  trackDialogEvent,
} from "../events";
import { createImpressionTracker, ImpressionTracker } from "../impressions";
import { SearchProductHit, SearchResult } from "../types/search";
import { SearchResultItem, SearchSurface } from "../types/searchAnalytics";

// `smart_discovery` is retired: it sends no catalogue event.
const SURFACE_COMPONENTS: Partial<Record<SearchSurface, DialogEventComponent>> =
  {
    autocomplete: DialogEventComponent.SearchBar,
    search_page: DialogEventComponent.SearchPage,
    ai_bar: DialogEventComponent.AiBar,
  };

// Never a product id: the impression tracker's id of the empty state.
const EMPTY_STATE_ID = "";

export interface SearchCatalogueTracking {
  open(): void;
  /** Start a new view context for each new products result. */
  onResponse(result: SearchResult<SearchProductHit>): void;
  observeResult(element: Element, item: SearchResultItem): void;
  /** Watch the no-results element; it counts only while the result is empty. */
  observeEmptyState(element: Element): void;
  select(result: SearchResult<SearchProductHit>, item: SearchResultItem): void;
  close(mode?: "discard"): void;
}

/** Undefined for a surface that sends no catalogue event, and outside the browser. */
export function createSearchCatalogueTracking(
  surface: SearchSurface,
): SearchCatalogueTracking | undefined {
  const component = SURFACE_COMPONENTS[surface];
  // The catalogue lives on the page's `window.dialogDataLayer`.
  if (component === undefined || typeof window === "undefined") {
    return undefined;
  }
  const location = { feature: DialogEventFeature.Search, component };
  let queryId: string | undefined;
  let identity: { ranking_id?: string; search_turn_id?: string } = {};
  let empty = false;
  // One-based rank of each product seen in the current result.
  const ranks = new Map<string, number>();
  let views: ImpressionTracker | undefined;

  // Created at the first element watched: the tracker needs the browser.
  const tracker = (): ImpressionTracker => {
    views ??= createImpressionTracker({
      onImpressions(ids) {
        if (queryId === undefined) {
          return;
        }
        trackDialogEvent(PRODUCT_LIST_VIEW, {
          ...location,
          list_type: DialogEventListType.SearchResults,
          query_id: queryId,
          ...identity,
          items: ids.flatMap((id) => {
            const index = ranks.get(id);

            return index === undefined ? [] : [{ item_id: id, index }];
          }),
        });
      },
    });

    return views;
  };

  return {
    open() {
      trackDialogEvent(COMPONENT_OPEN, location);
    },
    onResponse(result) {
      // Send the previous result's views before replacing its context.
      views?.reset();
      ranks.clear();
      queryId = result.queryID;
      identity = searchIdentity(result);
      empty = result.nbHits === 0;
    },
    observeResult(element, item) {
      if (queryId === undefined) {
        return;
      }
      if (!ranks.has(item.product_id)) {
        ranks.set(item.product_id, item.position);
      }
      tracker().observe(element, item.product_id);
    },
    observeEmptyState(element) {
      if (queryId !== undefined && empty) {
        tracker().observe(element, EMPTY_STATE_ID);
      }
    },
    select(result, item) {
      trackDialogEvent(PRODUCT_CLICK, {
        ...location,
        list_type: DialogEventListType.SearchResults,
        query_id: result.queryID,
        ...searchIdentity(result),
        items: [{ item_id: item.product_id, index: item.position }],
      });
    },
    close(mode) {
      if (mode === "discard") {
        queryId = undefined;
      }
      views?.disconnect();
      views = undefined;
      queryId = undefined;
    },
  };
}

// Omit absent fields so legacy catalogue payloads keep their shape.
const searchIdentity = (result: SearchResult) => ({
  ...(result.ranking_id === undefined ? {} : { ranking_id: result.ranking_id }),
  ...(result.search_turn_id === undefined
    ? {}
    : { search_turn_id: result.search_turn_id }),
});
