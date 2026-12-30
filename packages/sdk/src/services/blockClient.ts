import type { PageOptions } from "@askdialog/tracker/registry";
import { defaultTheme } from "../constants/theme";
import type { Dialog } from "../Dialog";
import {
  DIALOG_CUSTOM_EVENT,
  type DialogEvent,
  DialogEvents,
} from "../types/events";
import { READY_TIMEOUT_MS, requestAssistant } from "./assistantLoad";
import { isAssistantReady } from "./assistantRoot";
import { conflictsWithInstallation } from "./client";
import { loadSuggestions } from "./suggestions";

export type BlockClient = Pick<
  Dialog,
  | "locale"
  | "theme"
  | "getSuggestions"
  | "openAssistantWithSuggestions"
  | "sendProductMessage"
>;

type BlockWindow = Window & {
  dialogPendingAssistantEvent?: {
    detail: DialogEvent;
    expiresAt: number;
    expiry?: ReturnType<typeof setTimeout>;
  };
  dialogEarlyClicks?: unknown[];
};

const dispatch = (detail: DialogEvent) =>
  window.dispatchEvent(new CustomEvent(DIALOG_CUSTOM_EVENT, { detail }));

const queue = (host: BlockWindow, detail: DialogEvent) => {
  // The storefront renderer and widget share this slot. The latest action wins
  // and a widget that already replayed the action must not receive it twice.
  clearTimeout(host.dialogPendingAssistantEvent?.expiry);
  if (host.dialogEarlyClicks) host.dialogEarlyClicks = [];
  const pending = { detail, expiresAt: Date.now() + READY_TIMEOUT_MS };
  host.dialogPendingAssistantEvent = pending;

  return pending;
};

async function send(page: Readonly<PageOptions>, detail: DialogEvent) {
  if (conflictsWithInstallation(page.apiKey)) return;
  if (isAssistantReady()) {
    dispatch(detail);

    return;
  }

  const host: BlockWindow = window;
  const pending = queue(host, detail);
  try {
    await requestAssistant(page);
    if (host.dialogPendingAssistantEvent !== pending) return;
  } catch (error) {
    console.warn("Dialog: could not activate the assistant", error);

    return;
  } finally {
    if (host.dialogPendingAssistantEvent === pending)
      host.dialogPendingAssistantEvent = undefined;
  }
  if (Date.now() < pending.expiresAt && !conflictsWithInstallation(page.apiKey))
    dispatch(detail);
}

export function createBlockClient(page: Readonly<PageOptions>): BlockClient {
  return {
    get locale() {
      return page.locale ?? navigator.language;
    },
    theme: { ...defaultTheme },
    getSuggestions(productId, options) {
      if (conflictsWithInstallation(page.apiKey))
        return Promise.reject(new Error("Dialog: incompatible assistant key."));

      return loadSuggestions(page.apiKey, this.locale, productId, options);
    },
    sendProductMessage(payload) {
      void send(page, { type: DialogEvents.SEND_MESSAGE, payload });
    },
    openAssistantWithSuggestions({ questions, product }) {
      void send(page, {
        type: DialogEvents.OPEN_WITH_SUGGESTIONS,
        payload: {
          suggestions: questions.map(({ question }) => ({ question })),
          productId: product?.id,
          productTitle: product?.title,
          selectedVariantId: product?.selectedVariantId,
          handle: product?.handle,
        },
      });
    },
  };
}
