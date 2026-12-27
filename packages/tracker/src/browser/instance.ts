import { hasPageKey, resolvePageOptions } from "./registry.js";
import {
  consent,
  identifiers,
  type InitOptions,
  init as startTracker,
  track,
} from "./api.js";
import { warn } from "./warn.js";
import { failStart, readiness, subscribeVisitor } from "./tracker.js";

const localInstance = {
  api: { consent, identifiers, init, track },
  supportsPageRegistry: true,
  failStart,
  readiness,
  subscribeVisitor,
};

interface TrackerInstance {
  api?: Partial<typeof localInstance.api>;
  failStart?: typeof failStart;
  readiness?: typeof readiness;
  subscribeVisitor?: typeof subscribeVisitor;
  watchingLayer?: true;
}

type TrackerWindow = Window & { __dialogTracker?: TrackerInstance };

const reserveTrackerPage = (options: InitOptions) => {
  if (typeof window === "undefined") return undefined;
  const page: TrackerWindow = window;
  const existing = page.__dialogTracker;
  if (existing !== undefined && typeof existing.api?.init !== "function") {
    warn(
      "The existing tracker cannot initialize. Keeping its available capabilities.",
    );

    return undefined;
  }

  return resolvePageOptions(options, "tracker");
};

export const getTrackerInstance = (): TrackerInstance => {
  try {
    const page: TrackerWindow = window;
    page.__dialogTracker ??= localInstance;

    return page.__dialogTracker;
  } catch {
    // Server-side imports and calls have no browser instance to share.
    return localInstance;
  }
};

// Older bundles can call window.__dialogTracker.api.init directly. Both paths must reserve first.
export function init(options: InitOptions): void {
  try {
    const page = reserveTrackerPage(options);
    if (page === undefined) {
      if (!hasPageKey(options)) {
        getTrackerInstance().failStart?.();
      }

      return;
    }
    const instance = getTrackerInstance();
    const settings = {
      apiKey: page.apiKey,
      pageViews: page.pageViews,
      apiUrl: options.apiUrl,
      source: options.source,
    };
    if (instance === localInstance) {
      startTracker(settings);
    } else {
      instance.api?.init?.(settings);
    }
  } catch {
    // Invalid commands and older trackers must not interrupt the host page.
  }
}
