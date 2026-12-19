import { consent, identifiers, init, track } from "./api.js";
import { readiness, subscribeVisitor } from "./tracker.js";

const localInstance = {
  api: { consent, identifiers, init, track },
  readiness,
  subscribeVisitor,
};

interface TrackerInstance {
  api: typeof localInstance.api;
  readiness?: typeof readiness;
  subscribeVisitor?: typeof subscribeVisitor;
  watchingLayer?: true;
}

export const getTrackerInstance = (): TrackerInstance => {
  try {
    const page: Window & { __dialogTracker?: TrackerInstance } = window;
    page.__dialogTracker ??= localInstance;

    return page.__dialogTracker;
  } catch {
    // Server-side imports and calls have no browser instance to share.
    return localInstance;
  }
};
