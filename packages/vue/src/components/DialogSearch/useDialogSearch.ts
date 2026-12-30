import {
  createSearchController,
  registerDialogInstallation,
  type Dialog,
  type SearchController,
  type SearchControllerOptions,
  type SearchSnapshot,
  type SearchSurface,
  type Theme,
} from "@askdialog/dialog-sdk";
import { searchControllerOptions } from "@askdialog/dialog-sdk/search";
import { onMounted, onUnmounted, shallowRef, type ShallowRef } from "vue";

export interface UseDialogSearchOptions
  extends Omit<SearchControllerOptions, "apiKey" | "analytics"> {
  client: Dialog;
  /** UI surface used in search analytics. */
  surface?: SearchSurface;
}

/** The controller's snapshot: search state, results and context. */
export type DialogSearchState = SearchSnapshot;

export interface DialogSearch {
  controller: SearchController;
  state: Readonly<ShallowRef<DialogSearchState>>;
  /** The client's theme, for `DialogSearchResults`. */
  theme: Theme;
}

/** Options are fixed when the controller is created. */
export const useDialogSearch = (
  options: UseDialogSearchOptions,
): DialogSearch => {
  const controller = createSearchController(searchControllerOptions(options));

  const state = shallowRef(controller.getSnapshot());
  const unsubscribe = controller.subscribe((snapshot) => {
    state.value = snapshot;
  });

  onMounted(() => {
    registerDialogInstallation({
      method: "vue",
      version:
        typeof __DIALOG_VUE_VERSION__ === "undefined"
          ? undefined
          : __DIALOG_VUE_VERSION__,
    });
  });

  onUnmounted(() => {
    unsubscribe();
    controller.dispose();
  });

  return { controller, state, theme: options.client.theme };
};
