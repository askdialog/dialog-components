import {
  AssistantEvent,
  AssistantEventPayload,
  CommonPayload,
  DIALOG_ASSISTANT_EVENT,
  GenericAssistantEventPayload,
} from "./types/assistantEvent";
import { DIALOG_CUSTOM_EVENT, DialogEvent, DialogEvents } from "./types/events";

interface BufferedEvent {
  type: DialogEvent["type"];
  payload?: DialogEvent["payload"];
}

// Tracking events can fire (e.g. add-to-cart on page load) before the host app
// has mounted its listener. We buffer those until a consumer signals readiness,
// then flush, so none are dispatched into the void.
const BUFFERED_EVENT_TYPES: ReadonlySet<DialogEvent["type"]> = new Set([
  DialogEvents.TRACK_ADD_TO_CART,
  DialogEvents.TRACK_SUBMIT_CHECKOUT,
  DialogEvents.TRACK_OPENED_SEARCH,
  DialogEvents.TRACK_VIEW_SEARCH_RESULTS,
  DialogEvents.TRACK_SELECT_SEARCH_RESULT,
]);

// Older SDKs can emit assistant commands without knowing how to pause tracking.
const supportsBufferedEvents = (handler?: Partial<EventsHandler>): boolean =>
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

export class EventsHandler {
  private _locale: string;
  private _userId?: string;
  private _consumerReady = false;
  private _draining = false;
  private _bufferedEvents: BufferedEvent[] = [];

  // Only the global client receives the widget's readiness signal. Other
  // clients delegate their outbound queue to it. A refused client has no target.
  constructor(
    locale: string,
    userId?: string,
    private readonly _target?: Partial<EventsHandler> | null,
  ) {
    this._locale = locale;
    this._userId = userId;
  }

  public setLocale(locale: string): void {
    this._locale = locale;
  }

  public emitExternalEvent(
    type: DialogEvent["type"],
    payload?: DialogEvent["payload"],
  ): void {
    const tracking = BUFFERED_EVENT_TYPES.has(type);
    if (!this._canEmit(tracking)) return;
    if (typeof this._target?.emitExternalEvent === "function") {
      return this._target.emitExternalEvent(type, payload);
    }
    if (tracking && (!this._consumerReady || this._draining)) {
      this._bufferedEvents.push({ type, payload });

      return;
    }

    this._dispatchExternalEvent(type, payload);
  }

  private _canEmit(tracking: boolean): boolean {
    if (this._target === null) return false;

    return (
      !tracking ||
      this._target === undefined ||
      supportsBufferedEvents(this._target)
    );
  }

  // Signalled by the host app once its tracking listener is attached. Flushing
  // here (not on emit) guarantees buffered events reach an existing listener.
  public notifyConsumerReady(): void {
    if (this._target !== undefined) {
      if (typeof this._target?.notifyConsumerReady === "function")
        this._target.notifyConsumerReady();

      return;
    }
    this._consumerReady = true;
    this._drain();
  }

  private _drain(): void {
    if (this._draining || this._bufferedEvents.length === 0) return;

    // Dispatch is synchronous. A listener can append events or detach mid-flush.
    this._draining = true;
    let sent = 0;
    try {
      for (const { type, payload } of this._bufferedEvents) {
        if (!this._consumerReady) break;
        sent++;
        this._dispatchExternalEvent(type, payload);
      }
    } finally {
      this._bufferedEvents.splice(0, sent);
      this._draining = false;
    }
  }

  public notifyConsumerGone(): void {
    if (this._target !== undefined) {
      if (typeof this._target?.notifyConsumerGone === "function")
        this._target.notifyConsumerGone();

      return;
    }
    this._consumerReady = false;
  }

  private _dispatchExternalEvent(
    type: DialogEvent["type"],
    payload?: DialogEvent["payload"],
  ): void {
    const event = new CustomEvent(DIALOG_CUSTOM_EVENT, {
      detail: { type, payload },
    });

    window.dispatchEvent(event);
  }

  public emitAssistantEvent(
    type: AssistantEvent["type"],
    payload?: GenericAssistantEventPayload,
  ): void {
    if (this._target === null) return;
    const event = new CustomEvent(DIALOG_ASSISTANT_EVENT, {
      detail: { type, payload },
    });

    window.dispatchEvent(event);
  }

  public onAssistantEvent(
    listener: (
      event: AssistantEvent<CommonPayload & AssistantEventPayload>,
    ) => void,
  ): () => void {
    if (this._target === null) return () => undefined;
    // The global handler knows whether its user is a customer or anonymous.
    if (typeof this._target?.onAssistantEvent === "function") {
      return this._target.onAssistantEvent(({ type, payload }) =>
        listener({ type, payload: { ...payload, locale: this._locale } }),
      );
    }
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent<AssistantEvent>;

      const commonPayload: CommonPayload = {
        locale: this._locale,
        url: window.location.href,
        date: new Date().toISOString(),
      };

      listener({
        type: customEvent.detail.type,
        payload: {
          userId: this._userId,
          ...commonPayload,
          ...customEvent.detail.payload,
        },
      });
    };

    window.addEventListener(DIALOG_ASSISTANT_EVENT, handler);

    return () => {
      window.removeEventListener(DIALOG_ASSISTANT_EVENT, handler);
    };
  }
}
