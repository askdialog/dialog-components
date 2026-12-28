import {
  BUFFERED_EVENT_TYPES,
  canBufferTracking,
  SdkTrackingQueue,
} from "./services/sdkEvents";
import {
  AssistantEvent,
  AssistantEventPayload,
  CommonPayload,
  DIALOG_ASSISTANT_EVENT,
  GenericAssistantEventPayload,
} from "./types/assistantEvent";
import { DIALOG_CUSTOM_EVENT, DialogEvent } from "./types/events";

export class EventsHandler {
  private _locale: string;
  private _userId?: string;
  private readonly _tracking = new SdkTrackingQueue((type, payload) =>
    this._dispatchExternalEvent(type, payload),
  );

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
    if (tracking) {
      return this._tracking.emit(this, type, payload);
    }
    this._dispatchExternalEvent(type, payload);
  }

  private _canEmit(tracking: boolean): boolean {
    if (this._target === null) return false;

    return (
      !tracking || this._target === undefined || canBufferTracking(this._target)
    );
  }

  public notifyConsumerReady(): void {
    if (this._target !== undefined) {
      if (typeof this._target?.notifyConsumerReady === "function")
        this._target.notifyConsumerReady();

      return;
    }
    this._tracking.ready();
  }

  public notifyConsumerGone(): void {
    if (this._target !== undefined) {
      if (typeof this._target?.notifyConsumerGone === "function")
        this._target.notifyConsumerGone();

      return;
    }
    this._tracking.detach();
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
