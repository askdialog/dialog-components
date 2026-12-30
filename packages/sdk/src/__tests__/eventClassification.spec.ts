import { expect, it } from "vitest";
import {
  CONSENT_QUEUE_FILL,
  isCatalogueEvent,
  PRODUCT_QUESTION_VIEW,
  PRODUCT_QUESTION_VIEWED,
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
