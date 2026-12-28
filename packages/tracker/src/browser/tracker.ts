import {
  attributeStorefrontEvent,
  storefrontEventType,
  type StorefrontSource,
  type StorefrontVisitor,
  type UnattributedStorefrontEvent,
} from "../core/envelope.js";
import { cancelDeliveries, sendStorefrontEvent } from "../core/sender.js";
import { forgetDialogIdentity, readDialogIdentity } from "./identity.js";
import { pageViewsDisabled } from "./registry.js";
import { resolveEventSource } from "./pageViews.js";
import { currentPageViewId } from "./page.js";

// Consent may never come: hold a page's worth, not a session's.
const MAX_HELD_EVENTS = 50;

interface HeldEvent {
  event: UnattributedStorefrontEvent;
  source: StorefrontSource;
}

interface Collector {
  url: string;
  apiKey: string;
}

let collector: Collector | undefined;
let consent: "pending" | "granted" | "denied" = "pending";
// Counts the denials, so a chain started before one stops.
let denials = 0;
const heldEvents: HeldEvent[] = [];

// Events leave in order, and withdrawals delete cookies after any read in flight.
let chain: Promise<unknown> = Promise.resolve();

const enqueue = <T>(step: () => Promise<T>): Promise<T | undefined> => {
  const result = chain.then(step).catch(() => undefined);
  chain = result;

  return result;
};

const suppressedView = (event: UnattributedStorefrontEvent): boolean =>
  event.type === storefrontEventType("page_view") && pageViewsDisabled();

const sendInOrder = async (
  { url, apiKey }: Collector,
  events: HeldEvent[],
  denialsAtFlush: number,
): Promise<void> => {
  const granted = (): boolean =>
    consent === "granted" && denials === denialsAtFlush;
  for (const { event, source } of events) {
    // A second client can opt out while a default page view waits for consent.
    if (suppressedView(event)) continue;
    // No stored cookie (refused, or unreadable), no event; the next ones go on.
    const identity = granted()
      ? await readDialogIdentity().catch(() => undefined)
      : undefined;
    if (!granted()) {
      return;
    }
    if (identity !== undefined && !suppressedView(event)) {
      const producer = resolveEventSource(event.type, source);
      void sendStorefrontEvent(
        url,
        attributeStorefrontEvent(event, producer, identity),
        apiKey,
      );
    }
  }
};

const flush = (): void => {
  const destination = collector;
  if (destination === undefined || consent !== "granted") {
    return;
  }
  const events = heldEvents.splice(0);
  const denialsAtFlush = denials;
  enqueue(() => sendInOrder(destination, events, denialsAtFlush));
};

let startup: "pending" | "ready" | "failed" = "pending";
const listeners = new Set<() => void>();

export const readiness = {
  current: (): "ready" | "pending" | "unavailable" => {
    if (consent === "denied" || startup === "failed") {
      return "unavailable";
    }

    return startup === "ready" && consent === "granted" ? "ready" : "pending";
  },
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);

    return () => listeners.delete(listener);
  },
};

const notify = (): void => listeners.forEach((listener) => listener());

export const failStart = (): void => {
  if (startup !== "ready") {
    startup = "failed";
    notify();
  }
};

// The first init wins.
export const start = (
  url: string,
  apiKey: string,
  setupPageViews: () => void,
): void => {
  if (collector !== undefined) {
    return;
  }
  startup = "pending";
  collector = { url, apiKey };
  flush();
  setupPageViews();
  startup = "ready";
  notify();
};

export const grantConsent = (): void => {
  consent = "granted";
  flush();
  notify();
};

// A banner often reports its default denial before restoring the shopper's choice:
// only a withdrawal after a grant deletes the identifiers.
export const denyConsent = (): void => {
  const withdrawn = consent === "granted";
  consent = "denied";
  denials += 1;
  heldEvents.length = 0;
  if (withdrawn) {
    cancelDeliveries();
    enqueue(forgetDialogIdentity);
  }
  notify();
};

export type TrackerIdentifiers = {
  page_view_id: string;
} & Partial<StorefrontVisitor>;

type VisitorListener = (visitor: string | undefined) => void;
const visitorListeners = new Set<VisitorListener>();

export const subscribeVisitor = (listener: VisitorListener): (() => void) => {
  visitorListeners.add(listener);

  return () => visitorListeners.delete(listener);
};

export const identifiers = async (): Promise<TrackerIdentifiers> => {
  const page_view_id = currentPageViewId();
  if (collector === undefined || consent !== "granted") {
    return { page_view_id };
  }
  const denialsAtRead = denials;
  const stillGranted = (): boolean => denials === denialsAtRead;
  const identity = await enqueue(async () =>
    stillGranted() ? readDialogIdentity() : undefined,
  );

  for (const listener of visitorListeners) {
    if (!stillGranted()) {
      return { page_view_id };
    }
    listener(identity?.dialog_visitor_id);
  }

  return stillGranted() ? { page_view_id, ...identity } : { page_view_id };
};

export const hold = (
  event: UnattributedStorefrontEvent,
  source: StorefrontSource,
): void => {
  if (consent === "denied" || suppressedView(event)) {
    return;
  }
  if (heldEvents.length >= MAX_HELD_EVENTS) {
    if (!pageViewsDisabled()) return;
    const suppressed = heldEvents.findIndex((item) =>
      suppressedView(item.event),
    );
    if (suppressed === -1) return;
    heldEvents.splice(suppressed, 1);
  }
  heldEvents.push({ event, source });
  flush();
};
