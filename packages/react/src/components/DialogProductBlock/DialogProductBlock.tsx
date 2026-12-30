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
import {
  blockStyle,
  requestQuestions,
  shownQuestions,
} from "@askdialog/dialog-sdk/product-block";

import "./DialogProductBlock.css";

// Keep declarations consumable with SDK peers that predate createDialog.
type BlockClient = Pick<
  Dialog,
  | "locale"
  | "theme"
  | "getSuggestions"
  | "sendProductMessage"
  | "openAssistantWithSuggestions"
>;

interface DialogProductBlockProps {
  client: Dialog | { readonly productBlock: BlockClient | undefined };
  productId: string;
  productTitle: string;
  selectedVariantId?: string;
  /** @deprecated Use the default "Ask something else" button. */
  enableInput?: boolean;
}

export const DialogProductBlock: FC<DialogProductBlockProps> = ({
  client: source,
  productId,
  productTitle,
  selectedVariantId,
  enableInput = false,
}) => {
  const client = "getSuggestions" in source ? source : source.productBlock;
  const componentRef = useComponentView(
    DialogEventFeature.Assistant,
    DialogEventComponent.ProductBlock,
  );
  const locale = client?.locale;
  const request = useMemo(
    () => client && { client, productId, locale },
    [client, productId, locale],
  );
  const [loaded, setLoaded] = useState<{
    request: typeof request;
    data?: Suggestion;
  }>();
  const isFetchingSuggestions = loaded?.request !== request;
  const suggestionData = isFetchingSuggestions ? undefined : loaded?.data;

  useEffect(() => {
    if (!client) return;
    registerDialogInstallation({
      method: "react",
      version:
        typeof __DIALOG_REACT_VERSION__ === "undefined"
          ? undefined
          : __DIALOG_REACT_VERSION__,
    });
    addAuditCapability("pdp-block");
  }, [client]);

  const blockQuestions = useMemo(
    () => shownQuestions(suggestionData),
    [suggestionData],
  );
  useEffect(() => {
    if (!request) return;
    return requestQuestions(request.client, request.productId, (data) => {
      setLoaded({ request, data });
    });
  }, [request]);

  if (!client) return null;
  const direction = resolveTextDirection(locale);
  const assistantName = isFetchingSuggestions
    ? ""
    : suggestionData?.assistantName;
  const description = isFetchingSuggestions ? "" : suggestionData?.description;
  const inputPlaceholder = isFetchingSuggestions
    ? ""
    : suggestionData?.inputPlaceholder;

  return (
    <div
      ref={componentRef}
      style={blockStyle(client.theme)}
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
  );
};
