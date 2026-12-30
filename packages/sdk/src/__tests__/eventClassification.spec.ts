import { expect, it } from "vitest";
import {
  CONSENT_QUEUE_FILL,
  isCatalogueEvent,
  PRODUCT_QUESTION_CLICK,
  PRODUCT_QUESTION_CLICKED,
  PRODUCT_QUESTION_VIEW,
  PRODUCT_QUESTION_VIEWED,
  toCatalogueProductQuestionEvent,
} from "../events";

it("keeps legacy names, diagnostics and unknown entries out of the catalogue", () => {
  const names = [
    PRODUCT_QUESTION_VIEW,
    PRODUCT_QUESTION_VIEWED,
    CONSENT_QUEUE_FILL,
    "dialog_unknown",
    "constructor",
  ];
  expect(names.filter(isCatalogueEvent)).toEqual([PRODUCT_QUESTION_VIEW]);
});

it.each([
  [PRODUCT_QUESTION_VIEWED, PRODUCT_QUESTION_VIEW, "q", "draw"],
  [PRODUCT_QUESTION_CLICKED, PRODUCT_QUESTION_CLICK, undefined, undefined],
] as const)(
  "maps %s to a product block interaction",
  (legacy, name, id, draw) => {
    const mapped = toCatalogueProductQuestionEvent(legacy, {
      product_question_id: id,
      recommendation_id: draw,
      position: 2,
      product_id: "ignored",
    });
    expect(mapped).toEqual({
      name,
      properties: {
        feature: "assistant",
        component: "product_block",
        product_question_id: id ?? null,
        question_list_id: draw ?? null,
        position: 2,
      },
    });
  },
);
