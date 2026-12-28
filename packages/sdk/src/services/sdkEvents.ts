import { ReplayQueue } from "./replayQueue";
import { pageBridge } from "../events/bridgeState";
import { type DialogEvent, DialogEvents } from "../types/events";
import type { EventsHandler } from "../EventsHandler";

// Merchants can reuse a results or checkout array before consent arrives.
export const snapshotPayload = (
  payload?: DialogEvent["payload"],
): DialogEvent["payload"] | undefined => {
  if (payload === undefined) return undefined;
  const copy = { ...payload };
  if ("items" in copy && Array.isArray(copy.items)) {
    return Object.assign(copy, {
      items: copy.items.map((item) => ({ ...item })),
    });
  }

  return copy;
};

export const BUFFERED_EVENT_TYPES: ReadonlySet<DialogEvent["type"]> = new Set([
  DialogEvents.TRACK_ADD_TO_CART,
  DialogEvents.TRACK_SUBMIT_CHECKOUT,
  DialogEvents.TRACK_OPENED_SEARCH,
  DialogEvents.TRACK_VIEW_SEARCH_RESULTS,
  DialogEvents.TRACK_SELECT_SEARCH_RESULT,
]);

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

export class SdkTrackingQueue {
  private readonly queue = new ReplayQueue();
  private initialized = false;

  constructor(private readonly dispatch: EventsHandler["emitExternalEvent"]) {}

  emit(
    owner: EventsHandler,
    type: DialogEvent["type"],
    payload?: DialogEvent["payload"],
  ): void {
    const isOwner =
      typeof window !== "undefined" &&
      window.dialog?.instance?.eventsHandler === owner;
    const bridge = isOwner ? pageBridge() : undefined;
    if (bridge !== undefined) return bridge.enqueueSdk(type, payload);

    if (!this.initialized) {
      this.initialized = true;
      if (isOwner) this.queue.observeConsent();
    }
    this.queue.emit(
      () => {
        const copy = snapshotPayload(payload);

        return () => this.dispatch(type, copy);
      },
      () => this.dispatch(type, payload),
    );
  }

  ready(): void {
    this.queue.ready();
    pageBridge()?.ready();
  }

  detach(): void {
    this.queue.detach();
    pageBridge()?.detach();
  }
}
