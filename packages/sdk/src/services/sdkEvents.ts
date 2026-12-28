import type { EventsHandler } from "../EventsHandler";

// Older SDKs can emit assistant commands without knowing how to pause tracking.
export const canBufferTracking = (handler?: Partial<EventsHandler>): boolean =>
  typeof handler?.emitExternalEvent === "function" &&
  typeof handler.notifyConsumerReady === "function" &&
  typeof handler.notifyConsumerGone === "function";

// This is an optional probe. Older widgets still call notifyConsumerReady
// directly on attach or grant. Silence never implies consent.
export const announceSdkEvents = (): void => {
  if (canBufferTracking(window.dialog?.instance?.eventsHandler)) {
    window.dispatchEvent(new Event("dialog:sdk-events-ready"));
  }
};
