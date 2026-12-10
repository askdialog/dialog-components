import { collectorUrl, DEFAULT_API_URL } from "../core/collector.js";
import { STOREFRONT_SOURCES, type StorefrontSource } from "../core/envelope.js";
import {
  isTrackedEventName,
  type StorefrontEventName,
  type TrackedEventName,
} from "../core/eventNames.js";
import {
  captureEventContext,
  currentContext,
  type EventContext,
} from "./page.js";
import { watchPageViews } from "./pageViews.js";
import { denyConsent, grantConsent, hold, start } from "./tracker.js";

export { identifiers, type TrackerIdentifiers } from "./tracker.js";

export interface InitOptions {
  apiKey: string;
  pageViews?: boolean;
  // Undocumented: another API origin, for staging or a local stack.
  apiUrl?: string;
  // Undocumented: the producer of automatic page views.
  source?: StorefrontSource;
}

export interface TrackOptions {
  source?: StorefrontSource;
  eventContext?: EventContext;
}

const DEFAULT_SOURCE: StorefrontSource = "sdk";

// Every call runs on the merchant's page: a mistake warns, nothing throws.
const warn = (message: string): void => {
  try {
    console.warn(`[@askdialog/tracker] ${message}`);
  } catch {
    // No console.
  }
};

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
  eventContext?: EventContext,
): void => {
  const { page, page_view_id, time } = eventContext ?? captureEventContext();
  const {
    page_location,
    page_title,
    page_referrer,
    viewport_width,
    viewport_height,
  } = page;
  const pageFields = {
    page_location,
    page_title,
    page_referrer,
    viewport_width,
    viewport_height,
  };
  hold(
    {
      name,
      properties:
        eventContext === undefined
          ? properties
          : { ...properties, ...pageFields },
      page: pageFields,
      context: currentContext(page_view_id),
      time,
    },
    source,
  );
};

export const init = (options: InitOptions): void => {
  try {
    const { apiKey, apiUrl, pageViews, source } = isRecord(options)
      ? options
      : {};
    if (!isNonEmptyString(apiKey)) {
      warn("init takes { apiKey }.");

      return;
    }
    const pageViewSource = readPageViewSource(source);
    const url = collectorUrl(
      isNonEmptyString(apiUrl) ? apiUrl : DEFAULT_API_URL,
    );
    if (start(url, apiKey) && pageViews !== false) {
      watchPageViews((properties) =>
        record("page_view", properties, pageViewSource),
      );
    }
  } catch {
    // Never throws on the host page.
  }
};

export const consent = (granted: boolean): void => {
  try {
    const value: unknown = granted;
    if (value === true) {
      grantConsent();
    } else if (value === false) {
      denyConsent();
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
  sourceOrOptions?: StorefrontSource | TrackOptions,
): void => {
  try {
    const value: unknown = name;
    if (!isTrackedEventName(value)) {
      warn(
        `"${String(value)}" is not sent: track takes the GA4 commerce events and names starting with dialog_.`,
      );

      return;
    }
    const options: TrackOptions | undefined =
      typeof sourceOrOptions === "string"
        ? { source: sourceOrOptions }
        : sourceOrOptions;
    const source = options?.source;
    record(
      value,
      snapshot(params),
      isSource(source) ? source : DEFAULT_SOURCE,
      options?.eventContext,
    );
  } catch {
    // Never throws on the host page.
  }
};
