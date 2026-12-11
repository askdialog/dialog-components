import type { ProductQuestionProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Sent when at least half the product question is visible for one continuous
 * second, through the SDK impression tracker. `question_list_id` ties the view
 * to the server's draw of questions.
 */
export const PRODUCT_QUESTION_VIEW = "dialog_product_question_view";

export interface ProductQuestionViewProperties
  extends DialogEventLocation,
    ProductQuestionProperties {}
