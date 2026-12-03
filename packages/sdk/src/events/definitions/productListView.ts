import type { DialogEventItem, ProductListProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * The products of a list seen, only those seen; empty `items` when there is no result.
 * Counted once half visible for one continuous second, through `createImpressionTracker` of `@askdialog/dialog-sdk/impressions`.
 */
export const PRODUCT_LIST_VIEW = "dialog_product_list_view";

export type ProductListViewProperties = DialogEventLocation &
  ProductListProperties & { items: DialogEventItem[] };
