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
let connected = false;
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
  if (connected && current !== undefined) report(current.granted);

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

const announce = (decision: Decision, broadcast: boolean): void => {
  if (!connected) return;
  const { granted, observedAt, withdrawn } = decision;
  if (broadcast && !isFallback(decision.source)) {
    publish({ granted, observedAt, withdrawn });
  }
  notify(granted);
};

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
  if (broadcast) decision.withdrawn = previous === true;
  announce(decision, broadcast);
};

const checkGrant = (
  source: ConsentOptions["source"],
  onDecision: OnDecision,
): boolean => {
  if (platformAllowsGrant(source))
    return !isFallback(source) || current === undefined;
  // A fresh Shopify check can revoke a previously valid decision.
  if (
    current?.granted === true &&
    (window as ShopifyWindow).Shopify !== undefined
  ) {
    accept({ granted: false, observedAt: Date.now() }, onDecision, true);
  }

  return false;
};

export const decideConsent = (
  granted: boolean,
  onDecision: OnDecision,
  { source, observedAt }: ConsentOptions = {},
): void => {
  if (observedAt !== undefined && isStale(observedAt, granted, false)) return;
  if (granted && !checkGrant(source, onDecision)) return;
  accept(
    { granted, source, observedAt: observedAt ?? Date.now() },
    onDecision,
    true,
  );
};

const receive = (data: Decision | null, onDecision: OnDecision): void => {
  if (
    typeof data?.granted !== "boolean" ||
    isStale(data.observedAt, data.granted, true)
  )
    return;
  if (data.granted && !checkGrant(undefined, onDecision)) return;
  lastRemote = data;
  accept(data, onDecision, false);
};

export const connectConsent = (
  apiKey: string,
  onDecision: OnDecision,
): void => {
  try {
    channel = new window.BroadcastChannel("@askdialog/consent/" + apiKey);
    channel.onmessage = ({ data }: MessageEvent<Decision>) =>
      receive(data, onDecision);
  } catch {
    // Embedded contexts can block cross-tab messaging.
  }
  // The key and platform are unknown before init. Only expose a validated decision.
  connected = true;
  if (current?.granted === true && !platformAllowsGrant(current.source))
    current = undefined;
  if (current !== undefined) announce(current, true);
};
