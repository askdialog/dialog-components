// LEGACY: do not use in new code, send PRODUCT_QUESTION_CLICK instead.
// Today's PostHog event, kept for the blocks and the SDK versions that still send it.
/** @deprecated Use `dialog_product_question_click`. */
export const PRODUCT_QUESTION_CLICKED = "dialog_product_question_clicked";

/**
 * The shopper activated a product question.
 * @deprecated Use `dialog_product_question_click`.
 */
export interface ProductQuestionClickedProperties {
  /** Null while the organization is on the legacy reader. */
  product_question_id: string | null;
  /** The store's product id (Shopify / platform), the GA4 `item_id`. */
  product_id: string;
  locale: string;
  /** 1-based, in the surface. */
  position: number;
  entry_point: string;
  surface: string;
  /** The `recommendationId` of the response that picked the question, null when none. */
  recommendation_id: string | null;
  /**
   * Set by a surface that also sends `dialog_product_question_click` for the same action:
   * the widget then sends this copy to PostHog only, without this property.
   */
  catalogue_tracked?: true;
}
