import * as trackerRegistry from "@askdialog/tracker/registry";
import type { PageOptions } from "@askdialog/tracker/registry";
import { startDialogEventBridge } from "./events/bridge";
import { reserveClientPage, startTracking } from "./services/client";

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
    /** Set exceptions alongside the initial owner, e.g. { purchase: "gtm" }. */
    commerceOverrides?: PageOptions["commerceOverrides"];
  };
}

export type StorefrontReservation =
  | { kind: "legacy"; page?: undefined }
  | {
      kind: "shared";
      page: Readonly<PageOptions>;
      /** Use the adapter build's API origin. An existing collector keeps its origin. */
      startTracking(apiUrl: string): ReturnType<typeof startTracking>;
    };

const pageOptions = (options?: CreateDialogOptions): PageOptions => {
  const { apiKey, platform, locale, countryCode, currency, tracking } =
    options ?? { apiKey: "" };
  const { pageViews: views, commerce, commerceOverrides } = tracking ?? {};
  const enabled = views === "sdk" || views === "gtm";

  return {
    apiKey,
    platform,
    locale,
    countryCode,
    currency,
    pageViews: enabled || views === "shopify-pixel" ? enabled : undefined,
    pageViewSource: enabled ? views : undefined,
    commerceSource: commerce,
    commerceOverrides,
  };
};

/** Reserve synchronously before reading commands. Keep legacy queues with their
 * original reader. A conflicting key receives no tracking capabilities. */
export const reserveStorefront = (
  options: CreateDialogOptions,
): StorefrontReservation | undefined => {
  const reservation = reserveClientPage(pageOptions(options));
  if (reservation === undefined) return undefined;
  if (reservation.kind === "legacy") return { kind: "legacy" };

  const { page } = reservation;

  return {
    kind: "shared",
    page,
    startTracking(apiUrl) {
      const client = startTracking(page, apiUrl);
      startDialogEventBridge(page.apiKey);

      return client;
    },
  };
};

// An older registry pinned by the host still needs the standalone tracker script.
const registry: Partial<typeof trackerRegistry> = trackerRegistry;

/** Call after startTracking(apiUrl) so a queued init cannot select the wrong
 * collector. A false result means the adapter still needs tracker.js. */
export const watchTrackerCommands = (): boolean =>
  registry.watchTrackerCommands?.() ?? false;
