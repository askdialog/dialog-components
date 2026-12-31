import type { PageOptions } from "@askdialog/tracker/registry";
import { pageBridge } from "../events/bridgeState";
import { canBufferTracking } from "../services/sdkEvents";
import { type DialogEvent, DialogEvents } from "../types/events";
import type { SearchControllerAnalytics } from "../types/searchController";
import { raceAbort } from "../utils/raceAbort";
import { loadController } from "./loadController";
import {
  type SearchClient,
  searchControllerOptions,
} from "./searchControllerOptions";
import type { SearchController, SearchControllerOptions } from "./types";

export interface ClientSearchOptions
  extends Omit<SearchControllerOptions, "apiKey" | "analytics"> {
  /** Each supplied callback replaces its legacy SDK send. Catalogue events stay automatic. */
  analytics: Pick<SearchControllerAnalytics, "surface"> &
    Partial<SearchControllerAnalytics>;
  /** Cancel setup while Search loads. Once ready, call controller.dispose(). */
  signal?: AbortSignal;
}

export const searchClient = (
  { apiKey, currency }: Readonly<PageOptions>,
  {
    trackOpenedSearch,
    trackViewSearchResults,
    trackSelectSearchResult,
  }: Partial<SearchControllerAnalytics> = {},
): SearchClient => {
  const send = (type: DialogEvents, payload: DialogEvent["payload"]): void => {
    const bridge = pageBridge();
    if (bridge !== undefined) return bridge.enqueueSdk(type, payload);

    // An older installation can own the widget's queue without a page bridge.
    const owner = window.dialog?.instance;
    if (owner?.apiKey === apiKey && canBufferTracking(owner.eventsHandler)) {
      owner.eventsHandler.emitExternalEvent(type, payload);
    }
  };

  return {
    apiKey,
    currency,
    trackOpenedSearch:
      trackOpenedSearch ??
      ((params) => send(DialogEvents.TRACK_OPENED_SEARCH, params)),
    trackViewSearchResults:
      trackViewSearchResults ??
      ((params) => send(DialogEvents.TRACK_VIEW_SEARCH_RESULTS, params)),
    trackSelectSearchResult:
      trackSelectSearchResult ??
      ((params) => send(DialogEvents.TRACK_SELECT_SEARCH_RESULT, params)),
  };
};

export const loadClientSearch = async (
  page: Readonly<PageOptions> | undefined,
  { signal, analytics, ...options }: ClientSearchOptions,
): Promise<SearchController> => {
  try {
    if (page === undefined) {
      throw new Error("Dialog: this client is inactive. Check the API key.");
    }
    const { createSearchController } = await raceAbort(loadController, signal);
    if (signal?.aborted === true) throw signal.reason;

    return createSearchController(
      searchControllerOptions({
        ...options,
        client: searchClient(page, analytics),
        surface: analytics.surface,
      }),
    );
  } catch (error) {
    options.initialVisitor?.cancel();
    throw error;
  }
};
