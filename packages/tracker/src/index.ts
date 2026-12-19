import { getTrackerInstance } from "./browser/instance.js";

type BrowserApi = ReturnType<typeof getTrackerInstance>["api"];

export const consent: BrowserApi["consent"] = (...args) =>
  getTrackerInstance().api.consent(...args);
export const identifiers: BrowserApi["identifiers"] = () =>
  getTrackerInstance().api.identifiers();
export const init: BrowserApi["init"] = (...args) =>
  getTrackerInstance().api.init(...args);
export const track: BrowserApi["track"] = (...args) =>
  getTrackerInstance().api.track(...args);

export type { InitOptions, TrackerIdentifiers } from "./browser/api.js";
export type { StorefrontSource } from "./core/envelope.js";
export type { CommerceEventName, TrackedEventName } from "./core/eventNames.js";
export {
  waitForVisitorId,
  type VisitorIdOptions,
} from "./browser/waitForVisitorId.js";
