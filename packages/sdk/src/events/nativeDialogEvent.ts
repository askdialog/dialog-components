import type { LayerAllows } from "@askdialog/tracker/registry";
import { track } from "@askdialog/tracker";
import * as events from "./index";
import type { DialogMarket } from "./bridgeState";

const catalogue: ReadonlySet<string> = new Set<events.DialogEventName>([
  events.COMPONENT_VIEW,
  events.COMPONENT_OPEN,
  events.PRODUCT_QUESTION_VIEW,
  events.PRODUCT_QUESTION_CLICK,
  events.MESSAGE_SUBMIT,
  events.PRODUCT_LIST_VIEW,
  events.PRODUCT_CLICK,
  events.PRODUCT_ADD,
  events.FLOW_START,
  events.FLOW_STEP_VIEW,
  events.FLOW_STEP_START,
  events.FLOW_STEP_COMPLETE,
  events.FLOW_STEP_SKIP,
  events.FLOW_COMPLETE,
  events.HANDOFF_VIEW,
  events.HANDOFF_CLICK,
  events.HANDOFF_COMPLETE,
  events.HANDOFF_FAIL,
]);

const hasMessageId = (id: unknown): boolean =>
  typeof id === "string" && id.trim() !== "";

export const isCatalogueEvent = (
  name: string,
): name is events.DialogEventName => catalogue.has(name);

export const questionName = (
  name: string,
): events.DialogEventName | undefined => {
  if (name === events.PRODUCT_QUESTION_VIEWED)
    return events.PRODUCT_QUESTION_VIEW;
  if (name === events.PRODUCT_QUESTION_CLICKED)
    return events.PRODUCT_QUESTION_CLICK;

  return undefined;
};

export const deliverNative = (
  name: string,
  properties: Record<string, unknown>,
  market: DialogMarket,
  allows: LayerAllows,
): void => {
  if (isCatalogueEvent(name)) {
    if (name === events.MESSAGE_SUBMIT && !hasMessageId(properties.message_id))
      return;
    if (!allows("native")) return;
    track(name, { ...properties, ...market }, "sdk");

    return;
  }
  if (properties.catalogue_tracked !== true)
    deliverLegacy(name, properties, market, allows);
};

const deliverLegacy = (
  name: string,
  properties: Record<string, unknown>,
  market: DialogMarket,
  allows: LayerAllows,
): void => {
  const question = questionName(name);
  if (question !== undefined) {
    if (!allows("native")) return;
    track(
      question,
      {
        feature: events.DialogEventFeature.Assistant,
        component: events.DialogEventComponent.ProductBlock,
        product_question_id: properties.product_question_id ?? null,
        position: properties.position,
        question_list_id: properties.recommendation_id ?? null,
        ...market,
      },
      "sdk",
    );
  } else if (name.startsWith("dialog_") && allows("native")) {
    track(name as `dialog_${string}`, properties, "sdk");
  }
};
