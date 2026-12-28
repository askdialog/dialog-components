import { currentPageOptions } from "./registry.js";

export interface ConsentOptions {
  source?:
    | "shopify"
    | "cmp"
    | "onetrust"
    | "declared"
    | "persisted"
    | "sdk"
    | "gtm";
  /** Epoch milliseconds when a delayed decision was observed, before any async work. */
  observedAt?: number;
}

type Listener = (granted: boolean) => void;

interface Decision {
  granted: boolean;
  observedAt: number;
  withdrawn?: boolean;
  source?: ConsentOptions["source"];
}

type ShopifyWindow = Window & {
  Shopify?: {
    customerPrivacy?: { analyticsProcessingAllowed?: () => boolean };
  };
};

let current: Decision | undefined;
let lastRemote: Decision | undefined;
let channel: BroadcastChannel | undefined;
const listeners = new Set<Listener>();

export const hasConsent = (): boolean | undefined => current?.granted;

export const subscribeConsent = (listener: Listener): (() => void) => {
  const report: Listener = (granted) => {
    try {
      listener(granted);
    } catch {
      // A broken adapter cannot prevent another one from observing withdrawal.
    }
  };
  listeners.add(report);
  if (current !== undefined) report(current.granted);

  return () => listeners.delete(report);
};

const isFallback = (source: ConsentOptions["source"]): boolean =>
  source === "declared" || source === "persisted";

const shopifyAllows = (
  shopify: NonNullable<ShopifyWindow["Shopify"]>,
): boolean => {
  try {
    return shopify.customerPrivacy?.analyticsProcessingAllowed?.() === true;
  } catch {
    return false;
  }
};

const platformAllowsGrant = (source: ConsentOptions["source"]): boolean => {
  // Older widgets relay a boolean without naming the platform that decided it.
  const shopify = (window as ShopifyWindow).Shopify;
  if (shopify !== undefined) return shopifyAllows(shopify);

  return (
    currentPageOptions()?.platform !== "shopify" ||
    source === undefined ||
    source === "shopify"
  );
};

const canGrant = (source: ConsentOptions["source"]): boolean =>
  (!isFallback(source) || current === undefined) && platformAllowsGrant(source);

const isStale = (
  observedAt: number,
  granted: boolean,
  remote: boolean,
): boolean => {
  if (!Number.isFinite(observedAt) || observedAt > Date.now()) return true;
  if (current === undefined) return false;

  if (observedAt !== current.observedAt) return observedAt < current.observedAt;

  // Preserve channel order for rapid regrants. A local refusal wins ties.
  return granted && !(remote && current === lastRemote);
};

const publish = (decision: Decision): void => {
  try {
    channel?.postMessage(decision);
  } catch {
    // Local consent still applies if messaging becomes unavailable.
  }
};

type OnDecision = (granted: boolean, withdrawal?: "local" | "remote") => void;

const notify = (granted: boolean): void => {
  for (const listener of listeners) {
    if (current?.granted !== granted) break;
    listener(granted);
  }
};

const withdrawalOrigin = (decision: Decision) =>
  decision.withdrawn === true ? "remote" : "local";

const accept = (
  decision: Decision,
  onDecision: OnDecision,
  broadcast: boolean,
): void => {
  const { granted } = decision;
  const previous = current?.granted;
  current = decision;
  // Repeat denials still invalidate pending Search reads on older clients.
  if (granted && previous === true) return;
  onDecision(
    granted,
    previous === true ? withdrawalOrigin(decision) : undefined,
  );
  if (previous === granted || current !== decision) return;
  if (broadcast)
    publish({
      granted,
      observedAt: decision.observedAt,
      withdrawn: previous === true,
    });
  notify(granted);
};

export const decideConsent = (
  granted: boolean,
  onDecision: OnDecision,
  { source, observedAt }: ConsentOptions = {},
): void => {
  if (observedAt !== undefined && isStale(observedAt, granted, false)) return;
  if (granted && !canGrant(source)) return;
  accept(
    { granted, source, observedAt: observedAt ?? Date.now() },
    onDecision,
    !isFallback(source),
  );
};

const receive = (data: Decision | null, onDecision: OnDecision): void => {
  if (
    typeof data?.granted !== "boolean" ||
    isStale(data.observedAt, data.granted, true)
  )
    return;
  if (data.granted && !platformAllowsGrant(undefined)) return;
  lastRemote = data;
  accept(data, onDecision, false);
};

export const connectConsent = (
  apiKey: string,
  onDecision: OnDecision,
): void => {
  if (current?.granted === true && !platformAllowsGrant(current.source))
    current = undefined;
  try {
    channel = new window.BroadcastChannel("@askdialog/consent/" + apiKey);
    channel.onmessage = ({ data }: MessageEvent<Decision>) =>
      receive(data, onDecision);
  } catch {
    // Embedded contexts can block cross-tab messaging.
  }
};
