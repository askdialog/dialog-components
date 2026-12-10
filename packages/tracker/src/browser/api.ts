import { collectorUrl, DEFAULT_API_URL } from "../core/collector.js";
import {
  createStorefrontEvent,
  STOREFRONT_SOURCES,
  type StorefrontSource,
} from "../core/envelope.js";
import {
  isTrackedEventName,
  type TrackedEventName,
} from "../core/eventNames.js";
import { currentContext, currentPage } from "./page.js";
import { denyConsent, grantConsent, hold, start } from "./tracker.js";

export { identifiers, type TrackerIdentifiers } from "./tracker.js";

export interface InitOptions {
  apiKey: string;
  // Undocumented: another API origin, for staging or a local stack.
  apiUrl?: string;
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

export const init = (options: InitOptions): void => {
  try {
    const { apiKey, apiUrl } = isRecord(options) ? options : {};
    if (!isNonEmptyString(apiKey)) {
      warn("init takes { apiKey }.");

      return;
    }
    start(collectorUrl(isNonEmptyString(apiUrl) ? apiUrl : DEFAULT_API_URL));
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
    // Built now, so a held event keeps the page it happened on.
    const event = createStorefrontEvent({
      name: value,
      properties: snapshot(params),
      page: currentPage(),
      context: currentContext(),
    });
    hold(event, isSource(source) ? source : DEFAULT_SOURCE);
  } catch {
    // Never throws on the host page.
  }
};
