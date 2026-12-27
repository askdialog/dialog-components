import { warn } from "./browser/warn.js";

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

/** Claim the page before starting a client. No window means no shared state. */
export const reservePage = (
  options: PageOptions,
): Readonly<PageOptions> | undefined => {
  if (typeof window === "undefined") {
    return undefined;
  }
  const apiKey = options?.apiKey;
  if (
    typeof apiKey !== "string" ||
    apiKey.trim() === "" ||
    Array.isArray(options)
  ) {
    warn("A non-empty API key is required.");

    return undefined;
  }
  const page: DialogPage = window;
  const reservation = (page[registryKey] ??= { apiKey });
  if (reservation.apiKey !== apiKey) {
    warn("Another API key already owns this page. Ignoring initialization.");

    return undefined;
  }

  // Only explicit shared options belong here. Consumers apply defaults on read.
  for (const field of [
    "platform",
    "locale",
    "countryCode",
    "currency",
  ] as const) {
    const value = options[field];
    if (typeof value === "string" && value.trim() !== "") {
      reservation[field] ??= value;
    }
  }
  if (typeof options.pageViews === "boolean") {
    reservation.pageViews ??= options.pageViews;
  }

  return reservation;
};
