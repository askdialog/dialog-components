import { config } from "../config";
import { assistantScriptFailed } from "./assistantLoad";
import type { Dialog } from "../Dialog";
import { EventsHandler } from "../EventsHandler";
import {
  ASSISTANT_ROOT_ID,
  getAssistantRoot,
  isAssistantReady,
  rememberRetry,
} from "./assistantRoot";
import { resolveUserId } from "./resolveUserId";
import type { CurrentProduct, DialogConstructor } from "../types/constructor";
import {
  type DetailedLocaleInfo,
  getDetailedLocaleInfo,
} from "../utils/localization";

const SCRIPT_DELAY_MS = 50;

interface AssistantContext {
  userId: string;
  eventsHandler: EventsHandler;
  needsMount: boolean;
}

const resolveEventsHandler = (
  owner: Dialog | undefined,
  locale: string,
  customer?: string,
): EventsHandler => {
  const existing = owner?.eventsHandler;
  if (existing !== undefined)
    return new EventsHandler(locale, customer, existing);

  const handler = new EventsHandler(locale, customer);
  if (owner === undefined) return handler;

  // The widget only notifies the global client. Never queue into an
  // unreachable handler when the old instance is read-only.
  if (
    Object.isExtensible(owner) &&
    Reflect.set(owner, "eventsHandler", handler) &&
    owner.eventsHandler === handler
  ) {
    return handler;
  }

  return new EventsHandler(locale, customer, {});
};

export const assistantContext = (
  locale: string,
  customer?: string,
): AssistantContext => {
  const first = window.dialog?.instance;
  const root = getAssistantRoot();
  const currentUser = first?.userId;
  const userId = currentUser ?? root?.dataset.userId ?? resolveUserId(customer);

  return {
    userId,
    eventsHandler: resolveEventsHandler(
      first,
      locale,
      customer === userId ? customer : undefined,
    ),
    needsMount: first === undefined && root === null,
  };
};

export const writeAssistantLocale = (
  mountNode: HTMLElement,
  localeInfo: DetailedLocaleInfo,
): void => {
  mountNode.dataset.shopIsoCode = localeInfo.languageCode;
  mountNode.dataset.countryCode = localeInfo.countryCode;
  mountNode.dataset.language = localeInfo.language;
  // The Shopify theme extension sets data-locale to the language iso code.
  mountNode.dataset.locale = localeInfo.languageCode;
};

export const applyAssistantProduct = (product?: CurrentProduct): void => {
  // The runtime reads the first root even when a legacy integration has added a second one.
  const mountNode = getAssistantRoot();
  if (mountNode === null) {
    console.warn(
      "Dialog: assistant mount node not found; the current product declaration has no effect.",
    );

    return;
  }

  if (product === undefined) {
    delete mountNode.dataset.productId;
    delete mountNode.dataset.variantId;

    return;
  }

  mountNode.dataset.productId = product.id;
  if (product.variantId === undefined) {
    delete mountNode.dataset.variantId;
  } else {
    mountNode.dataset.variantId = product.variantId;
  }
};

const injectAssistantScript = (
  root: HTMLElement,
  options: AssistantOptions,
  attempt: number,
): void => {
  const script = document.createElement("script");
  if (options.ignoreOneTrustAutoBlock) {
    // OneTrust intercepts the src setter, so the exemption must already be present.
    script.setAttribute("data-ot-ignore", "");
  }
  script.defer = true;
  script.async = true;
  script.type = "module";
  const failed = () => {
    script.onerror = null;
    script.remove();
    if (isAssistantReady() || root.childNodes.length > 0) return;
    root.remove();
    rememberRetry(root, () => {
      setTimeout(
        () => injectAssistantScript(root, options, attempt + 1),
        SCRIPT_DELAY_MS,
      );
    });
    assistantScriptFailed();
  };
  script.onerror = failed;
  script.onload = () => {
    script.onerror = null;
  };
  try {
    // Browsers remember failed module URLs for the lifetime of the page.
    script.src =
      attempt === 0
        ? config.assistantUrl
        : `${config.assistantUrl}?retry=${attempt}`;
    document.head.insertBefore(script, document.head.firstChild);
  } catch {
    failed();
  }
};

type AssistantOptions = Pick<
  DialogConstructor,
  "apiKey" | "locale" | "countryCode" | "product" | "analyticsConsent"
> & {
  userId: string;
  disableAddToCart: boolean;
  ignoreOneTrustAutoBlock: boolean;
};

export const loadAssistant = (options: AssistantOptions): void => {
  const {
    apiKey,
    userId,
    locale,
    countryCode,
    product,
    disableAddToCart,
    analyticsConsent,
  } = options;
  const localeInfo = getDetailedLocaleInfo(locale, countryCode);
  if (localeInfo === null) {
    console.error("Missing locale information");

    return;
  }

  const root = document.createElement("div");
  root.id = ASSISTANT_ROOT_ID;
  root.dataset.apiKey = apiKey;
  root.dataset.userId = userId;
  writeAssistantLocale(root, localeInfo);
  if (disableAddToCart) {
    root.dataset.disableAddToCart = "true";
  }
  if (analyticsConsent === "granted") {
    root.dataset.analyticsConsent = analyticsConsent;
  }
  document.body.appendChild(root);
  if (product !== undefined) {
    applyAssistantProduct(product);
  }

  setTimeout(() => injectAssistantScript(root, options, 0), SCRIPT_DELAY_MS);
};
