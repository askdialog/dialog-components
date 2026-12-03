// The closed value lists of Dialog's event properties: one constant per list,
// and a type of the same name for its values.

export const Feature = {
  Assistant: "assistant",
  GuidedFlow: "guided_flow",
  Search: "search",
} as const;
export type Feature = (typeof Feature)[keyof typeof Feature];

/** The bookmark belongs to `Modal`, the "other pages input" block to `ProductBlock`. */
export const Component = {
  ProductBlock: "product_block",
  AiBar: "ai_bar",
  SearchBar: "search_bar",
  SearchPage: "search_page",
  Modal: "modal",
} as const;
export type Component = (typeof Component)[keyof typeof Component];

export const LinkType = { Ask: "ask", Flow: "flow" } as const;
export type LinkType = (typeof LinkType)[keyof typeof LinkType];

export const InputMethod = {
  Typed: "typed",
  Voice: "voice",
  ProductQuestion: "product_question",
  /** A Dialog `ask` link, the "more recommendations" button. */
  SuggestedQuestion: "suggested_question",
  /** An option picked among the proposed ones. */
  Choice: "choice",
} as const;
export type InputMethod = (typeof InputMethod)[keyof typeof InputMethod];

export const AttachmentType = { Photo: "photo" } as const;
export type AttachmentType =
  (typeof AttachmentType)[keyof typeof AttachmentType];

export const ListType = {
  Recommendation: "recommendation",
  Comparison: "comparison",
  CrossSell: "cross_sell",
  SearchResults: "search_results",
} as const;
export type ListType = (typeof ListType)[keyof typeof ListType];

export const StepType = {
  Photo: "photo",
  Question: "question",
  Email: "email",
} as const;
export type StepType = (typeof StepType)[keyof typeof StepType];

export const HandoffType = {
  Support: "support",
  Sales: "sales",
  Appointment: "appointment",
} as const;
export type HandoffType = (typeof HandoffType)[keyof typeof HandoffType];

export const FailReason = {
  /** The helpdesk's chat never loaded. */
  HelpdeskMissing: "helpdesk_missing",
  /** The shopper clicked, the chat did not open. */
  ChatNotOpened: "chat_not_opened",
} as const;
export type FailReason = (typeof FailReason)[keyof typeof FailReason];

/** Where in Dialog the event happened, passed by the emitter on every event. */
export interface DialogEventLocation {
  feature: Feature;
  component: Component;
}
