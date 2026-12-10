import { consent, identifiers, init, track } from "./api.js";

const localInstance = { api: { consent, identifiers, init, track } };

interface TrackerInstance {
  api: typeof localInstance.api;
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
