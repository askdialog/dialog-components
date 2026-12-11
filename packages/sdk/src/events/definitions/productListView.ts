import type { DialogEventItem, ProductListProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Sent with only the products that were at least half visible for one continuous
 * second, through the SDK impression tracker. For a search with no results, send
 * empty `items` once the no-results message meets the same visibility rule.
 * Lists answering "more recommendations" after a flow result use `assistant`.
 */
export const PRODUCT_LIST_VIEW = "dialog_product_list_view";

export type ProductListViewProperties = DialogEventLocation &
  ProductListProperties & { items: DialogEventItem[] };
