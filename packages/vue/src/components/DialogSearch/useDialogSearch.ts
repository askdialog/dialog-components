import type * as SDK from "@askdialog/dialog-sdk";
import {
  createSearchController,
  createSearchDraft,
  registerDialogInstallation,
  type Dialog,
  type SearchController,
  type SearchControllerOptions,
  type SearchSnapshot,
  type SearchSurface,
  type Theme,
} from "@askdialog/dialog-sdk";
import { createSearchBinding } from "@askdialog/dialog-sdk/search";
import { onMounted, onUnmounted, shallowRef, type ShallowRef } from "vue";

// Older supported peers only export the Dialog constructor.
type LightweightClient = typeof SDK extends {
  createDialog(...args: never[]): infer Client;
}
  ? Client
  : never;

export interface UseDialogSearchOptions
  extends Omit<SearchControllerOptions, "apiKey" | "analytics"> {
  client: Dialog | LightweightClient;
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
  const controller = createSearchBinding(options, {
    createSearchController,
    createSearchDraft,
  });

  const state = shallowRef(controller.getSnapshot());
  const unsubscribe = controller.subscribe((snapshot) => {
    state.value = snapshot;
  });

  onMounted(() => {
    controller.start?.();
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

  const theme = "theme" in options.client ? options.client.theme : {};

  return { controller, state, theme };
};
