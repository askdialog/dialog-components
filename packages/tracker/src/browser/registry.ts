import type { StorefrontSource } from "../core/envelope.js";
import {
  COMMERCE_EVENT_NAMES,
  type CommerceEventName,
  isCommerceEventName,
} from "../core/eventNames.js";
import { warn } from "./warn.js";

export const MAX_PENDING_EVENTS = 50;
// Enable only after the collector and analytics readers are deployed.
export const REPORT_QUEUE_FILL: boolean = false;

const registryKey = Symbol.for("@askdialog/page/v1");

type CommerceOwner = "sdk" | "gtm" | "shopify-pixel";

export interface PageOptions {
  apiKey: string;
  platform?: string;
  locale?: string;
  countryCode?: string;
  currency?: string;
  pageViews?: boolean;
  pageViewSource?: "sdk" | "gtm";
  commerceSource?: CommerceOwner;
  commerceOverrides?: Partial<Record<CommerceEventName, CommerceOwner>>;
}

type DialogPage = Window & {
  [registryKey]?: PageOptions;
  __dialogTracker?: { supportsPageRegistry?: boolean };
  dialog?: { instance?: { apiKey?: string } };
};

export const pageViewsDisabled = (): boolean => {
  const page: DialogPage = window;

  return page[registryKey]?.pageViews === false;
};

type ViewSource = NonNullable<PageOptions["pageViewSource"]>;

// An implicit SDK view can still belong to GTM until the first send.
export const claimPageViewSource = (source: ViewSource): ViewSource => {
  const page: DialogPage = window;
  const reservation = page[registryKey];
  if (reservation === undefined) return source;

  return (reservation.pageViewSource ??= source);
};

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

export const hasPageKey = (options: unknown): options is PageOptions =>
  typeof options === "object" &&
  options !== null &&
  !Array.isArray(options) &&
  "apiKey" in options &&
  isText(options.apiKey);

export const isViewSource = (value: unknown): value is ViewSource =>
  value === "sdk" || value === "gtm";

const isCommerceOwner = (value: unknown): value is CommerceOwner =>
  value === "shopify-pixel" || isViewSource(value);

const fillOverrides = (
  reservation: PageOptions,
  overrides: PageOptions["commerceOverrides"],
): void => {
  if (overrides == null) return;
  for (const name of COMMERCE_EVENT_NAMES) {
    const owner = overrides[name];
    if (isCommerceOwner(owner)) {
      (reservation.commerceOverrides ??= {})[name] ??= owner;
    }
  }
};

const fillCommerce = (reservation: PageOptions, options: PageOptions): void => {
  if (reservation.commerceSource !== undefined) return;

  // Older SDKs recorded only the platform when the Shopify pixel owned commerce.
  if (reservation.platform === "shopify") {
    reservation.commerceSource = "shopify-pixel";

    return;
  }
  fillOverrides(reservation, options.commerceOverrides);
  if (isCommerceOwner(options.commerceSource)) {
    reservation.commerceSource = options.commerceSource;
  } else if ((reservation.platform ?? options.platform) === "shopify") {
    reservation.commerceSource = "shopify-pixel";
  }
};

export const currentPageOptions = (): Readonly<PageOptions> | undefined => {
  if (typeof window === "undefined") return undefined;
  const page: DialogPage = window;

  return page[registryKey];
};

export const allowsEvent = (
  name: unknown,
  source: StorefrontSource,
  page = currentPageOptions(),
): boolean => {
  if (!isCommerceEventName(name) || page === undefined) return true;
  const owner = page.commerceOverrides?.[name] ?? page.commerceSource;

  return owner === undefined ? page.platform !== "shopify" : owner === source;
};

const fillPageViews = (
  reservation: PageOptions,
  options: PageOptions,
): void => {
  if (isViewSource(options.pageViewSource)) {
    reservation.pageViewSource ??= options.pageViewSource;
  }
  if (typeof options.pageViews === "boolean") {
    reservation.pageViews ??= options.pageViews;
  } else if (reservation.platform === "shopify") {
    reservation.pageViews ??= false;
  }
};

const fillOptions = (reservation: PageOptions, options: PageOptions): void => {
  fillCommerce(reservation, options);
  for (const field of [
    "platform",
    "locale",
    "countryCode",
    "currency",
  ] as const) {
    const value = options[field];
    if (isText(value)) {
      reservation[field] ??= value;
    }
  }
  fillPageViews(reservation, options);
};

const hasOpaqueTracker = (page: DialogPage): boolean =>
  page[registryKey] === undefined &&
  page.__dialogTracker !== undefined &&
  page.__dialogTracker.supportsPageRegistry !== true;

const ownerKey = (page: DialogPage): string | undefined =>
  page[registryKey]?.apiKey ?? page.dialog?.instance?.apiKey;

export const resolvePageOptions = (
  options: PageOptions,
  caller: "tracker" | "client",
): Readonly<PageOptions> | undefined => {
  if (typeof window === "undefined") {
    return undefined;
  }
  if (!hasPageKey(options)) {
    warn("A non-empty API key is required.");

    return undefined;
  }
  const { apiKey } = options;
  const page: DialogPage = window;
  const activeKey = ownerKey(page);
  if (isText(activeKey) && activeKey !== apiKey) {
    warn("Another API key already owns this page. Ignoring initialization.");

    return undefined;
  }

  // A legacy init may start a pending collector or keep an earlier, hidden key.
  if (hasOpaqueTracker(page)) {
    if (caller === "tracker") return options;
    warn("Cannot verify the active tracker key. Ignoring page reservation.");

    return undefined;
  }
  const reservation = (page[registryKey] ??= { apiKey });
  fillOptions(reservation, options);

  return reservation;
};

/** Claim the page before starting a client. No window means no shared state. */
export const reservePage = (
  options: PageOptions,
): Readonly<PageOptions> | undefined => resolvePageOptions(options, "client");
