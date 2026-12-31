import type {
  SearchControllerAnalytics,
  SearchFunction,
} from "../types/searchController";
import type { SearchControllerOptions } from "./types";

export interface SearchClient
  extends Required<Omit<SearchControllerAnalytics, "surface">> {
  apiKey: string;
  currency?: string;
  search?: SearchFunction;
}

type ClientOptions = Omit<SearchControllerOptions, "apiKey" | "analytics"> & {
  client: SearchClient;
  surface?: SearchControllerAnalytics["surface"];
};

export const searchControllerOptions = ({
  client,
  surface = "search_page",
  ...options
}: ClientOptions): SearchControllerOptions => ({
  ...options,
  apiKey: client.apiKey,
  currency: options.currency ?? client.currency,
  // Dialog.search is lexical only. Otherwise let the controller bind its mode's transport.
  transport:
    options.transport ??
    (options.mode === "ai" ? undefined : client.search?.bind(client)),
  analytics: {
    surface,
    trackOpenedSearch: (params) => client.trackOpenedSearch(params),
    trackViewSearchResults: (params) => client.trackViewSearchResults(params),
    trackSelectSearchResult: (params) => client.trackSelectSearchResult(params),
  },
});
