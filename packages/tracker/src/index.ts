import { getTrackerInstance } from "./browser/instance.js";
import { currentPageViewId } from "./browser/page.js";

export type { ConsentOptions } from "./browser/consent.js";

export const onConsentChange = (
  listener: (granted: boolean) => void,
): (() => void) | undefined =>
  getTrackerInstance().subscribeConsent?.(listener);

export { init, track } from "./browser/instance.js";

type BrowserApi = typeof import("./browser/api.js");

export const consent: BrowserApi["consent"] = (...args) =>
  getTrackerInstance().api?.consent?.(...args);
export const identifiers: BrowserApi["identifiers"] = () =>
  getTrackerInstance().api?.identifiers?.() ??
  Promise.resolve({ page_view_id: currentPageViewId() });

export type { InitOptions, TrackerIdentifiers } from "./browser/api.js";
export type { StorefrontSource } from "./core/envelope.js";
export type { CommerceEventName, TrackedEventName } from "./core/eventNames.js";
export {
  waitForVisitorId,
  type VisitorIdOptions,
} from "./browser/waitForVisitorId.js";

/** Notify on loss of readiness or a changed visitor in subsequent identifier reads. */
export const onVisitorChange = (listener: () => void): (() => void) => {
  const { readiness, subscribeVisitor } = getTrackerInstance();
  let previous: string | undefined;
  const report = (): void => {
    try {
      listener();
    } catch {
      // A subscriber must not interrupt consent or another caller's read.
    }
  };
  const stopReading = subscribeVisitor?.((current) => {
    const changed = previous !== undefined && current !== previous;
    previous = current;
    if (changed) {
      report();
    }
  });
  const stopWatching = readiness?.subscribe(() => {
    if (readiness.current() === "unavailable") {
      previous = undefined;
      report();
    }
  });

  return () => {
    stopReading?.();
    stopWatching?.();
  };
};
