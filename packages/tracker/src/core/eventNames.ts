export const CONSENT_QUEUE_FILL = "dialog_consent_queue_fill";
export type TrackerDiagnosticProperties = {
  [CONSENT_QUEUE_FILL]: { dropped_count: number };
};

const DIALOG_EVENT_PREFIX = "dialog_";

// The GA4 commerce events `track` accepts.
export const COMMERCE_EVENT_NAMES = [
  "view_item_list",
  "view_item",
  "add_to_cart",
  "remove_from_cart",
  "view_cart",
  "begin_checkout",
  "add_shipping_info",
  "add_payment_info",
  "purchase",
] as const;

export type CommerceEventName = (typeof COMMERCE_EVENT_NAMES)[number];

export type TrackedEventName =
  | CommerceEventName
  | `${typeof DIALOG_EVENT_PREFIX}${string}`;

// `page_view` is the tracker's own: `track` refuses it.
export type StorefrontEventName = "page_view" | TrackedEventName;

export const isCommerceEventName = (name: unknown): name is CommerceEventName =>
  (COMMERCE_EVENT_NAMES as readonly unknown[]).includes(name);

export const isTrackedEventName = (name: unknown): name is TrackedEventName =>
  typeof name === "string" &&
  (isCommerceEventName(name) || name.startsWith(DIALOG_EVENT_PREFIX));
