import { onConsentChange } from "@askdialog/tracker";
import {
  isTrackingUnavailable,
  MAX_PENDING_EVENTS,
} from "@askdialog/tracker/registry";
import { type DialogEvent, DialogEvents } from "../types/events";
import type { EventsHandler } from "../EventsHandler";

interface BufferedEvent {
  type: DialogEvent["type"];
  payload?: DialogEvent["payload"];
}

// Merchants can reuse a results or checkout array before consent arrives.
const snapshotPayload = (
  payload?: DialogEvent["payload"],
): BufferedEvent["payload"] => {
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

// The widget can detach without a refusal. After consent, wait for the
// listener without dropping already authorized events at the pending limit.
export class SdkTrackingQueue {
  private consent?: "legacy" | "pending" | boolean;
  private attached = false;
  private draining = false;
  private readonly buffered: BufferedEvent[] = [];

  constructor(private readonly dispatch: EventsHandler["emitExternalEvent"]) {}

  emit(
    owner: EventsHandler,
    type: DialogEvent["type"],
    payload?: DialogEvent["payload"],
  ): void {
    if (this.consent === undefined) this.observeConsent(owner);
    if (this.blocked()) return;
    if (
      this.consent === "pending" &&
      this.buffered.length >= MAX_PENDING_EVENTS
    )
      return;
    if (this.canReplay() && !this.draining) return this.dispatch(type, payload);
    this.buffered.push({ type, payload: snapshotPayload(payload) });
  }

  ready(): void {
    this.attached = true;
    this.drain();
  }

  detach(): void {
    this.attached = false;
  }

  private observeConsent(owner: EventsHandler): void {
    // Only the page owner lives as long as the tracker's subscription.
    if (
      typeof window === "undefined" ||
      window.dialog?.instance?.eventsHandler !== owner
    ) {
      this.consent = "legacy";

      return;
    }
    this.consent = "pending";
    const unsubscribe = onConsentChange((granted: boolean) => {
      this.consent = granted;
      if (!granted) {
        this.detach();
        this.buffered.length = 0;

        return;
      }
      this.drain();
    });
    if (unsubscribe === undefined) this.consent = "legacy";
  }

  private blocked(): boolean {
    return (
      this.consent === false ||
      (this.consent !== "legacy" && isTrackingUnavailable())
    );
  }

  private canReplay(): boolean {
    return (
      this.attached && (this.consent === true || this.consent === "legacy")
    );
  }

  private drain(): void {
    if (this.draining || this.buffered.length === 0) return;
    this.draining = true;
    try {
      // A synchronous listener can purge the remaining queue or append to it.
      while (this.canReplay() && !this.blocked()) {
        const next = this.buffered.shift();
        if (next === undefined) break;
        this.dispatch(next.type, next.payload);
      }
    } finally {
      this.draining = false;
    }
  }
}
