import type { ConsentOptions, TrackedEventName } from "@askdialog/tracker";
import { config } from "./config";
import {
  type ClientSearchOptions,
  loadClientSearch,
  searchClient,
} from "./search/clientSearch";
import type { SearchController } from "./search/types";
import {
  type LoadAssistantOptions,
  requestAssistant,
} from "./services/assistantLoad";
import { type BlockClient, createBlockClient } from "./services/blockClient";
import { clearCurrentProduct, setCurrentProduct } from "./services/pageProduct";
import {
  mountClientBlock,
  type ProductBlockHandle,
  type ProductBlockOptions,
} from "./services/productBlock";
import { type CreateDialogOptions, reserveStorefront } from "./storefront";
import type { OpenedSearchParams } from "./types/searchAnalytics";

export type { CreateDialogOptions, TrackingOwner } from "./storefront";
export type {
  LoadAssistantOptions,
  ClientSearchOptions,
  ProductBlockHandle,
  ProductBlockOptions,
};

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
  /** Legacy Search signal for adapters opening before their controller loads. */
  trackOpenedSearch?(params: OpenedSearchParams): void;
  consent(granted: boolean, options?: ConsentOptions): void;
  track(name: TrackedEventName, params?: Record<string, unknown>): void;
}

/** Start the shared tracker without mounting UI. A refused client stays inert. */
export const createDialog = (options: CreateDialogOptions): DialogClient => {
  const reservation = reserveStorefront(options);
  const page = reservation?.page;
  const loadAssistant = (settings?: LoadAssistantOptions) =>
    requestAssistant(page, settings);
  const mountProductBlock: DialogClient["mountProductBlock"] = (
    target,
    block,
  ) => mountClientBlock(page, target, block);
  const createSearchController = (search: ClientSearchOptions) =>
    loadClientSearch(page, search);
  if (reservation?.kind !== "shared") {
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

  const client = reservation.startTracking(config.monolithApiUrl);

  return {
    ...client,
    trackOpenedSearch: (params) =>
      searchClient(reservation.page).trackOpenedSearch(params),
    productBlock: createBlockClient(reservation.page),
    mountProductBlock,
    loadAssistant,
    createSearchController,
    setCurrentProduct: (productId, variantId) =>
      setCurrentProduct(reservation.page.apiKey, productId, variantId),
    clearCurrentProduct: () => clearCurrentProduct(reservation.page.apiKey),
  };
};
