import { consent, init } from "@askdialog/tracker";
import {
  allowsEvent,
  currentPageOptions,
  type PageOptions,
  reservePage,
} from "@askdialog/tracker/registry";
import { config } from "../config";
import type { DialogClient } from "../createDialog";
import { trackSdkEvent } from "../events/trackSdkEvent";
import { getAssistantRoot } from "./assistantRoot";

// A standalone 0.5 tracker may already own the page. Its key is private, so
// keep the constructor's original delegation without claiming a registry slot.
const hasLegacyTracker = (): boolean => {
  const page: Window & {
    __dialogTracker?: {
      supportsPageRegistry?: boolean;
      api?: Record<string, unknown>;
    };
  } = window;
  const tracker = page.__dialogTracker;

  return (
    tracker?.supportsPageRegistry === undefined &&
    ["init", "track", "consent", "identifiers"].every(
      (method) => typeof tracker?.api?.[method] === "function",
    ) &&
    !Reflect.has(window, Symbol.for("@askdialog/page/v1"))
  );
};

const isKey = (key: unknown): key is string =>
  typeof key === "string" && key.trim() !== "";

export const conflictsWithInstallation = (
  apiKey: string,
  root = getAssistantRoot(),
): boolean => {
  const owners = [window.dialog?.instance?.apiKey, root?.dataset.apiKey];

  return owners.some((key) => isKey(key) && key !== apiKey);
};

// modal.liquid renders before setupModal.js. The SDK also uses this root ID.
const matchesShopifyEmbed = (
  apiKey: string,
  root: HTMLElement | null,
): boolean => {
  const host: Window & { DIALOG_VARIABLES?: { apiKey?: string } } = window;

  return (
    root?.dataset.shopCountryCode !== undefined &&
    root.dataset.apiKey === apiKey &&
    host.DIALOG_VARIABLES?.apiKey === apiKey
  );
};

const withShopifyDefaults = (
  options: PageOptions,
  root: HTMLElement | null,
): PageOptions => {
  if (
    options.platform !== undefined ||
    !matchesShopifyEmbed(options.apiKey, root)
  ) {
    return options;
  }
  const page = currentPageOptions();
  if (page?.platform !== undefined) return options;

  return {
    ...options,
    platform: "shopify",
    pageViews: options.pageViews ?? page?.pageViewSource !== undefined,
  };
};

export const reserveClientPage = (
  options: PageOptions,
): { kind: "shared" | "legacy"; page: Readonly<PageOptions> } | undefined => {
  if (typeof window === "undefined") return undefined;
  const root = getAssistantRoot();
  if (conflictsWithInstallation(options.apiKey, root)) {
    console.warn(
      "Dialog: Another API key already owns this page. Ignoring initialization.",
    );

    return undefined;
  }
  const settings = withShopifyDefaults(options, root);
  if (isKey(options.apiKey) && hasLegacyTracker()) {
    return { kind: "legacy", page: settings };
  }

  const page = reservePage(settings);

  return page === undefined ? undefined : { kind: "shared", page };
};

export const startTracking = (
  page: Readonly<PageOptions>,
  apiUrl = config.monolithApiUrl,
): Pick<DialogClient, "consent" | "track"> => {
  init({
    apiKey: page.apiKey,
    apiUrl,
    pageViews:
      page.pageViews ?? (page.platform === "shopify" ? false : undefined),
    source: page.pageViewSource,
  });

  if (!hasLegacyTracker()) return { consent, track: trackSdkEvent };

  return {
    consent,
    track(name, params) {
      const allowed: boolean = allowsEvent(name, "sdk", page);
      if (allowed) trackSdkEvent(name, params);
    },
  };
};
