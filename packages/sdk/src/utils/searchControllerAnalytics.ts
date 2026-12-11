import { SearchProductHit, SearchResult } from "../types/search";
import {
  SearchAnalyticsEnvelope,
  SearchResultItem,
} from "../types/searchAnalytics";
import { SearchControllerAnalytics } from "../types/searchController";
import { createSearchCatalogueTracking } from "./searchCatalogueTracking";
import {
  createSearchImpressionTracker,
  SearchImpressionTracker,
} from "./searchImpressions";

/** Internal binding for search impressions and selections. */
export interface ControllerAnalyticsBinding {
  open(): void;
  onResponse(result: SearchResult<SearchProductHit>): void;
  observeResult(
    element: Element,
    result: SearchResult<SearchProductHit>,
    index: number,
  ): void;
  observeEmptyState(element: Element): void;
  select(
    result: SearchResult<SearchProductHit>,
    index: number,
    addToCart?: boolean,
  ): void;
  close(): void;
  dispose(): void;
}

const resultItem = (
  result: SearchResult<SearchProductHit>,
  index: number,
): SearchResultItem => ({
  // `objectID` is the variant id; analytics count products.
  product_id: String(result.hits[index].id),
  // One-based position across all pages.
  position: result.page * result.hitsPerPage + index + 1,
});

export function createControllerAnalytics(
  analytics: SearchControllerAnalytics,
): ControllerAnalyticsBinding {
  let impressions: SearchImpressionTracker | undefined;
  let envelope: SearchAnalyticsEnvelope | undefined;
  const catalogue = createSearchCatalogueTracking(analytics.surface);
  // Tells a bridge translating the legacy messages that the catalogue has them already.
  const marker = catalogue === undefined ? {} : { catalogue_tracked: true };

  // Defer browser-dependent tracking until a response arrives.
  const tracker = (): SearchImpressionTracker => {
    impressions ??= createSearchImpressionTracker({
      emit: analytics.trackViewSearchResults,
    });

    return impressions;
  };

  return {
    open() {
      analytics.trackOpenedSearch?.({
        surface: analytics.surface,
        search_type: "lexical",
        ...marker,
      });
      catalogue?.open();
    },
    onResponse(result) {
      envelope = {
        query_id: result.queryID,
        index: result.index,
        surface: analytics.surface,

        search_type: "lexical",
        // Convert the API page to one-based analytics numbering.
        page: result.page + 1,
        total_hits: result.nbHits,
        query_length: [...result.query].length,
        ...marker,
      };
      tracker().setContext(envelope);
      catalogue?.onResponse(result);
      if (result.nbHits === 0) {
        // Legacy: empty results emit at once, the catalogue waits for `observeEmptyState`.
        analytics.trackViewSearchResults({ ...envelope, items: [] });
      }
    },
    observeResult(element, result, index) {
      const item = resultItem(result, index);
      tracker().observe(element, item);
      catalogue?.observeResult(element, item);
    },
    observeEmptyState(element) {
      catalogue?.observeEmptyState(element);
    },
    select(result, index, addToCart) {
      if (envelope === undefined) {
        return;
      }
      const item = resultItem(result, index);
      if (addToCart !== true) {
        catalogue?.select(result, item);
      }
      // Legacy: count the impression before recording the selection.
      tracker().forceImpression(item);
      analytics.trackSelectSearchResult({ ...envelope, items: [item] });
    },
    close() {
      // Emit qualified impressions, drop the rest; the next response starts a new tracker.
      impressions?.disconnect();
      impressions = undefined;
      envelope = undefined;
      catalogue?.close();
    },
    dispose() {
      impressions?.disconnect();
      catalogue?.close();
    },
  };
}
