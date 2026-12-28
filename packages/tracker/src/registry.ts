import { getTrackerInstance } from "./browser/instance.js";

export {
  allowsEvent,
  MAX_PENDING_EVENTS,
  reservePage,
  type PageOptions,
} from "./browser/registry.js";

// A synchronous listener can run before the consent subscription is notified.
export const isTrackingUnavailable = (): boolean =>
  getTrackerInstance().readiness?.current() === "unavailable";
