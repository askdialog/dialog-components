// Compile-time contract of the event catalogue: these calls are checked by
// `tsc` (test-type) and never run; the runtime test only anchors the file.
import { describe, expect, it } from "vitest";
import {
  COMPONENT_OPEN,
  COMPONENT_VIEW,
  DialogEventComponent,
  DialogEventFailReason,
  DialogEventFeature,
  DialogEventHandoffType,
  DialogEventInputMethod,
  DialogEventLinkType,
  DialogEventListType,
  DialogEventStepType,
  FLOW_STEP_COMPLETE,
  FLOW_STEP_VIEW,
  HANDOFF_COMPLETE,
  HANDOFF_FAIL,
  MESSAGE_SUBMIT,
  PRODUCT_CLICK,
  PRODUCT_LIST_VIEW,
  PRODUCT_QUESTION_CLICKED,
  PRODUCT_QUESTION_VIEWED,
  trackDialogEvent,
} from "../events";

const location = {
  feature: DialogEventFeature.Assistant,
  component: DialogEventComponent.Modal,
};
const flowStep = {
  ...location,
  flow_id: "flow",
  flow_run_id: "run",
  step_type: DialogEventStepType.Photo,
  step_number: 1,
};
const handoff = {
  ...location,
  handoff_type: DialogEventHandoffType.Support,
  provider: "gorgias",
  message_id: "m",
};

export const catalogueContract = (
  legacyProperties: object,
  handoffEnd: typeof HANDOFF_COMPLETE | typeof HANDOFF_FAIL,
): void => {
  trackDialogEvent(COMPONENT_VIEW, location);
  trackDialogEvent(COMPONENT_OPEN, {
    ...location,
    link_type: DialogEventLinkType.Ask,
    link_content: "Which size?",
  });
  trackDialogEvent(MESSAGE_SUBMIT, {
    ...location,
    message_id: "m",
    input_method: DialogEventInputMethod.ProductQuestion,
    product_question_id: null,
  });
  trackDialogEvent(PRODUCT_LIST_VIEW, {
    ...location,
    list_type: DialogEventListType.SearchResults,
    query_id: "q",
    items: [],
  });
  trackDialogEvent(PRODUCT_CLICK, { ...location, items: [{ item_id: "p" }] });
  trackDialogEvent(FLOW_STEP_COMPLETE, { ...flowStep, message_id: "m" });
  trackDialogEvent(HANDOFF_FAIL, {
    ...handoff,
    fail_reason: DialogEventFailReason.ChatNotOpened,
  });
  // A raw value of a list is accepted too: the widget translates old SDKs.
  trackDialogEvent(COMPONENT_VIEW, { feature: "search", component: "ai_bar" });

  // A missing property.
  // @ts-expect-error component is required
  trackDialogEvent(COMPONENT_VIEW, { feature: DialogEventFeature.Search });
  // @ts-expect-error fail_reason is required on a failure
  trackDialogEvent(HANDOFF_FAIL, handoff);
  // @ts-expect-error a recommendation names its message
  trackDialogEvent(PRODUCT_LIST_VIEW, {
    ...location,
    list_type: DialogEventListType.Recommendation,
    items: [],
  });
  // @ts-expect-error a name that may be a failure needs fail_reason
  trackDialogEvent(handoffEnd, handoff);

  // An unknown property.
  // @ts-expect-error message_id belongs to step_complete only
  trackDialogEvent(FLOW_STEP_VIEW, { ...flowStep, message_id: "m" });
  // @ts-expect-error a cross-sell has no list identifier
  trackDialogEvent(PRODUCT_LIST_VIEW, {
    ...location,
    list_type: DialogEventListType.CrossSell,
    message_id: "m",
    items: [],
  });
  // @ts-expect-error only a product question names one
  trackDialogEvent(MESSAGE_SUBMIT, {
    ...location,
    message_id: "m",
    input_method: DialogEventInputMethod.Typed,
    product_question_id: "pq",
  });
  // @ts-expect-error the widget adds the locale
  trackDialogEvent(COMPONENT_VIEW, { ...location, locale: "fr-FR" });
  // @ts-expect-error the widget adds the country
  trackDialogEvent(COMPONENT_VIEW, { ...location, country_code: "FR" });
  // @ts-expect-error the widget adds the page's product
  trackDialogEvent(COMPONENT_VIEW, { ...location, page_product_id: "p" });

  // A value outside its list.
  // @ts-expect-error not a feature
  trackDialogEvent(COMPONENT_VIEW, { ...location, feature: "pdp" });
  // @ts-expect-error not an input method
  trackDialogEvent(MESSAGE_SUBMIT, {
    ...location,
    message_id: "m",
    input_method: "answer_option",
  });

  // @ts-expect-error not a catalogue name
  trackDialogEvent("dialog_product_view", location);

  // The legacy events keep any properties.
  trackDialogEvent(PRODUCT_QUESTION_VIEWED, legacyProperties);
  trackDialogEvent(PRODUCT_QUESTION_CLICKED, legacyProperties);
};

describe("Dialog event catalogue", () => {
  it("is checked by the type-check", () => {
    expect(catalogueContract).toBeTypeOf("function");
  });
});
