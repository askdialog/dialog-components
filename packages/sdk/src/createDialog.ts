import type { ConsentOptions, TrackedEventName } from "@askdialog/tracker";
import type { PageOptions } from "@askdialog/tracker/registry";
import { type BlockClient, createBlockClient } from "./services/blockClient";
import { startDialogEventBridge } from "./events/bridge";
import {
  type ClientSearchOptions,
  loadClientSearch,
} from "./search/clientSearch";
import type { SearchController } from "./search/types";
import { reserveClientPage, startTracking } from "./services/client";
import {
  type LoadAssistantOptions,
  requestAssistant,
} from "./services/assistantLoad";
import { clearCurrentProduct, setCurrentProduct } from "./services/pageProduct";
import {
  mountClientBlock,
  type ProductBlockHandle,
  type ProductBlockOptions,
} from "./services/productBlock";

export type {
  LoadAssistantOptions,
  ClientSearchOptions,
  ProductBlockHandle,
  ProductBlockOptions,
};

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

export interface DialogClient {
  /** Headless product questions for custom renderers. Inactive clients have no block. */
  readonly productBlock: BlockClient | undefined;
  /** Share the first assistant's options. Resolves on readiness, rejects on script failure or after 60s. */
  loadAssistant(options?: LoadAssistantOptions): Promise<void>;
  /** Replace the block on this target without changing the page product. */
  mountProductBlock(
    target: HTMLElement,
    options: ProductBlockOptions,
  ): ProductBlockHandle;
  /** Declare the page product on each navigation, even before the assistant loads. */
  setCurrentProduct(productId: string, variantId?: string): void;
  /** Call on navigation to a non-product page. */
  clearCurrentProduct(): void;
  /** Load an independent controller. For a direct link, pass initialVisitor from prepareSearchVisitor(query). */
  createSearchController(
    options: ClientSearchOptions,
  ): Promise<SearchController>;
  consent(granted: boolean, options?: ConsentOptions): void;
  track(name: TrackedEventName, params?: Record<string, unknown>): void;
}

const reserve = (options?: CreateDialogOptions) => {
  const { apiKey, platform, locale, countryCode, currency, tracking } =
    options ?? { apiKey: "" };
  const { pageViews: views, commerce, commerceOverrides } = tracking ?? {};
  const enabled = views === "sdk" || views === "gtm";

  return reserveClientPage({
    apiKey,
    platform,
    locale,
    countryCode,
    currency,
    pageViews: enabled || views === "shopify-pixel" ? enabled : undefined,
    pageViewSource: enabled ? views : undefined,
    commerceSource: commerce,
    commerceOverrides,
  });
};

/** Start the shared tracker without mounting UI. A refused client stays inert. */
export const createDialog = (options: CreateDialogOptions): DialogClient => {
  const page = reserve(options);
  const loadAssistant = (settings?: LoadAssistantOptions) =>
    requestAssistant(page, settings);
  const mountProductBlock: DialogClient["mountProductBlock"] = (
    target,
    block,
  ) => mountClientBlock(page, target, block);
  const createSearchController = (search: ClientSearchOptions) =>
    loadClientSearch(page, search);
  if (page === undefined) {
    return {
      productBlock: undefined,
      consent: () => undefined,
      track: () => undefined,
      setCurrentProduct: () => undefined,
      clearCurrentProduct: () => undefined,
      mountProductBlock,
      createSearchController,
      loadAssistant,
    };
  }

  const client = startTracking(page);
  startDialogEventBridge(page.apiKey);

  return {
    ...client,
    productBlock: createBlockClient(page),
    mountProductBlock,
    loadAssistant,
    createSearchController,
    setCurrentProduct: (productId, variantId) =>
      setCurrentProduct(page.apiKey, productId, variantId),
    clearCurrentProduct: () => clearCurrentProduct(page.apiKey),
  };
};
