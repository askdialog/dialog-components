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
  const page: DialogPage = window;

  const reservation = (page[registryKey] ??= { apiKey: options.apiKey });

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
