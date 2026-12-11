import type {
  DialogEventItem,
  NoProductListProperties,
  ProductListProperties,
} from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Sent once the cart accepts the add. A flow's "add all" sends one event with
 * every accepted item. Items carry no quantity, price, currency, or variant.
 * A product from a list keeps that list's attribution, including in its details
 * panel (`modal`). Adding to cart sends no `dialog_product_click`.
 */
export const PRODUCT_ADD = "dialog_product_add";

export type ProductAddProperties = DialogEventLocation &
  (ProductListProperties | NoProductListProperties) & {
    items: DialogEventItem[];
  };
