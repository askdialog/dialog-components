import {
  DialogEventComponent,
  DialogEventFeature,
  PRODUCT_QUESTION_CLICK,
  PRODUCT_QUESTION_CLICKED,
  PRODUCT_QUESTION_VIEW,
  PRODUCT_QUESTION_VIEWED,
  trackDialogEvent,
} from "../events";
import { createImpressionTracker } from "../impressions";
import type { BlockClient } from "../services/blockClient";
import type { Suggestion } from "../types/suggestion";

interface QuestionList
  extends Pick<Suggestion, "questions" | "recommendationId"> {
  productId: string;
  client: Pick<BlockClient, "locale">;
}

function track(list: QuestionList, index: number, action: "click" | "view") {
  const position = index + 1;
  const id = list.questions[index].id ?? null;
  const recommendation = list.recommendationId ?? null;
  // Mark the PostHog copy so the bridge does not also translate it to a native event.
  trackDialogEvent(
    action === "view" ? PRODUCT_QUESTION_VIEWED : PRODUCT_QUESTION_CLICKED,
    {
      product_question_id: id,
      product_id: list.productId,
      locale: list.client.locale,
      position,
      entry_point: "pdp_block",
      surface: "product_block",
      recommendation_id: recommendation,
      catalogue_tracked: true,
    },
  );
  const properties = {
    feature: DialogEventFeature.Assistant,
    component: DialogEventComponent.ProductBlock,
    product_question_id: id,
    position,
    question_list_id: recommendation,
  };
  if (action === "view") trackDialogEvent(PRODUCT_QUESTION_VIEW, properties);
  else trackDialogEvent(PRODUCT_QUESTION_CLICK, properties);
}

export function observeQuestions(
  { client, productId, questions, recommendationId }: QuestionList,
  buttons: (Element | null)[],
): () => void {
  if (typeof IntersectionObserver === "undefined") return () => undefined;
  const list = { client, productId, questions, recommendationId };
  const tracker = createImpressionTracker({
    // Consent may change between qualification and the default idle flush.
    maxItemsPerBatch: 1,
    onImpressions(positions) {
      for (const key of positions) track(list, Number(key), "view");
    },
  });
  questions.forEach((_, index) => {
    const button = buttons[index];
    if (button) tracker.observe(button, String(index));
  });

  return () => tracker.disconnect();
}

export function selectQuestion(
  list: QuestionList & {
    client: Pick<BlockClient, "locale" | "sendProductMessage">;
    productTitle: string;
    selectedVariantId?: string;
  },
  index: number,
): void {
  track(list, index, "click");
  const question = list.questions[index];
  list.client.sendProductMessage({
    productId: list.productId,
    productTitle: list.productTitle,
    selectedVariantId: list.selectedVariantId,
    question: question.question,
    fromQuestionSuggestion: true,
    ...(question.id != null ? { productQuestionId: question.id } : {}),
  });
}
