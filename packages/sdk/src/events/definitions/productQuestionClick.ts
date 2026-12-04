import type { ProductQuestionProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * A product question clicked.
 */
export const PRODUCT_QUESTION_CLICK = "dialog_product_question_click";

export interface ProductQuestionClickProperties
  extends DialogEventLocation,
    ProductQuestionProperties {}
