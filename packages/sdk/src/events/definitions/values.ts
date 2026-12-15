// The closed value lists of Dialog's event properties: one constant per list,
// and a type of the same name for its values.

type ValueOf<T> = T[keyof T];

export const DialogEventFeature = {
  /** The assistant, including requests and lists from "more recommendations" after a flow result. */
  Assistant: "assistant",
  /** A guided flow, including its result. */
  GuidedFlow: "guided_flow",
  /** Storefront search. */
  Search: "search",
} as const;
export type DialogEventFeature = ValueOf<typeof DialogEventFeature>;

export const DialogEventComponent = {
  /** The product block, including the input block on other pages. */
  ProductBlock: "product_block",
  /** The AI Bar. */
  AiBar: "ai_bar",
  /** The search bar. */
  SearchBar: "search_bar",
  /** The search page. */
  SearchPage: "search_page",
  /** The modal, including the bookmark and the product details panel. */
  Modal: "modal",
  /** The assistant panel in the cart drawer. */
  CartPanel: "cart_panel",
} as const;
export type DialogEventComponent = ValueOf<typeof DialogEventComponent>;

export const DialogEventLinkType = {
  /** A Dialog link that sends a question. */
  Ask: "ask",
  /** A Dialog link that opens a guided flow. */
  Flow: "flow",
} as const;
export type DialogEventLinkType = ValueOf<typeof DialogEventLinkType>;

export const DialogEventInputMethod = {
  /** Typed text, including follow-up replies, order verification, and photo-only messages with empty text. */
  Typed: "typed",
  /** Dictated text, including dictation edited with the keyboard. */
  Voice: "voice",
  /** A product question sent by the shopper, with `product_question_id`. */
  ProductQuestion: "product_question",
  /** A suggested question, including a Dialog `ask` link or the "more recommendations" button. */
  SuggestedQuestion: "suggested_question",
  /** An answer option picked from the proposed choices. */
  Choice: "choice",
} as const;
export type DialogEventInputMethod = ValueOf<typeof DialogEventInputMethod>;

export const DialogEventAttachmentType = {
  /** A photo attached to a shopper message, including a photo sent on its own. */
  Photo: "photo",
} as const;
export type DialogEventAttachmentType = ValueOf<
  typeof DialogEventAttachmentType
>;

export const DialogEventListType = {
  /** Products recommended in a message, identified by `message_id`. */
  Recommendation: "recommendation",
  /** Products compared in a message, identified by `message_id`. */
  Comparison: "comparison",
  /** Cross-sell products, with no `message_id` or `query_id`. */
  CrossSell: "cross_sell",
  /** Search results, identified by `query_id`, including an empty results list. */
  SearchResults: "search_results",
} as const;
export type DialogEventListType = ValueOf<typeof DialogEventListType>;

export const DialogEventStepType = {
  /** A step that asks the shopper to take or upload a photo. */
  Photo: "photo",
  /** A question step, including several question cards answered in one message. */
  Question: "question",
  /** A step that asks for an email address and sends no shopper message. */
  Email: "email",
} as const;
export type DialogEventStepType = ValueOf<typeof DialogEventStepType>;

export const DialogEventHandoffType = {
  /** A support handoff when the server gives no reason. */
  Support: "support",
  /** A sales handoff for the server's `offer` reason. */
  Sales: "sales",
  /** An appointment handoff for the server's `test_drive` reason. */
  Appointment: "appointment",
} as const;
export type DialogEventHandoffType = ValueOf<typeof DialogEventHandoffType>;

export const DialogEventFailReason = {
  /** The helpdesk is still unavailable after the 10-second wait. */
  HelpdeskMissing: "helpdesk_missing",
  /** The helpdesk chat did not open after the shopper clicked the handoff button. */
  ChatNotOpened: "chat_not_opened",
} as const;
export type DialogEventFailReason = ValueOf<typeof DialogEventFailReason>;

/** Where in Dialog the event happened, passed by the emitter on every event. */
export interface DialogEventLocation {
  feature: DialogEventFeature;
  component: DialogEventComponent;
}
