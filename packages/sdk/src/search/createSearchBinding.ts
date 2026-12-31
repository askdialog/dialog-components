import type { DialogClient } from "../createDialog";
import { searchIndexName } from "../services/search";
import { SearchStatus } from "../types/searchController";
import { trackSearchOpen } from "../utils/searchOpen";
import type {
  BoundController,
  createSearchController,
} from "./createSearchController";
import type { createSearchDraft } from "./createSearchDraft";
import { createListeners } from "./listeners";
import {
  type SearchClient,
  searchControllerOptions,
} from "./searchControllerOptions";
import {
  nextSearchState,
  readIndexState,
  searchStateChange,
} from "./searchState";
import type {
  SearchController,
  SearchControllerOptions,
  SearchSnapshot,
} from "./types";

type Lightweight = Pick<DialogClient, "createSearchController"> &
  Partial<Pick<DialogClient, "track" | "trackOpenedSearch">>;
type BindingOptions = Omit<SearchControllerOptions, "apiKey" | "analytics"> & {
  client: SearchClient | Lightweight;
  surface?: SearchControllerOptions["analytics"]["surface"];
};

// Use the installed peer's factories even when bindings bundle this adapter.
interface Factories {
  createSearchController: typeof createSearchController;
  createSearchDraft: typeof createSearchDraft;
}

type Binding = SearchController & { start?(): void };

/** A synchronous controller for framework bindings. Start lazy clients at mount. */
export const createSearchBinding = (
  { client, surface = "search_page", ...options }: BindingOptions,
  factories: Factories,
): Binding => {
  if (!("createSearchController" in client)) {
    return factories.createSearchController(
      searchControllerOptions({ client, surface, ...options }),
    );
  }

  // Read the peer's initial route and texts without consuming the direct-link visitor.
  const preview = factories.createSearchController({
    ...options,
    initialVisitor: undefined,
    facets: false,
    transport: () => Promise.resolve({ results: [] }),
    analytics: {
      surface,
      trackViewSearchResults: () => undefined,
      trackSelectSearchResult: () => undefined,
    },
  });
  let snapshot = preview.getSnapshot();
  preview.dispose();

  const index = searchIndexName("products", options.language, options.country);
  const listeners = createListeners<SearchSnapshot>();
  let current: SearchController | undefined;
  let loading: AbortController | undefined;
  let disposed = false;
  let opened = false;
  let pendingSearch: "auto" | "submit" | undefined;
  let closed = false;
  let edited = false;

  const publish = (next: SearchSnapshot) => {
    snapshot = next;
    listeners.notify(snapshot);
  };

  const applyPending = (ready: SearchController) => {
    if (closed) ready.close();
    if (edited) {
      const change = searchStateChange(
        ready.getSnapshot().searchState,
        snapshot.searchState,
        index,
      );
      ready.setSearchState(snapshot.searchState);
      // A filter/page change already sent. Returning to the initial query sent nothing.
      if (change === "other") return;
      if (change === "none" && pendingSearch === "auto") return ready.search();
    }
    if (pendingSearch === "submit") ready.search();
  };

  const resumeOpen = (ready: BoundController) => {
    if (!opened) return;
    if (ready.resumeOpen !== undefined) return ready.resumeOpen();
    // SDK 3.25–3.26 can only open and track together. Never replay a past action.
    if (pendingSearch !== undefined) return;
    const { searchState } = ready.getSnapshot();
    if (readIndexState(searchState, index).query === "") ready.search();
  };

  const start = () => {
    if (disposed || current !== undefined || loading !== undefined) return;
    loading = new AbortController();
    void client
      .createSearchController({
        ...options,
        signal: loading.signal,
        analytics: { surface },
      })
      .then(
        (ready) => {
          if (disposed) return ready.dispose();
          current = ready;
          applyPending(ready);
          resumeOpen(ready);
          ready.subscribe(publish);
          publish(ready.getSnapshot());
        },
        (error: unknown) => {
          if (disposed) return;
          loading = undefined;
          publish({
            ...snapshot,
            results: { status: SearchStatus.ERROR, error },
          });
        },
      );
  };

  const controller: Binding = {
    start,
    getSnapshot: () => snapshot,
    subscribe: listeners.subscribe,
    setSearchState(updater) {
      if (disposed) return;
      if (current !== undefined) return current.setSearchState(updater);
      const { searchState, change } = nextSearchState(
        snapshot.searchState,
        updater,
        index,
      );
      edited = true;
      if (change !== "none") pendingSearch = "auto";
      publish({ ...snapshot, searchState });
    },
    open() {
      if (disposed) return;
      if (current !== undefined) return current.open();
      // Only the request can wait. The tracker needs consent and context at the action.
      if (opened) return;
      opened = true;
      trackSearchOpen(surface, client, client.track);
    },
    search() {
      if (disposed) return;
      if (current !== undefined) return current.search();
      pendingSearch = "submit";
    },
    close() {
      if (disposed) return;
      if (current !== undefined) return current.close();
      closed = true;
      opened = false;
      edited = false;
      pendingSearch = undefined;
      publish({
        ...snapshot,
        searchState: {
          ...snapshot.searchState,
          [index]: { query: "", page: 0 },
        },
        results: { status: SearchStatus.IDLE },
      });
    },
    retry() {
      if (current !== undefined) current.retry();
      else start();
    },
    observeHit: (element, i) => current?.observeHit(element, i),
    observeEmptyState: (element) => current?.observeEmptyState(element),
    selectHit: (i, settings) => current?.selectHit(i, settings) ?? false,
    productUrl: preview.productUrl,
    createDraft: () => factories.createSearchDraft(controller),
    dispose() {
      disposed = true;
      loading?.abort();
      current?.dispose();
      listeners.clear();
    },
  };

  return controller;
};
