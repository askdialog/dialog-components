import { observeComponentView } from "@askdialog/dialog-sdk";
import type {
  DialogEventComponent,
  DialogEventFeature,
} from "@askdialog/dialog-sdk/events";
import { type Ref, shallowRef, watch } from "vue";

export function useComponentView(
  feature: DialogEventFeature,
  getComponent: () => DialogEventComponent | undefined,
  root: Ref<Element | undefined | null> = shallowRef(null),
) {
  watch(
    [root, getComponent],
    ([element, component], _, onCleanup) => {
      if (element && component) {
        const disconnect = observeComponentView(element, {
          feature,
          component,
        });
        if (disconnect) onCleanup(disconnect);
      }
    },
    { flush: "post" },
  );
  return root;
}
