import type {
  DialogEventItem,
  NoProductListProperties,
  ProductListProperties,
} from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Products the cart accepted; "add all" is one event.
 */
export const PRODUCT_ADD = "dialog_product_add";

export type ProductAddProperties = DialogEventLocation &
  (ProductListProperties | NoProductListProperties) & {
    items: DialogEventItem[];
  };
