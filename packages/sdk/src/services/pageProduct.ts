import {
  currentPageOptions,
  type PageOptions,
} from "@askdialog/tracker/registry";
import type { CurrentProduct } from "../types/constructor";
import { getAssistantRoot } from "./assistantRoot";
import { conflictsWithInstallation } from "./client";

// Shared by separately bundled SDK clients. Null is an explicit non-product
// page, so a late constructor cannot restore a previous product.
const productKey = Symbol.for("@askdialog/page/product");
type ProductPage = Readonly<PageOptions> & {
  [productKey]?: CurrentProduct | null;
};

const validId = (id: string): boolean =>
  typeof id === "string" && id.trim() !== "";

export const validateProduct = (
  product?: CurrentProduct,
): CurrentProduct | undefined => {
  if (product === undefined || validId(product.id)) return product;
  console.error(
    "Dialog: `product.id` must be a non-empty string; ignoring the constructor option.",
  );

  return undefined;
};

export const initialProduct = (
  fallback?: CurrentProduct,
): CurrentProduct | undefined => {
  const page: ProductPage | undefined = currentPageOptions();
  if (page === undefined) return fallback;
  if (page[productKey] === undefined && fallback !== undefined) {
    page[productKey] = { ...fallback };
  }

  return page[productKey] ?? undefined;
};

const productRoot = (apiKey: string): HTMLElement | null => {
  const root = getAssistantRoot();
  if (root === null || conflictsWithInstallation(apiKey, root)) return null;

  return root;
};

export const pageProductId = (page?: ProductPage): string | undefined => {
  if (page === undefined) return undefined;
  // A platform or an older SDK can also update or clear the mounted product.
  const root = productRoot(page.apiKey);
  if (root !== null) return root.dataset.productId;

  return page[productKey]?.id;
};

export const writeProduct = (
  root: HTMLElement,
  product?: CurrentProduct,
): void => {
  if (product === undefined) {
    delete root.dataset.productId;
  } else {
    root.dataset.productId = product.id;
  }
  if (product?.variantId === undefined) {
    delete root.dataset.variantId;
  } else {
    root.dataset.variantId = product.variantId;
  }
};

const declareProduct = (
  apiKey: string,
  product: CurrentProduct | null,
): void => {
  const page: ProductPage | undefined = currentPageOptions();
  if (page?.apiKey === apiKey) page[productKey] = product;

  const root = productRoot(apiKey);
  if (root !== null) writeProduct(root, product ?? undefined);
};

export const setCurrentProduct = (
  apiKey: string,
  productId: string,
  variantId?: string,
): void => {
  if (!validId(productId)) {
    console.error(
      "Dialog: setCurrentProduct expects a non-empty string productId; ignoring the call. Use clearCurrentProduct() to declare a non-product page.",
    );

    return;
  }
  declareProduct(apiKey, { id: productId, variantId });
};

export const clearCurrentProduct = (apiKey: string): void =>
  declareProduct(apiKey, null);
