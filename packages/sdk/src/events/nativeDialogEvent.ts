import type { LayerAllows } from "@askdialog/tracker/registry";
import { track } from "@askdialog/tracker";
import {
  isCatalogueEvent,
  MESSAGE_SUBMIT,
  toCatalogueProductQuestionEvent,
} from "./index";
import type { DialogMarket } from "./bridgeState";

const hasMessageId = (id: unknown): boolean =>
  typeof id === "string" && id.trim() !== "";

export const deliverNative = (
  name: string,
  properties: Record<string, unknown>,
  market: DialogMarket,
  allows: LayerAllows,
): void => {
  if (isCatalogueEvent(name)) {
    if (name === MESSAGE_SUBMIT && !hasMessageId(properties.message_id)) return;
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
  if (!name.startsWith("dialog_") || !allows("native")) return;
  const question = toCatalogueProductQuestionEvent(name, properties);
  if (question !== undefined) {
    track(question.name, { ...question.properties, ...market }, "sdk");
  } else {
    track(name as `dialog_${string}`, properties, "sdk");
  }
};
