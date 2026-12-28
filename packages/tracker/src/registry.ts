import { getTrackerInstance } from "./browser/instance.js";

export { NATIVE_DELIVERED } from "./browser/instance.js";

export const supportsDialogBridge = (): boolean =>
  getTrackerInstance().supportsDialogBridge === true;

export {
  currentPageOptions,
  allowsEvent,
  MAX_PENDING_EVENTS,
  reservePage,
  type PageOptions,
} from "./browser/registry.js";

// A synchronous listener can run before the consent subscription is notified.
export const isTrackingUnavailable = (): boolean =>
  getTrackerInstance().readiness?.current() === "unavailable";
