// Dialog's own events, exported by the SDK root and by its
// `@askdialog/dialog-sdk/events` alias, which loads nothing else.
// `trackDialogEvent` is the one call for every UI event; each event's name
// constant and properties type live in their own file under `definitions/`.
export { type LegacyDialogEventName, trackDialogEvent } from "./dialogLayer";
export { toCatalogueProductQuestionEvent } from "./legacyProductQuestion";
export {
  isCatalogueEvent,
  type DialogDiagnosticProperties,
  type DialogEventName,
} from "./definitions/catalogue";
export {
  CONSENT_QUEUE_FILL,
  type ConsentQueueFillProperties,
} from "./definitions/consentQueueFill";
export {
  COMPONENT_VIEW,
  type ComponentViewProperties,
} from "./definitions/componentView";
export {
  COMPONENT_OPEN,
  type ComponentOpenProperties,
} from "./definitions/componentOpen";
export {
  PRODUCT_QUESTION_VIEW,
  type ProductQuestionViewProperties,
} from "./definitions/productQuestionView";
export {
  PRODUCT_QUESTION_CLICK,
  type ProductQuestionClickProperties,
} from "./definitions/productQuestionClick";
export {
  MESSAGE_SUBMIT,
  type MessageSubmitProperties,
} from "./definitions/messageSubmit";
export {
  PRODUCT_LIST_VIEW,
  type ProductListViewProperties,
} from "./definitions/productListView";
export {
  PRODUCT_CLICK,
  type ProductClickProperties,
} from "./definitions/productClick";
export {
  PRODUCT_ADD,
  type ProductAddProperties,
} from "./definitions/productAdd";
export { FLOW_START, type FlowStartProperties } from "./definitions/flowStart";
export {
  FLOW_STEP_VIEW,
  type FlowStepViewProperties,
} from "./definitions/flowStepView";
export {
  FLOW_STEP_START,
  type FlowStepStartProperties,
} from "./definitions/flowStepStart";
export {
  FLOW_STEP_COMPLETE,
  type FlowStepCompleteProperties,
} from "./definitions/flowStepComplete";
export {
  FLOW_STEP_SKIP,
  type FlowStepSkipProperties,
} from "./definitions/flowStepSkip";
export {
  FLOW_COMPLETE,
  type FlowCompleteProperties,
} from "./definitions/flowComplete";
export {
  HANDOFF_VIEW,
  type HandoffViewProperties,
} from "./definitions/handoffView";
export {
  HANDOFF_CLICK,
  type HandoffClickProperties,
} from "./definitions/handoffClick";
export {
  HANDOFF_COMPLETE,
  type HandoffCompleteProperties,
} from "./definitions/handoffComplete";
export {
  HANDOFF_FAIL,
  type HandoffFailProperties,
} from "./definitions/handoffFail";
export {
  type DialogEventItem,
  type FlowProperties,
  type FlowStepProperties,
  type HandoffProperties,
  type NoProductListProperties,
  type ProductListProperties,
  type ProductQuestionProperties,
} from "./definitions/groups";
export {
  DialogEventAttachmentType,
  DialogEventComponent,
  type DialogEventLocation,
  DialogEventFailReason,
  DialogEventFeature,
  DialogEventHandoffType,
  DialogEventInputMethod,
  DialogEventLinkType,
  DialogEventListType,
  DialogEventStepType,
  DialogEventSuggestionType,
} from "./definitions/values";
export {
  PRODUCT_QUESTION_CLICKED,
  type ProductQuestionClickedProperties,
} from "./definitions/productQuestionClicked";
export {
  PRODUCT_QUESTION_VIEWED,
  type ProductQuestionViewedProperties,
} from "./definitions/productQuestionViewed";
