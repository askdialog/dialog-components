import {
  currentPageOptions,
  supportsDialogBridge,
} from "@askdialog/tracker/registry";
import { getAssistantRoot } from "../services/assistantRoot";
import { ReplayQueue } from "../services/replayQueue";
import { snapshotPayload } from "../services/sdkEvents";
import { DIALOG_CUSTOM_EVENT } from "../types/events";
import {
  bridgeKey,
  type BridgeWindow,
  type DialogEventBridge,
  type DialogLayerReceiver,
  type DialogMarket,
  type DialogOccurrence,
  type PageBridge,
  pageBridge,
} from "./bridgeState";
import { getDialogDataLayer } from "./dialogLayer";
import { isCatalogueEvent } from "./definitions/catalogue";
import { deliverNative } from "./nativeDialogEvent";
import { observeLayer } from "./observeLayer";

const pageMarket = (): DialogMarket => {
  const page = currentPageOptions();
  const context = {
    locale: window.dialog?.instance?.locale ?? page?.locale,
    country_code: page?.countryCode,
    page_product_id: getAssistantRoot()?.dataset.productId,
  };

  return Object.fromEntries(
    Object.entries(context).filter(([, value]) => value !== undefined),
  );
};

const occurrence = (market: DialogMarket): DialogOccurrence => ({
  ...market,
  time: Date.now(),
  url: window.location.href,
});

const layerMarket = (
  properties: Record<string, unknown>,
  fallback: DialogMarket,
): DialogMarket => {
  const market = { ...fallback };
  for (const key of ["locale", "country_code", "page_product_id"] as const) {
    const value = properties[key];
    if (typeof value === "string" && value.trim() !== "") market[key] = value;
  }

  return market;
};

const createBridge = (
  layer: unknown[],
  nativeOnly: boolean,
  readMarket = pageMarket,
): PageBridge => {
  const queue = nativeOnly ? undefined : new ReplayQueue();
  let listener: DialogLayerReceiver | undefined;
  let compatibleReceiver = false;
  let resolver = readMarket;
  const market = (): DialogMarket => {
    try {
      return resolver();
    } catch {
      console.warn(
        "Dialog: market adapter failed, using the SDK page context.",
      );

      return pageMarket();
    }
  };
  const bridge: PageBridge = {
    attachContext(read) {
      compatibleReceiver = true;
      resolver = read;

      return () => {
        if (resolver === read) resolver = pageMarket;
      };
    },
    attachPostHog(receive) {
      compatibleReceiver = true;
      listener = receive;
      queue?.ready();

      return () => {
        if (listener !== receive) return;
        listener = undefined;
        queue?.detach();
      };
    },
    enqueueSdk(type, payload) {
      queue?.emit(() => {
        const detail = {
          type,
          payload: snapshotPayload(payload),
          occurrence: occurrence(market()),
        };

        return () =>
          window.dispatchEvent(
            new CustomEvent(DIALOG_CUSTOM_EVENT, { detail }),
          );
      });
    },
    ready() {
      // Old widgets own their own PostHog layer listener. The compatible
      // widget instead attaches the two destinations together above.
      if (!compatibleReceiver && Reflect.has(window, "DialogTracking"))
        queue?.ready();
    },
    detach() {
      queue?.detach();
    },
  };
  (window as BridgeWindow)[bridgeKey] = bridge;
  queue?.observeConsent();
  observeLayer(layer, (name, properties, allows) => {
    const context = layerMarket(properties, market());
    deliverNative(name, properties, context, allows);
    if (isCatalogueEvent(name) || !allows("posthog")) return;
    queue?.emit(() => {
      const at = occurrence(context);
      const snapshot = JSON.parse(JSON.stringify(properties)) as Record<
        string,
        unknown
      >;

      return () => {
        try {
          listener?.(name, snapshot, at);
        } catch {
          console.warn(
            "Dialog: PostHog receiver failed to process an interaction.",
          );
        }
      };
    });
  });

  return bridge;
};

/** A compatible widget attaches to this owner instead of observing the layer itself. */
export const getDialogEventBridge = (
  apiKey: string,
): DialogEventBridge | undefined =>
  currentPageOptions()?.apiKey === apiKey ? pageBridge() : undefined;

const availableLayer = (): unknown[] | undefined => {
  if (Reflect.has(window, "DialogTracking") || !Object.isExtensible(window))
    return undefined;
  const layer = getDialogDataLayer();
  if (
    !Object.isExtensible(layer) ||
    Object.getOwnPropertyDescriptor(layer, "push")?.writable === false
  )
    return undefined;

  return layer;
};

/** Internal rollout entry point. Call after tracker initialization, before mounting UI. */
export const startDialogEventBridge = (
  apiKey: string,
  destination: "native-only" | "with-posthog" = "with-posthog",
  readMarket?: () => DialogMarket,
): DialogEventBridge | undefined => {
  const page = currentPageOptions();
  if (page?.apiKey !== apiKey) return undefined;
  const supported: boolean = supportsDialogBridge();
  if (!supported) return undefined;
  const active = pageBridge();
  if (active !== undefined) return active;
  const layer = availableLayer();
  if (layer === undefined) return undefined;

  return createBridge(layer, destination === "native-only", readMarket);
};
