import type {
  DialogEventItem,
  NoProductListProperties,
  ProductListProperties,
} from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * A click on a product, in a list or not.
 */
export const PRODUCT_CLICK = "dialog_product_click";

export type ProductClickProperties = DialogEventLocation &
  (ProductListProperties | NoProductListProperties) & {
    items: [DialogEventItem];
  };
