import { layerReader } from "./browser/dialogLayer.js";
import { getTrackerInstance, getTrackerLayers } from "./browser/instance.js";

export { watchTrackerCommands } from "./browser/commands.js";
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

export type { LayerAllows } from "./browser/dialogLayer.js";

/** Call allows once per eligible destination, after applying the event mapping. */
export const createDialogLayerReader = (): ReturnType<typeof layerReader> =>
  layerReader(
    getTrackerLayers,
    () => getTrackerInstance().watchingLayer === true,
  );
