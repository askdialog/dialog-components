import {
  COMPONENT_VIEW,
  ComponentViewProperties,
  trackDialogEvent,
} from "../events";
import { createImpressionTracker } from "../impressions";

/** Observe a storefront component's root until it qualifies or is removed. */
export function observeComponentView(
  element: Element,
  location: ComponentViewProperties,
): (() => void) | undefined {
  if (typeof IntersectionObserver === "undefined") {
    return;
  }
  const doc = element.ownerDocument;
  const tracker = createImpressionTracker({
    maxItemsPerBatch: 1,
    onImpressions() {
      disconnect();
      trackDialogEvent(COMPONENT_VIEW, location);
    },
  });
  const syncVisibility = (): void => {
    if (doc.hidden) {
      tracker.reset();
    } else {
      tracker.observe(element, location.component);
    }
  };
  function disconnect(): void {
    doc.removeEventListener("visibilitychange", syncVisibility);
    tracker.disconnect();
  }
  doc.addEventListener("visibilitychange", syncVisibility);
  syncVisibility();

  return disconnect;
}
