import type { DialogEvent } from "../types/events";

export interface DialogMarket {
  locale?: string;
  country_code?: string;
  page_product_id?: string;
}

export interface DialogOccurrence extends DialogMarket {
  time: number;
  url: string;
}

export type DialogLayerReceiver = (
  name: string,
  properties: Record<string, unknown>,
  occurrence: DialogOccurrence,
) => void;

export interface DialogEventBridge {
  /** Adapter-provided live page product and locale while the widget is mounted. */
  attachContext(read: () => DialogMarket): () => void;
  /** Attach after PostHog and its SDK callback listener are ready. */
  attachPostHog(receive: DialogLayerReceiver): () => void;
}

export interface PageBridge extends DialogEventBridge {
  enqueueSdk(type: DialogEvent["type"], payload?: DialogEvent["payload"]): void;
  ready(): void;
  detach(): void;
}

export const bridgeKey = Symbol.for("@askdialog/event-bridge/v1");
export type BridgeWindow = Window & { [bridgeKey]?: PageBridge };

export const pageBridge = (): PageBridge | undefined =>
  typeof window === "undefined"
    ? undefined
    : (window as BridgeWindow)[bridgeKey];
