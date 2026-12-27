import { warn } from "./warn.js";

const registryKey = Symbol.for("@askdialog/page/v1");

export interface PageOptions {
  apiKey: string;
  platform?: string;
  locale?: string;
  countryCode?: string;
  currency?: string;
  pageViews?: boolean;
}

type DialogPage = Window & { [registryKey]?: PageOptions };

export const pageViewsDisabled = (): boolean => {
  const page: DialogPage = window;

  return page[registryKey]?.pageViews === false;
};

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

export const hasPageKey = (options: unknown): options is PageOptions =>
  typeof options === "object" &&
  options !== null &&
  !Array.isArray(options) &&
  "apiKey" in options &&
  isText(options.apiKey);

// Consumers apply defaults on read. Only explicit shared options belong here.
const fillOptions = (reservation: PageOptions, options: PageOptions): void => {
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
  if (typeof options.pageViews === "boolean") {
    reservation.pageViews ??= options.pageViews;
  }
};

/** Claim the page before starting a client. No window means no shared state. */
export const reservePage = (
  options: PageOptions,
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
  const reservation = (page[registryKey] ??= { apiKey });
  if (reservation.apiKey !== apiKey) {
    warn("Another API key already owns this page. Ignoring initialization.");

    return undefined;
  }

  fillOptions(reservation, options);

  return reservation;
};
