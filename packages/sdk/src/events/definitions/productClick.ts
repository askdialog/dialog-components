import type {
  DialogEventItem,
  NoProductListProperties,
  ProductListProperties,
} from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Sent on each click that opens a product, whether or not it came from a list.
 * A click on "Add to cart" sends `dialog_product_add` alone once accepted.
 * A product from a list keeps that list's attribution, including in its details
 * panel (`modal`).
 */
export const PRODUCT_CLICK = "dialog_product_click";

export type ProductClickProperties = DialogEventLocation &
  (ProductListProperties | NoProductListProperties) & {
    items: [DialogEventItem];
  };
