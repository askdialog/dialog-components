import type { FC } from "react";
import type { Dialog, Suggestion } from "@askdialog/dialog-sdk";
import { DialogBlockSuggestions } from "./DialogBlockSuggestions";
import { DialogBlockSuggestionsSkeleton } from "./DialogBlockSuggestionsSkeleton";
import "./DialogBlockSuggestionsContainer.css";

interface DialogBlockSuggestionsContainerProps {
  client: Pick<Dialog, "locale" | "theme" | "sendProductMessage">;
  questions: Suggestion["questions"] | undefined;
  recommendationId: Suggestion["recommendationId"];
  isLoading: boolean;
  productId: string;
  productTitle: string;
  selectedVariantId?: string;
}

export const DialogBlockSuggestionsContainer: FC<
  DialogBlockSuggestionsContainerProps
> = ({
  client,
  questions,
  recommendationId,
  isLoading,
  productId,
  productTitle,
  selectedVariantId,
}) => {
  return (
    <div className="dialog-block-suggestions-container">
      {isLoading || !questions ? (
        <DialogBlockSuggestionsSkeleton />
      ) : (
        <DialogBlockSuggestions
          client={client}
          questions={questions}
          recommendationId={recommendationId}
          productId={productId}
          productTitle={productTitle}
          selectedVariantId={selectedVariantId}
        />
      )}
    </div>
  );
};
