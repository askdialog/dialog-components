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
  const declared = page?.[productKey];

  return declared === undefined ? fallback : (declared ?? undefined);
};

const productRoot = (page?: ProductPage): HTMLElement | null => {
  const root = getAssistantRoot();
  if (root === null || page === undefined) return root;

  return conflictsWithInstallation(page.apiKey, root) ? null : root;
};

export const pageProductId = (page?: ProductPage): string | undefined => {
  // A platform or an older SDK can also update or clear the mounted product.
  const root = productRoot(page);
  if (root !== null) return root.dataset.productId;

  return page === undefined ? undefined : page[productKey]?.id;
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

const declareProduct = (product: CurrentProduct | null): void => {
  const page: ProductPage | undefined = currentPageOptions();
  if (page !== undefined) page[productKey] = product;

  const root = productRoot(page);
  if (root !== null) writeProduct(root, product ?? undefined);
};

export const setCurrentProduct = (
  productId: string,
  variantId?: string,
): void => {
  if (!validId(productId)) {
    console.error(
      "Dialog: setCurrentProduct expects a non-empty string productId; ignoring the call. Use clearCurrentProduct() to declare a non-product page.",
    );

    return;
  }
  declareProduct({ id: productId, variantId });
};

export const clearCurrentProduct = (): void => declareProduct(null);
