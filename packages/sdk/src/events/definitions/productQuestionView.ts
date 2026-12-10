import type { ProductQuestionProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * A product question seen.
 * Counted once half visible for one continuous second, through `createImpressionTracker` of `@askdialog/dialog-sdk/impressions`.
 */
export const PRODUCT_QUESTION_VIEW = "dialog_product_question_view";

export interface ProductQuestionViewProperties
  extends DialogEventLocation,
    ProductQuestionProperties {}
