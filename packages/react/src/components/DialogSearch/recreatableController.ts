import {
  createSearchDraft,
  type SearchController,
  type SearchSnapshot,
} from "@askdialog/dialog-sdk";

type Binding = SearchController & { start?(): void };

export interface RecreatableController extends SearchController {
  /** Start the binding after mount or effect replay. */
  revive(): void;
}

/**
 * A controller whose identity survives StrictMode's effect replay: `dispose`
 * drops the current instance, `revive` lets the next call create a new one,
 * and the subscribers (connectors, `useSyncExternalStore`) follow it.
 */
export const createRecreatableController = (
  create: () => Binding,
): RecreatableController => {
  const listeners = new Set<(snapshot: SearchSnapshot) => void>();
  let current: Binding | undefined;
  let disposed = false;
  // Kept after disposal, which leaves no instance to read.
  let lastSnapshot: SearchSnapshot | undefined;

  // A disposed controller does nothing until revived, as the SDK's.
  const run = (action: (controller: SearchController) => void): void => {
    if (!disposed) {
      action(get());
    }
  };

  const get = (): Binding => {
    if (current === undefined) {
      current = create();
      current.subscribe((snapshot) => {
        for (const listener of listeners) {
          listener(snapshot);
        }
      });
    }

    return current;
  };

  const controller: RecreatableController = {
    getSnapshot() {
      if (!disposed || lastSnapshot === undefined) {
        lastSnapshot = get().getSnapshot();
      }

      return lastSnapshot;
    },
    subscribe(listener) {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    setSearchState: (updater) => run((c) => c.setSearchState(updater)),
    search: () => run((c) => c.search()),
    open: () => run((c) => c.open()),
    close: () => run((c) => c.close()),
    observeHit: (element, index) => run((c) => c.observeHit(element, index)),
    observeEmptyState: (element) => run((c) => c.observeEmptyState(element)),
    selectHit: (index, options) => !disposed && get().selectHit(index, options),
    productUrl: (hit) => (disposed ? undefined : get().productUrl(hit)),
    retry: () => run((c) => c.retry()),
    // Over the wrapper, so a draft follows recreation and does nothing once disposed.
    createDraft: () => createSearchDraft(controller),
    dispose() {
      disposed = true;
      current?.dispose();
      current = undefined;
    },
    revive() {
      disposed = false;
      const binding = get();
      // Strict Mode can tear down the first mount before it consumes the visitor.
      if (binding.start !== undefined) queueMicrotask(() => binding.start?.());
    },
  };

  return controller;
};
