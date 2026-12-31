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
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createRecreatableController } from "./recreatableController";

// Older supported peers only export the Dialog constructor.
type LightweightClient = typeof SDK extends {
  createDialog(...args: never[]): infer Client;
}
  ? Client
  : never;

const defaultTheme: Theme = {};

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
  state: DialogSearchState;
  /** The client's theme, for `DialogSearchResults`. */
  theme: Theme;
}

/** Options are fixed when the controller is created. */
export const useDialogSearch = (
  options: UseDialogSearchOptions,
): DialogSearch => {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const [controller] = useState(() =>
    createRecreatableController(() =>
      createSearchBinding(optionsRef.current, {
        createSearchController,
        createSearchDraft,
      }),
    ),
  );

  useEffect(() => {
    controller.revive();
    registerDialogInstallation({
      method: "react",
      version:
        typeof __DIALOG_REACT_VERSION__ === "undefined"
          ? undefined
          : __DIALOG_REACT_VERSION__,
    });

    return () => controller.dispose();
  }, [controller]);

  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );

  const theme = "theme" in options.client ? options.client.theme : defaultTheme;

  return { controller, state, theme };
};
