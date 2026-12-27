import { consent, init, type TrackedEventName } from "@askdialog/tracker";
import { type PageOptions, reservePage } from "@askdialog/tracker/registry";
import { config } from "./config";
import { trackSdkEvent } from "./events/trackSdkEvent";

export type TrackingOwner = NonNullable<PageOptions["commerceSource"]>;

export interface CreateDialogOptions
  extends Pick<
    PageOptions,
    "apiKey" | "platform" | "locale" | "countryCode" | "currency"
  > {
  /**
   * Defaults to the pixel on Shopify and the SDK elsewhere. Specify exceptions
   * on the first call. The first explicit owner wins across clients.
   */
  tracking?: {
    /** SDK and GTM share one automatic view. Its source locks on first send. */
    pageViews?: TrackingOwner;
    /** Only the SDK owner forwards commerce calls made through this client. */
    commerce?: TrackingOwner;
  };
}

export interface DialogClient {
  consent(granted: boolean): void;
  track(name: TrackedEventName, params?: Record<string, unknown>): void;
}

const reserve = (options?: CreateDialogOptions) => {
  const { apiKey, platform, locale, countryCode, currency, tracking } =
    options ?? { apiKey: "" };
  const views = tracking?.pageViews;
  const enabled = views === "sdk" || views === "gtm";

  return reservePage({
    apiKey,
    platform,
    locale,
    countryCode,
    currency,
    pageViews: enabled || views === "shopify-pixel" ? enabled : undefined,
    pageViewSource: enabled ? views : undefined,
    commerceSource: tracking?.commerce,
  });
};

/** Start the shared tracker without mounting UI. A refused client stays inert. */
export const createDialog = (options: CreateDialogOptions): DialogClient => {
  const page = reserve(options);
  if (page === undefined) {
    return { consent: () => undefined, track: () => undefined };
  }

  init({
    apiKey: page.apiKey,
    apiUrl: config.monolithApiUrl,
    pageViews:
      page.pageViews ?? (page.platform === "shopify" ? false : undefined),
    source: page.pageViewSource,
  });

  return {
    consent,
    track(name, params) {
      const owner =
        page.commerceSource ??
        (page.platform === "shopify" ? "shopify-pixel" : "sdk");
      trackSdkEvent(name, params, owner);
    },
  };
};
