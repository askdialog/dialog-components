import { collectorUrl } from "../core/collector.js";
import {
  attributeStorefrontEvent,
  type StorefrontSource,
  type StorefrontVisitor,
  type UnattributedStorefrontEvent,
} from "../core/envelope.js";
import { sendStorefrontEvent } from "../core/sender.js";
import { forgetDialogIdentity, readDialogIdentity } from "./identity.js";
import { currentPageViewId } from "./page.js";
import { fetchRemoteConfig, type RemoteConfig } from "./remoteConfig.js";

// Bound the queue while waiting for consent or remote config.
const MAX_HELD_EVENTS = 50;

interface HeldEvent {
  event: UnattributedStorefrontEvent;
  source: StorefrontSource;
}

let collector: string | undefined;
let configRequest: Promise<RemoteConfig> | undefined;
let remoteConfig: RemoteConfig | undefined;
let consent: "pending" | "granted" | "denied" = "pending";
let withdrawalPending = false;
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

const sendInOrder = async (
  url: string,
  events: HeldEvent[],
  denialsAtFlush: number,
  organizationSlug: string | undefined,
): Promise<void> => {
  const granted = (): boolean =>
    consent === "granted" && denials === denialsAtFlush;
  for (const { event, source } of events) {
    // No stored cookie (refused, or unreadable), no event; the next ones go on.
    const identity = granted()
      ? await readDialogIdentity().catch(() => undefined)
      : undefined;
    if (!granted()) {
      return;
    }
    if (identity !== undefined) {
      void sendStorefrontEvent(
        url,
        attributeStorefrontEvent(event, source, {
          ...identity,
          organization_slug: organizationSlug,
        }),
      );
    }
  }
};

const flush = (): void => {
  const url = collector;
  const config = remoteConfig;
  if (url === undefined || config === undefined || config.ignored) {
    return;
  }
  if (withdrawalPending) {
    withdrawalPending = false;
    enqueue(forgetDialogIdentity);
  }
  if (consent !== "granted" || heldEvents.length === 0) {
    return;
  }
  const events = heldEvents.splice(0);
  const denialsAtFlush = denials;
  enqueue(() =>
    sendInOrder(url, events, denialsAtFlush, config.organizationSlug),
  );
};

// The first init wins.
export const start = (apiUrl: string, apiKey: string): boolean => {
  if (collector !== undefined) {
    return false;
  }
  collector = collectorUrl(apiUrl);
  configRequest = fetchRemoteConfig(apiUrl, apiKey).then((config) => {
    remoteConfig = config;
    if (config.ignored) {
      heldEvents.length = 0;
    }
    flush();

    return config;
  });

  return true;
};

export const grantConsent = (): void => {
  consent = "granted";
  flush();
};

// A banner often reports its default denial before restoring the shopper's choice:
// only a withdrawal after a grant deletes the identifiers.
export const denyConsent = (): void => {
  const withdrawn = consent === "granted";
  consent = "denied";
  denials += 1;
  heldEvents.length = 0;
  if (withdrawn) {
    withdrawalPending = true;
    flush();
  }
};

export type TrackerIdentifiers = {
  page_view_id: string;
} & Partial<StorefrontVisitor>;

export const identifiers = async (): Promise<TrackerIdentifiers> => {
  const page_view_id = currentPageViewId();
  if (configRequest === undefined || consent !== "granted") {
    return { page_view_id };
  }
  const denialsAtRead = denials;
  const config = await configRequest;
  if (config.ignored) {
    return { page_view_id };
  }
  const stillGranted = (): boolean => denials === denialsAtRead;
  const identity = await enqueue(async () =>
    stillGranted() ? readDialogIdentity() : undefined,
  );

  return stillGranted() ? { page_view_id, ...identity } : { page_view_id };
};

export const hold = (
  event: UnattributedStorefrontEvent,
  source: StorefrontSource,
): void => {
  if (
    remoteConfig?.ignored === true ||
    consent === "denied" ||
    heldEvents.length >= MAX_HELD_EVENTS
  ) {
    return;
  }
  heldEvents.push({ event, source });
  flush();
};
