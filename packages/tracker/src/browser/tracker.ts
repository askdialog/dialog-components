import { collectorUrl } from "../core/collector.js";
import {
  attributeStorefrontEvent,
  type StorefrontSource,
  type UnattributedStorefrontEvent,
} from "../core/envelope.js";
import { sendStorefrontEvent } from "../core/sender.js";
import { forgetDialogIdentity, readDialogIdentity } from "./identity.js";
import { fetchRemoteConfig, type RemoteConfig } from "./remoteConfig.js";

// Consent may never come: hold a page's worth, not a session's.
const MAX_HELD_EVENTS = 50;

interface HeldEvent {
  event: UnattributedStorefrontEvent;
  source: StorefrontSource;
}

let collector: string | undefined;
let remoteConfig: RemoteConfig | undefined;
let consent: "pending" | "granted" | "denied" = "pending";
let withdrawalPending = false;
// Counts the denials, so a chain started before one stops.
let denials = 0;
const heldEvents: HeldEvent[] = [];

// One chain: events leave in order, and a withdrawal deletes the cookies after the last
// event that read them, so no read in flight writes them again.
let chain: Promise<void> = Promise.resolve();

const enqueue = (step: () => Promise<void>): void => {
  chain = chain.then(step).catch(() => undefined);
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
export const start = (apiUrl: string, apiKey: string): void => {
  if (collector !== undefined) {
    return;
  }
  collector = collectorUrl(apiUrl);
  void fetchRemoteConfig(apiUrl, apiKey).then((config) => {
    remoteConfig = config;
    if (config.ignored) {
      heldEvents.length = 0;
    }
    flush();
  });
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

export const hold = (
  event: UnattributedStorefrontEvent,
  source: StorefrontSource,
): void => {
  const waitingForInitOrConsent =
    collector === undefined || consent !== "granted";
  if (
    remoteConfig?.ignored === true ||
    consent === "denied" ||
    (waitingForInitOrConsent && heldEvents.length >= MAX_HELD_EVENTS)
  ) {
    return;
  }
  heldEvents.push({ event, source });
  flush();
};
