import type { ProductQuestionProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Sent when the shopper clicks a product question.
 * `question_list_id` ties the click to the server's draw of questions.
 */
export const PRODUCT_QUESTION_CLICK = "dialog_product_question_click";

export interface ProductQuestionClickProperties
  extends DialogEventLocation,
    ProductQuestionProperties {}
