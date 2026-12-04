// The closed value lists of Dialog's event properties: one constant per list,
// and a type of the same name for its values.

export const DialogEventFeature = {
  Assistant: "assistant",
  GuidedFlow: "guided_flow",
  Search: "search",
} as const;
export type DialogEventFeature =
  (typeof DialogEventFeature)[keyof typeof DialogEventFeature];

/** The bookmark belongs to `Modal`, the "other pages input" block to `ProductBlock`. */
export const DialogEventComponent = {
  ProductBlock: "product_block",
  AiBar: "ai_bar",
  SearchBar: "search_bar",
  SearchPage: "search_page",
  Modal: "modal",
} as const;
export type DialogEventComponent =
  (typeof DialogEventComponent)[keyof typeof DialogEventComponent];

export const DialogEventLinkType = { Ask: "ask", Flow: "flow" } as const;
export type DialogEventLinkType =
  (typeof DialogEventLinkType)[keyof typeof DialogEventLinkType];

export const DialogEventInputMethod = {
  Typed: "typed",
  Voice: "voice",
  ProductQuestion: "product_question",
  /** A Dialog `ask` link, the "more recommendations" button. */
  SuggestedQuestion: "suggested_question",
  /** An option picked among the proposed ones. */
  Choice: "choice",
} as const;
export type DialogEventInputMethod =
  (typeof DialogEventInputMethod)[keyof typeof DialogEventInputMethod];

export const DialogEventAttachmentType = { Photo: "photo" } as const;
export type DialogEventAttachmentType =
  (typeof DialogEventAttachmentType)[keyof typeof DialogEventAttachmentType];

export const DialogEventListType = {
  Recommendation: "recommendation",
  Comparison: "comparison",
  CrossSell: "cross_sell",
  SearchResults: "search_results",
} as const;
export type DialogEventListType =
  (typeof DialogEventListType)[keyof typeof DialogEventListType];

export const DialogEventStepType = {
  Photo: "photo",
  Question: "question",
  Email: "email",
} as const;
export type DialogEventStepType =
  (typeof DialogEventStepType)[keyof typeof DialogEventStepType];

export const DialogEventHandoffType = {
  Support: "support",
  Sales: "sales",
  Appointment: "appointment",
} as const;
export type DialogEventHandoffType =
  (typeof DialogEventHandoffType)[keyof typeof DialogEventHandoffType];

export const DialogEventFailReason = {
  /** The helpdesk's chat never loaded. */
  HelpdeskMissing: "helpdesk_missing",
  /** The shopper clicked, the chat did not open. */
  ChatNotOpened: "chat_not_opened",
} as const;
export type DialogEventFailReason =
  (typeof DialogEventFailReason)[keyof typeof DialogEventFailReason];

/** Where in Dialog the event happened, passed by the emitter on every event. */
export interface DialogEventLocation {
  feature: DialogEventFeature;
  component: DialogEventComponent;
}
