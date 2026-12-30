import { type FC, useEffect, useRef } from "react";
import type { Dialog, Suggestion } from "@askdialog/dialog-sdk";
import {
  observeQuestions,
  selectQuestion,
} from "@askdialog/dialog-sdk/product-block";
import { AiStarsIcon } from "../../icons/AiStarsIcon";
import "./DialogBlockSuggestions.css";

interface DialogBlockSuggestionsProps {
  client: Pick<Dialog, "locale" | "theme" | "sendProductMessage">;
  questions: Suggestion["questions"];
  recommendationId: Suggestion["recommendationId"];
  productId: string;
  productTitle: string;
  selectedVariantId?: string;
}

export const DialogBlockSuggestions: FC<DialogBlockSuggestionsProps> = (
  props,
) => {
  const { client, productId, questions, recommendationId } = props;
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(
    () =>
      observeQuestions(
        { client, productId, questions, recommendationId },
        buttons.current,
      ),
    [client, productId, questions, recommendationId],
  );

  return (
    <>
      {questions.map((question, index) => (
        <button
          key={question.question}
          ref={(button) => {
            buttons.current[index] = button;
          }}
          className="dialog-block-suggestions-item"
          type="button"
          onClick={() => selectQuestion(props, index)}
        >
          <AiStarsIcon color={client.theme.primaryColor} />
          <span className="dialog-block-suggestions-item-label">
            {question.question}
          </span>
        </button>
      ))}
    </>
  );
};
