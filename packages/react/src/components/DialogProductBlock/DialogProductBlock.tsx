import {
  DialogEventComponent,
  DialogEventFeature,
} from "@askdialog/dialog-sdk/events";
import { useComponentView } from "../useComponentView";
import { type FC, useEffect, useState, useMemo } from "react";
import {
  addAuditCapability,
  registerDialogInstallation,
  resolveTextDirection,
  type Suggestion,
} from "@askdialog/dialog-sdk";
import type { Dialog } from "@askdialog/dialog-sdk";
import { DialogAskSomethingElse } from "./DialogAskSomethingElse";
import { DialogBlockHeader } from "./DialogBlockHeader";
import { DialogBlockSuggestionsContainer } from "./DialogBlockSuggestionsContainer";
import { DialogInput } from "./DialogInput";
import { ThemeProvider } from "./ThemeProvider";
import "./DialogProductBlock.css";

// Shown when the route does not say how many questions the organization shows.
const DEFAULT_SHOWN_COUNT = 2;
const PANEL_QUESTIONS_LIMIT = 5;

interface DialogProductBlockProps {
  client: Dialog;
  productId: string;
  productTitle: string;
  selectedVariantId?: string;
  /** @deprecated Use the default "Ask something else" button. */
  enableInput?: boolean;
}

export const DialogProductBlock: FC<DialogProductBlockProps> = ({
  client,
  productId,
  productTitle,
  selectedVariantId,
  enableInput = false,
}) => {
  const componentRef = useComponentView(
    DialogEventFeature.Assistant,
    DialogEventComponent.ProductBlock,
  );
  const [isFetchingSuggestions, setIsFetchingSuggestions] = useState(true);
  const [suggestionData, setSuggestionData] = useState<Suggestion | undefined>(
    undefined,
  );

  useEffect(() => {
    registerDialogInstallation({
      method: "react",
      version:
        typeof __DIALOG_REACT_VERSION__ === "undefined"
          ? undefined
          : __DIALOG_REACT_VERSION__,
    });
    addAuditCapability("pdp-block");
  }, []);

  const assistantName = useMemo(
    () => (isFetchingSuggestions ? "" : suggestionData?.assistantName),
    [suggestionData, isFetchingSuggestions],
  );
  const description = useMemo(
    () => (isFetchingSuggestions ? "" : suggestionData?.description),
    [suggestionData, isFetchingSuggestions],
  );
  // The first questions in the order received: the route draws them at random.
  // The organization's count, never more than the questions received.
  const blockQuestions = useMemo(
    () =>
      suggestionData?.questions?.slice(
        0,
        suggestionData.shownCount ?? DEFAULT_SHOWN_COUNT,
      ),
    [suggestionData],
  );
  const inputPlaceholder = useMemo(
    () => (isFetchingSuggestions ? "" : suggestionData?.inputPlaceholder),
    [suggestionData, isFetchingSuggestions],
  );

  const direction = useMemo(
    () =>
      resolveTextDirection(client.getLocalizationInformations()?.languageCode),
    [client],
  );

  useEffect(() => {
    let isActive = true;
    const handleFetchingSuggestions = async (): Promise<void> => {
      setIsFetchingSuggestions(true);
      setSuggestionData(undefined);
      try {
        const suggestion = await client.getSuggestions(productId, {
          limit: PANEL_QUESTIONS_LIMIT,
        });
        if (isActive) {
          setSuggestionData(suggestion);
        }
      } catch (error) {
        console.error("error", error);
      } finally {
        if (isActive) {
          setIsFetchingSuggestions(false);
        }
      }
    };

    handleFetchingSuggestions();
    return () => {
      isActive = false;
    };
  }, [client, productId]);

  return (
    <ThemeProvider theme={client.theme}>
      <div
        ref={componentRef}
        id="dialog-instant"
        className="dialog-block-container"
        dir={direction}
      >
        <DialogBlockHeader title={assistantName} description={description} />
        <DialogBlockSuggestionsContainer
          client={client}
          questions={blockQuestions}
          recommendationId={suggestionData?.recommendationId}
          isLoading={isFetchingSuggestions}
          productId={productId}
          productTitle={productTitle}
          selectedVariantId={selectedVariantId}
        />
        {enableInput ? (
          <DialogInput
            embedded
            client={client}
            placeholder={inputPlaceholder}
            productId={productId}
            productTitle={productTitle}
            selectedVariantId={selectedVariantId}
          />
        ) : (
          <DialogAskSomethingElse
            client={client}
            questions={suggestionData?.questions}
            disabled={isFetchingSuggestions}
            productId={productId}
            productTitle={productTitle}
            selectedVariantId={selectedVariantId}
          />
        )}
      </div>
    </ThemeProvider>
  );
};
