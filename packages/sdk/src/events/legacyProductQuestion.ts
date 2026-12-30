import { PRODUCT_QUESTION_CLICK } from "./definitions/productQuestionClick";
import { PRODUCT_QUESTION_CLICKED } from "./definitions/productQuestionClicked";
import { PRODUCT_QUESTION_VIEW } from "./definitions/productQuestionView";
import { PRODUCT_QUESTION_VIEWED } from "./definitions/productQuestionViewed";
import { DialogEventComponent, DialogEventFeature } from "./definitions/values";

type QuestionName =
  | typeof PRODUCT_QUESTION_VIEW
  | typeof PRODUCT_QUESTION_CLICK;

export const questionName = (name: string): QuestionName | undefined => {
  if (name === PRODUCT_QUESTION_VIEWED) return PRODUCT_QUESTION_VIEW;
  if (name === PRODUCT_QUESTION_CLICKED) return PRODUCT_QUESTION_CLICK;

  return undefined;
};

export const toCatalogueProductQuestionEvent = (
  name: string,
  properties: Record<string, unknown>,
): { name: QuestionName; properties: Record<string, unknown> } | undefined => {
  const question = questionName(name);
  if (question === undefined) return undefined;

  return {
    name: question,
    properties: {
      feature: DialogEventFeature.Assistant,
      component: DialogEventComponent.ProductBlock,
      product_question_id: properties.product_question_id ?? null,
      position: properties.position,
      question_list_id: properties.recommendation_id ?? null,
    },
  };
};
