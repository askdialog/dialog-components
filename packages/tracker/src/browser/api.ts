import { collectorUrl, DEFAULT_API_URL } from "../core/collector.js";
import {
  createStorefrontEvent,
  STOREFRONT_SOURCES,
  type StorefrontSource,
} from "../core/envelope.js";
import {
  isTrackedEventName,
  type StorefrontEventName,
  type TrackedEventName,
} from "../core/eventNames.js";
import { type ConsentOptions, decideConsent } from "./consent.js";
import { currentContext, currentPage } from "./page.js";
import {
  claimPageViewSource,
  isViewSource,
  type PageOptions,
} from "./registry.js";
import { warn } from "./warn.js";
import { watchPageViews } from "./pageViews.js";
import { failStart, hold, onDecision, start } from "./tracker.js";

export { identifiers, type TrackerIdentifiers } from "./tracker.js";

export interface InitOptions
  extends Pick<
    PageOptions,
    "apiKey" | "platform" | "pageViews" | "commerceSource" | "commerceOverrides"
  > {
  // Undocumented: another API origin, for staging or a local stack.
  apiUrl?: string;
  // Undocumented: the producer of automatic page views.
  source?: StorefrontSource;
}

const DEFAULT_SOURCE: StorefrontSource = "sdk";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value !== "";

// The params as they are now: a held event must not follow later changes to a cart array.
const snapshot = (params: unknown): Record<string, unknown> =>
  isRecord(params)
    ? (JSON.parse(JSON.stringify(params)) as Record<string, unknown>)
    : {};

const isSource = (value: unknown): value is StorefrontSource =>
  (STOREFRONT_SOURCES as readonly unknown[]).includes(value);

export const eventSource = (value: unknown): StorefrontSource =>
  isSource(value) ? value : DEFAULT_SOURCE;

const readPageViewSource = (value: unknown): StorefrontSource | undefined => {
  if (isSource(value)) {
    return value;
  }
  if (value !== undefined) {
    warn(`init source must be one of ${STOREFRONT_SOURCES.join(", ")}.`);
  }

  return undefined;
};

const record = (
  name: StorefrontEventName,
  properties: Record<string, unknown>,
  source: StorefrontSource = DEFAULT_SOURCE,
): void => {
  // Built now, so a held event keeps the page it happened on.
  const event = createStorefrontEvent({
    name,
    properties,
    page: currentPage(),
    context: currentContext(),
  });
  hold(event, source);
};

export const init = (options: InitOptions): void => {
  try {
    const { apiKey, apiUrl, pageViews, source } = options;
    const pageViewSource = readPageViewSource(source);
    const url = collectorUrl(
      isNonEmptyString(apiUrl) ? apiUrl : DEFAULT_API_URL,
    );
    const producer = isViewSource(pageViewSource)
      ? claimPageViewSource(pageViewSource)
      : pageViewSource;
    start(url, apiKey, () => {
      if (pageViews !== false) {
        watchPageViews((properties) =>
          record("page_view", properties, producer),
        );
      }
    });
  } catch {
    failStart();
  }
};

export const consent = (granted: boolean, options?: ConsentOptions): void => {
  try {
    const value: unknown = granted;
    if (typeof value === "boolean") {
      decideConsent(value, onDecision, options);
    } else {
      warn(`consent takes true or false, not ${String(value)}.`);
    }
  } catch {
    // Never throws on the host page.
  }
};

// Undocumented `source`: the producer that pushed the event, when not the merchant's code.
export const track = (
  name: TrackedEventName,
  params?: Record<string, unknown>,
  source?: StorefrontSource,
): void => {
  try {
    const value: unknown = name;
    if (!isTrackedEventName(value)) {
      warn(
        `"${String(value)}" is not sent: track takes the GA4 commerce events and names starting with dialog_.`,
      );

      return;
    }
    record(value, snapshot(params), source);
  } catch {
    // Never throws on the host page.
  }
};
