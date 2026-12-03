// The closed value lists of Dialog's event properties: one constant per list,
// and a type of the same name for its values.

export const DialogFeature = {
  Assistant: "assistant",
  GuidedFlow: "guided_flow",
  Search: "search",
} as const;
export type DialogFeature = (typeof DialogFeature)[keyof typeof DialogFeature];

/** The bookmark belongs to `Modal`, the "other pages input" block to `ProductBlock`. */
export const DialogComponent = {
  ProductBlock: "product_block",
  AiBar: "ai_bar",
  SearchBar: "search_bar",
  SearchPage: "search_page",
  Modal: "modal",
} as const;
export type DialogComponent =
  (typeof DialogComponent)[keyof typeof DialogComponent];

export const DialogLinkType = { Ask: "ask", Flow: "flow" } as const;
export type DialogLinkType =
  (typeof DialogLinkType)[keyof typeof DialogLinkType];

export const DialogInputMethod = {
  Typed: "typed",
  Voice: "voice",
  ProductQuestion: "product_question",
  /** A Dialog `ask` link, the "more recommendations" button. */
  SuggestedQuestion: "suggested_question",
  /** An option picked among the proposed ones. */
  Choice: "choice",
} as const;
export type DialogInputMethod =
  (typeof DialogInputMethod)[keyof typeof DialogInputMethod];

export const DialogAttachmentType = { Photo: "photo" } as const;
export type DialogAttachmentType =
  (typeof DialogAttachmentType)[keyof typeof DialogAttachmentType];

export const DialogListType = {
  Recommendation: "recommendation",
  Comparison: "comparison",
  CrossSell: "cross_sell",
  SearchResults: "search_results",
} as const;
export type DialogListType =
  (typeof DialogListType)[keyof typeof DialogListType];

export const DialogStepType = {
  Photo: "photo",
  Question: "question",
  Email: "email",
} as const;
export type DialogStepType =
  (typeof DialogStepType)[keyof typeof DialogStepType];

export const DialogHandoffType = {
  Support: "support",
  Sales: "sales",
  Appointment: "appointment",
} as const;
export type DialogHandoffType =
  (typeof DialogHandoffType)[keyof typeof DialogHandoffType];

export const DialogFailReason = {
  /** The helpdesk's chat never loaded. */
  HelpdeskMissing: "helpdesk_missing",
  /** The shopper clicked, the chat did not open. */
  ChatNotOpened: "chat_not_opened",
} as const;
export type DialogFailReason =
  (typeof DialogFailReason)[keyof typeof DialogFailReason];

/** Where in Dialog the event happened, passed by the emitter on every event. */
export interface DialogEventLocation {
  feature: DialogFeature;
  component: DialogComponent;
}
