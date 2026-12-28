import type { EventsHandler } from "../EventsHandler";

// Older SDKs can emit assistant commands without knowing how to pause tracking.
export const supportsBufferedEvents = (
  handler?: Partial<EventsHandler>,
): boolean =>
  typeof handler?.emitExternalEvent === "function" &&
  typeof handler.notifyConsumerReady === "function" &&
  typeof handler.notifyConsumerGone === "function";

// A late SDK asks the widget to recheck its listener and consent.
// Only the widget can signal that the shared queue may drain.
export const announceSdkEvents = (): void => {
  if (supportsBufferedEvents(window.dialog?.instance?.eventsHandler)) {
    window.dispatchEvent(new Event("dialog:sdk-events-ready"));
  }
};
