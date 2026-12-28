import {
  createStorefrontEvent,
  type StorefrontEvent,
  storefrontEventType,
  type StorefrontSource,
  type UnattributedStorefrontEvent,
} from "../core/envelope.js";
import {
  CONSENT_QUEUE_FILL,
  type TrackerDiagnosticProperties,
} from "../core/eventNames.js";
import { hasConsent } from "./consent.js";
import {
  MAX_PENDING_EVENTS,
  pageViewsDisabled,
  REPORT_QUEUE_FILL,
} from "./registry.js";

interface HeldEvent {
  event: UnattributedStorefrontEvent;
  source: StorefrontSource;
}

interface QueueFill {
  time: string;
  dropped: number;
}

export interface Pending {
  events: HeldEvent[];
  fill?: QueueFill;
}

let pending: Pending = { events: [] };

export const suppressedView = (event: UnattributedStorefrontEvent): boolean =>
  event.type === storefrontEventType("page_view") && pageViewsDisabled();

export const remainingPendingSlots = (): number =>
  MAX_PENDING_EVENTS -
  pending.events.filter(({ event }) => !suppressedView(event)).length;

const reserveSlot = (events: HeldEvent[]): boolean => {
  if (events.length < MAX_PENDING_EVENTS) return true;
  if (!pageViewsDisabled()) return false;
  const suppressed = events.findIndex((item) => suppressedView(item.event));
  if (suppressed === -1) return false;
  events.splice(suppressed, 1);

  return true;
};

const countSaturation = (time: string, accepted: boolean): void => {
  // A later opt-out can replace an automatic page view before the first drop.
  if (accepted && (pending.fill?.dropped ?? 0) === 0) {
    pending.fill = { time, dropped: 0 };
  } else if (!accepted && pending.fill !== undefined) {
    pending.fill.dropped++;
  }
};

export const holdPending = (
  event: UnattributedStorefrontEvent,
  source: StorefrontSource,
): boolean => {
  const consent = hasConsent();
  if (consent === false || suppressedView(event)) return false;
  const { events } = pending;
  const accepted = reserveSlot(events);
  if (accepted) events.push({ event, source });
  if (
    REPORT_QUEUE_FILL &&
    consent === undefined &&
    events.length === MAX_PENDING_EVENTS
  ) {
    countSaturation(event.time, accepted);
  }

  return accepted;
};

export const diagnosticEvent = ({
  time,
  dropped,
}: QueueFill): StorefrontEvent => ({
  ...createStorefrontEvent({
    name: CONSENT_QUEUE_FILL,
    time,
    properties: {
      dropped_count: dropped,
    } satisfies TrackerDiagnosticProperties[typeof CONSENT_QUEUE_FILL],
    page: { page_location: window.location.origin + "/" },
    context: { shop_domain: window.location.hostname },
  }),
  source: "sdk",
});

export const takePending = (): Pending => {
  if (
    REPORT_QUEUE_FILL &&
    pending.fill?.dropped === 0 &&
    pending.events.some(({ event }) => suppressedView(event))
  ) {
    pending.fill = undefined;
  }
  const snapshot = pending;
  pending = { events: [] };

  return snapshot;
};
