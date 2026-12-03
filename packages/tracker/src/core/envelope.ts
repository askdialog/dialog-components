import { uuidv7 } from "uuidv7";

export const STOREFRONT_EVENT_TYPE_PREFIX = "com.dialog.storefront.";

// The GA4 commerce events, the page view the tracker sends itself, and Dialog's own events.
export type StorefrontEventName =
  | "page_view"
  | "view_item_list"
  | "view_item"
  | "add_to_cart"
  | "remove_from_cart"
  | "view_cart"
  | "begin_checkout"
  | "add_shipping_info"
  | "add_payment_info"
  | "purchase"
  | `dialog_${string}`;

export interface StorefrontPage {
  page_location: string;
  page_title?: string;
  page_referrer?: string;
  viewport_width?: number;
  viewport_height?: number;
}

// The fields below dialog_visitor_id are optional: not every producer knows them.
export type StorefrontEventContext = StorefrontPage & {
  shop_domain: string;
  dialog_visitor_id?: string;
  // A reference only: the lake computes its own sessions.
  dialog_session_id?: string;
  organization_slug?: string;
  // One per page display, shared by every event of that page.
  page_view_id?: string;
  // One per browser tab, kept across its pages and reloads.
  window_id?: string;
  browser_language?: string;
  // IANA, e.g. Europe/Paris.
  timezone?: string;
  screen_width?: number;
  screen_height?: number;
  source_version?: string;
};

// A CloudEvents 1.0 envelope.
export interface StorefrontEvent {
  specversion: "1.0";
  id: string;
  // The producer that sent the event: `pixel`, `gtm`.
  source: string;
  type: `${typeof STOREFRONT_EVENT_TYPE_PREFIX}${string}`;
  // ISO 8601.
  time: string;
  data: {
    context: StorefrontEventContext;
    properties: Record<string, unknown>;
  };
}

// Created when the event happens; its source, visitor and organization may only be known later.
export type UnattributedStorefrontEvent = Omit<StorefrontEvent, "source">;

export interface StorefrontVisitor {
  dialog_visitor_id: string;
  dialog_session_id?: string;
  window_id?: string;
}

// The organization may only be known once the producer's config has answered.
export type StorefrontAttribution = StorefrontVisitor & {
  organization_slug?: string;
};

export interface StorefrontEventInput {
  name: StorefrontEventName;
  properties: Record<string, unknown>;
  page: StorefrontPage;
  context: Omit<StorefrontEventContext, keyof StorefrontPage>;
  // A producer whose platform already names and dates the event (Shopify) keeps them.
  id?: string;
  time?: string;
}

export const storefrontEventType = <Name extends StorefrontEventName>(
  name: Name,
): `${typeof STOREFRONT_EVENT_TYPE_PREFIX}${Name}` =>
  `${STOREFRONT_EVENT_TYPE_PREFIX}${name}`;

// GA4 passes the page fields among the properties: there they override the page's own and move to data.context.
export const createStorefrontEvent = ({
  name,
  properties,
  page,
  context,
  id,
  time,
}: StorefrontEventInput): UnattributedStorefrontEvent => {
  const {
    page_location,
    page_title,
    page_referrer,
    viewport_width,
    viewport_height,
    ...ownProperties
  } = { ...page, ...properties };

  return {
    specversion: "1.0",
    id: id ?? uuidv7(),
    type: storefrontEventType(name),
    time: time ?? new Date().toISOString(),
    data: {
      context: {
        ...context,
        page_location,
        page_title,
        page_referrer,
        viewport_width,
        viewport_height,
      },
      properties: ownProperties,
    },
  };
};

export const attributeStorefrontEvent = (
  event: UnattributedStorefrontEvent,
  source: string,
  attribution: StorefrontAttribution,
): StorefrontEvent => ({
  ...event,
  source,
  data: { ...event.data, context: { ...event.data.context, ...attribution } },
});
