import type { PageOptions } from "@askdialog/tracker/registry";
import { config } from "../config";
import { raceAbort } from "../utils/raceAbort";
import { type LoadAssistantOptions, requestAssistant } from "./assistantLoad";
import { conflictsWithInstallation } from "./client";
import { loadRenderer, rejectRenderer } from "./productBlockRenderer";

export interface ProductBlockOptions {
  productId: string;
  productTitle?: string;
  handle?: string;
  locale?: string;
  selectedVariantId?: () => string | undefined;
  showProductQuestions?: boolean;
  aiButtonMode?: boolean;
  showDiagnostic?: boolean;
  showReopenConversation?: boolean;
  assistant?: Omit<LoadAssistantOptions, "product">;
  labels: {
    title: string;
    description: string;
    inputPlaceholder: string;
    diagnostic: string;
    reopenConversation: string;
    askSomethingElse: string;
    dictate: string;
    send: string;
  };
}

export interface ProductBlockHandle {
  /** True when mounted, before questions arrive. False on refusal, load failure or disposal before mount. */
  ready: Promise<boolean>;
  /** Cancels setup or removes this block. Already submitted questions stay in the shared conversation. */
  dispose(): void;
}

const rendererOptions = (
  page: Readonly<PageOptions>,
  options: Omit<ProductBlockOptions, "productId" | "assistant">,
) => ({
  ...options,
  apiKey: page.apiKey,
  apiUrl: config.monolithApiUrl,
  locale: options.locale ?? page.locale ?? navigator.language,
  selectedVariantId: options.selectedVariantId ?? (() => undefined),
  showProductQuestions: options.showProductQuestions ?? true,
  aiButtonMode: options.aiButtonMode ?? false,
  showDiagnostic: options.showDiagnostic ?? false,
  showReopenConversation: options.showReopenConversation ?? false,
});

const active = Symbol.for("@askdialog/product-block/client");
type Target = HTMLElement & { [active]?: () => void };

export const mountClientBlock = (
  page: Readonly<PageOptions> | undefined,
  target: Target,
  { productId, assistant, ...options }: ProductBlockOptions,
): ProductBlockHandle => {
  if (page === undefined || conflictsWithInstallation(page.apiKey))
    return { ready: Promise.resolve(false), dispose: () => undefined };

  target[active]?.();
  const controller = new AbortController();
  const slot = document.createElement("div");
  let block: { unmount(): void } | undefined;
  const dispose = () => {
    if (target[active] !== dispose) return;
    Reflect.deleteProperty(target, active);
    controller.abort();
    block?.unmount();
    slot.remove();
  };
  target[active] = dispose;

  const mount = async (): Promise<boolean> => {
    const renderer = await raceAbort(
      () => loadRenderer(page),
      controller.signal,
    );
    if (controller.signal.aborted || conflictsWithInstallation(page.apiKey)) {
      dispose();

      return false;
    }

    block = renderer.mountProductBlock(productId, slot, {
      ...rendererOptions(page, options),
      scope: "component",
      activateAssistant: () => requestAssistant(page, assistant),
    });
    // Cached renderers place the page's product ID in the light DOM.
    if (slot.firstElementChild?.shadowRoot == null) {
      rejectRenderer(page, renderer);
      throw new Error("Dialog: product block renderer needs an update.");
    }

    target.append(slot);

    return true;
  };

  const ready = mount().catch((error: unknown) => {
    if (!controller.signal.aborted) console.warn(error);
    dispose();

    return false;
  });

  return { ready, dispose };
};
