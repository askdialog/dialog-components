/** The closed value lists of Dialog's event properties, keyed by property. */
export const DIALOG_EVENT_VALUES = {
  feature: ["assistant", "guided_flow", "search"],
  /** The bookmark belongs to `modal`, the "other pages input" block to `product_block`. */
  component: ["product_block", "ai_bar", "search_bar", "search_page", "modal"],
  link_type: ["ask", "flow"],
  input_method: [
    "typed",
    "voice",
    "product_question",
    "suggested_question",
    "choice",
  ],
  attachment_type: ["photo"],
  list_type: ["recommendation", "comparison", "cross_sell", "search_results"],
  step_type: ["photo", "question", "email"],
  handoff_type: ["support", "sales", "appointment"],
  fail_reason: ["helpdesk_missing", "chat_not_opened"],
} as const;

export type DialogEventValue<
  Property extends keyof typeof DIALOG_EVENT_VALUES,
> = (typeof DIALOG_EVENT_VALUES)[Property][number];

/** Where in Dialog the event happened, set by the emitter on every event. */
export interface DialogEventLocation {
  feature: DialogEventValue<"feature">;
  component: DialogEventValue<"component">;
}
