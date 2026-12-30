import {
  currentPageOptions,
  type PageOptions,
} from "@askdialog/tracker/registry";
import type { DialogConstructor } from "../types/constructor";
import {
  getAssistantRoot,
  isAssistantReady,
  retryAssistant,
} from "./assistantRoot";
import { conflictsWithInstallation } from "./client";
import { loadDialog } from "./loadDialog";

const READY_EVENT = "dialogAssistant:ready";
export const READY_TIMEOUT_MS = 60_000;
const loadKey = Symbol.for("@askdialog/page/assistant");

interface AssistantLoad {
  pending?: Promise<void>;
  fail?: (reason: unknown) => void;
}

type Page = Readonly<PageOptions> & { [loadKey]?: AssistantLoad };

export type LoadAssistantOptions = Pick<
  DialogConstructor,
  | "theme"
  | "callbacks"
  | "userId"
  | "analyticsConsent"
  | "product"
  | "disableAddToCart"
  | "ignoreOneTrustAutoBlock"
>;

const stateOf = (page: Page): AssistantLoad => (page[loadKey] ??= {});

export const assistantScriptFailed = (): void => {
  const page: Page | undefined = currentPageOptions();
  const state = page?.[loadKey];
  state?.fail?.(new Error("Dialog: assistant script failed to load."));
};

const hasAssistant = (): boolean =>
  getAssistantRoot() !== null ||
  window.dialog?.instance !== undefined ||
  isAssistantReady();

const ensureAssistant = async (
  page: Page,
  options: LoadAssistantOptions,
  fail: (reason: unknown) => void,
): Promise<void> => {
  if (hasAssistant()) return retryAssistant();

  const { Dialog } = await loadDialog();
  // Another integration can take ownership while the npm chunk loads.
  if (conflictsWithInstallation(page.apiKey))
    throw new Error("Dialog: incompatible assistant key.");
  if (hasAssistant() || stateOf(page).fail !== fail) return;

  new Dialog({
    theme: options.theme,
    product: options.product,
    analyticsConsent: options.analyticsConsent,
    userId: options.userId,
    callbacks: options.callbacks,
    disableAddToCart: options.disableAddToCart,
    ignoreOneTrustAutoBlock: options.ignoreOneTrustAutoBlock,
    apiKey: page.apiKey,
    locale: page.locale ?? navigator.language,
    currency: page.currency ?? "",
    countryCode: page.countryCode,
  });
};

export const requestAssistant = (
  page: Page | undefined,
  options: LoadAssistantOptions = {},
): Promise<void> => {
  if (page === undefined || conflictsWithInstallation(page.apiKey)) {
    return Promise.reject(
      new Error("Dialog: inactive client. Check the API key."),
    );
  }
  const state = stateOf(page);
  if (state.pending !== undefined) return state.pending;
  if (isAssistantReady()) return Promise.resolve();

  state.pending = new Promise<void>((resolve, reject) => {
    const done = () => {
      if (state.fail !== fail) return;
      clearTimeout(timer);
      window.removeEventListener(READY_EVENT, ready);
      state.pending = undefined;
      state.fail = undefined;
    };
    const ready = () => {
      done();
      if (conflictsWithInstallation(page.apiKey)) {
        reject(new Error("Dialog: incompatible assistant key."));
      } else {
        resolve();
      }
    };
    const fail = (error: unknown) => {
      done();
      reject(error);
    };
    const timer = setTimeout(
      () => fail(new Error("Dialog: assistant readiness timed out.")),
      READY_TIMEOUT_MS,
    );
    state.fail = fail;
    window.addEventListener(READY_EVENT, ready);
    void ensureAssistant(page, options, fail).catch(fail);
  });

  return state.pending;
};
