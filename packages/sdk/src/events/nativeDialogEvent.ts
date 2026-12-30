import type { LayerAllows } from "@askdialog/tracker/registry";
import { track } from "@askdialog/tracker";
import * as events from "./index";
import type { DialogMarket } from "./bridgeState";

const hasMessageId = (id: unknown): boolean =>
  typeof id === "string" && id.trim() !== "";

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
  if (events.isCatalogueEvent(name)) {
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
