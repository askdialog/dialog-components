// Dialog's own events, exported by the SDK root and by its
// `@askdialog/dialog-sdk/events` alias, which loads nothing else.
// `trackDialogEvent` is the one call for every event; the catalogue maps each
// event name to its properties under `definitions/`.
export { type LegacyDialogEventName, trackDialogEvent } from "./dialogLayer";
export {
  type DialogEventName,
  type DialogEventProperties,
} from "./definitions/catalogue";
export {
  type DialogEventItem,
  type FlowProperties,
  type FlowStepProperties,
  type HandoffProperties,
  type NoProductListProperties,
  type ProductListProperties,
} from "./definitions/groups";
export {
  DIALOG_EVENT_VALUES,
  type DialogEventLocation,
  type DialogEventValue,
} from "./definitions/values";
export {
  PRODUCT_QUESTION_CLICKED,
  type ProductQuestionClickedProperties,
} from "./definitions/productQuestionClicked";
export {
  PRODUCT_QUESTION_VIEWED,
  type ProductQuestionViewedProperties,
} from "./definitions/productQuestionViewed";
