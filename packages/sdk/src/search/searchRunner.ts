import {
  createQueryVisitor,
  initialRequestContext,
} from "../services/queryVisitor";
import { SearchFacetCounts, SearchOptions } from "../types/search";
import { SearchStatus } from "../types/searchController";
import {
  buildSearchRequest,
  readSearchResults,
  requestedSections,
} from "../utils/searchRequests";
import { ProductsQuery, productsQuery } from "../utils/searchFilters";
import {
  countedAttributes,
  createFacetCounts,
  withCounts,
} from "./facetCounts";
import { SearchModeSetup } from "./searchMode";
import { ReadIndexState } from "./searchState";
import { FilterableAttribute, SearchResults } from "./types";

interface SearchRunnerOptions extends SearchModeSetup {
  requestConfig: Parameters<typeof buildSearchRequest>[2];
  filterableAttributes: () => readonly FilterableAttribute[];
  /** Until attributes are known, only products are sent. */
  countsReady: () => boolean;
  onResults: (update: (results: SearchResults) => SearchResults) => void;
}

const ignoreError = (error: unknown, superseded: boolean): boolean =>
  superseded || (error instanceof DOMException && error.name === "AbortError");

export const createSearchRunner = ({
  transport,
  initialVisitor,
  requestConfig,
  sections,
  filterableAttributes,
  countsReady,
  facetsTransport,
  minQueryLength,
  mode,
  onResults,
}: SearchRunnerOptions): {
  run: (entry: ReadIndexState) => Promise<void>;
  /** Abort the products request; counts on their way go on, unless the next search asks others. */
  cancel: (nextQuery?: string) => void;
  /** Abort both requests and forget the counts. */
  stop: () => void;
  /** Send deferred counts or reapply refinements after config loads. */
  refresh: () => void;
  failed: () => ReadIndexState | undefined;
} => {
  let abortController: AbortController | undefined;
  let requestId = 0;
  let failed: ReadIndexState | undefined;
  let last: ReadIndexState | undefined;
  let counts: SearchFacetCounts | undefined;
  let visitor: ReturnType<typeof createQueryVisitor> | undefined;
  const facetCounts =
    facetsTransport === undefined
      ? undefined
      : createFacetCounts({
          transport: facetsTransport,
          indexName: requestConfig.indexName,
          attributes: () => countedAttributes(filterableAttributes()),
          onCounts: (next) => {
            counts = next;
            onResults((results) => withCounts(results, counts));
          },
        });

  const queryOf = (entry: ReadIndexState) =>
    productsQuery(
      {
        ...entry,
        query: entry.query.trim(),
        sort: mode === "lexical" ? entry.sort : undefined,
      },
      filterableAttributes(),
    );

  const prepareQuery = (
    products: ProductsQuery,
    initial?: { visitorId: string | null; deadline: number },
  ): SearchOptions => {
    if (mode === "ai") {
      return {};
    }
    visitor ??= createQueryVisitor(products.query, initial?.visitorId);
    const requestContext = initialRequestContext(
      visitor.context,
      initial?.deadline,
    );
    if (countsReady()) {
      facetCounts?.request(products, requestContext);
    }

    return { requestContext };
  };

  const forgetQuery = (): void => {
    initialVisitor?.cancel();
    initialVisitor = undefined;
    facetCounts?.stop();
    counts = undefined;
    visitor = undefined;
  };

  const cancel = (nextQuery?: string): void => {
    if (
      nextQuery !== undefined &&
      nextQuery.trim() !== (visitor?.query ?? initialVisitor?.query)
    ) {
      forgetQuery();
    }
    requestId += 1;
    failed = undefined;
    last = undefined;
    abortController?.abort();
    abortController = undefined;
  };

  const stop = (): void => {
    cancel();
    forgetQuery();
  };

  const run = async (entry: ReadIndexState): Promise<void> => {
    cancel(entry.query);
    const query = entry.query.trim();
    if ([...query].length < minQueryLength) {
      stop();
      onResults(() => ({ status: SearchStatus.IDLE }));

      return;
    }
    const id = requestId;
    const requested = requestedSections(query, sections);
    onResults((results) => ({ ...results, status: SearchStatus.LOADING }));
    const initial =
      initialVisitor === undefined ? undefined : await initialVisitor.ready;
    if (id !== requestId) {
      return;
    }
    initialVisitor = undefined;
    const controller = new AbortController();
    abortController = controller;
    last = entry;
    const products = queryOf(entry);
    const request = buildSearchRequest(products, requested, requestConfig);
    const options = prepareQuery(products, initial);
    if (id !== requestId) {
      return;
    }
    try {
      const response = await transport(request, {
        signal: controller.signal,
        ...options,
      });
      if (id !== requestId) {
        return; // A newer request replaced this one.
      }
      const { response: hits, sections: answered } = readSearchResults(
        response,
        requested,
        requestConfig,
      );
      onResults(() =>
        withCounts(
          {
            status:
              hits.nbHits === 0 ? SearchStatus.EMPTY : SearchStatus.SUCCESS,
            products: hits,
            sections: answered,
            filters: hits.filters,
            attributeLabels: hits.attributeLabels,
          },
          counts,
        ),
      );
    } catch (error) {
      if (ignoreError(error, id !== requestId)) {
        return; // Cancellation and superseded requests are not search errors.
      }
      failed = entry;
      onResults(() => ({ status: SearchStatus.ERROR, error }));
    }
  };

  const refresh = (): void => {
    if (last?.refinementList !== undefined || last?.range !== undefined) {
      void run(last);
    } else if (last !== undefined) {
      prepareQuery(queryOf(last));
    }
  };

  return { run, cancel, stop, refresh, failed: () => failed };
};
