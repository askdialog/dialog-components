import { observeComponentView } from "@askdialog/dialog-sdk";
import type {
  DialogEventComponent,
  DialogEventFeature,
} from "@askdialog/dialog-sdk/events";
import { useCallback } from "react";

export function useComponentView(
  feature: DialogEventFeature,
  component: DialogEventComponent | undefined,
) {
  return useCallback(
    (element: Element | null) => {
      if (element && component) {
        return observeComponentView(element, { feature, component });
      }
    },
    [feature, component],
  );
}
