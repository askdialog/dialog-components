// Compile-time contract of the event catalogue: these calls are checked by
// `tsc` (test-type) and never run; the runtime test only anchors the file.
import { describe, expect, it } from "vitest";
import {
  PRODUCT_QUESTION_CLICKED,
  PRODUCT_QUESTION_VIEWED,
  trackDialogEvent,
} from "../events";

const location = { feature: "assistant", component: "modal" } as const;
const flowStep = {
  ...location,
  flow_id: "flow",
  flow_run_id: "run",
  step_type: "photo",
  step_number: 1,
} as const;

export const catalogueContract = (
  legacyProperties: object,
  handoffEnd: "dialog_handoff_complete" | "dialog_handoff_fail",
): void => {
  trackDialogEvent("dialog_component_view", location);
  trackDialogEvent("dialog_component_open", {
    ...location,
    link_type: "ask",
    link_content: "Which size?",
  });
  trackDialogEvent("dialog_message_submit", {
    ...location,
    message_id: "m",
    input_method: "product_question",
    product_question_id: null,
  });
  trackDialogEvent("dialog_product_list_view", {
    ...location,
    list_type: "search_results",
    query_id: "q",
    items: [],
  });
  trackDialogEvent("dialog_product_click", {
    ...location,
    items: [{ item_id: "p" }],
  });
  trackDialogEvent("dialog_flow_step_complete", {
    ...flowStep,
    message_id: "m",
  });
  trackDialogEvent("dialog_handoff_fail", {
    ...location,
    handoff_type: "support",
    provider: "gorgias",
    message_id: "m",
    fail_reason: "chat_not_opened",
  });

  // A missing property.
  // @ts-expect-error component is required
  trackDialogEvent("dialog_component_view", { feature: "search" });
  // @ts-expect-error fail_reason is required on a failure
  trackDialogEvent("dialog_handoff_fail", {
    ...location,
    handoff_type: "support",
    provider: "gorgias",
    message_id: "m",
  });
  // @ts-expect-error a recommendation names its message
  trackDialogEvent("dialog_product_list_view", {
    ...location,
    list_type: "recommendation",
    items: [],
  });

  // An unknown property.
  // @ts-expect-error message_id belongs to step_complete only
  trackDialogEvent("dialog_flow_step_view", { ...flowStep, message_id: "m" });
  // @ts-expect-error a cross-sell has no list identifier
  trackDialogEvent("dialog_product_list_view", {
    ...location,
    list_type: "cross_sell",
    message_id: "m",
    items: [],
  });
  // @ts-expect-error only a product question names one
  trackDialogEvent("dialog_message_submit", {
    ...location,
    message_id: "m",
    input_method: "typed",
    product_question_id: "pq",
  });
  // @ts-expect-error the widget adds the locale
  trackDialogEvent("dialog_component_view", { ...location, locale: "fr-FR" });
  trackDialogEvent("dialog_component_view", {
    ...location,
    // @ts-expect-error the widget adds the country
    country_code: "FR",
  });
  trackDialogEvent("dialog_component_view", {
    ...location,
    // @ts-expect-error the widget adds the page's product
    page_product_id: "p",
  });

  // A value outside its list.
  // @ts-expect-error not a feature
  trackDialogEvent("dialog_component_view", { ...location, feature: "pdp" });
  // @ts-expect-error not an input method
  trackDialogEvent("dialog_message_submit", {
    ...location,
    message_id: "m",
    input_method: "answer_option",
  });

  // @ts-expect-error a name that may be a failure needs fail_reason
  trackDialogEvent(handoffEnd, {
    ...location,
    handoff_type: "support",
    provider: "gorgias",
    message_id: "m",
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
