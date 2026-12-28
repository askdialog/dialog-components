import { consent, init } from "@askdialog/tracker";
import {
  allowsEvent,
  type PageOptions,
  reservePage,
} from "@askdialog/tracker/registry";
import { config } from "../config";
import type { DialogClient } from "../createDialog";
import { startDialogEventBridge } from "../events/bridge";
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

const conflictsWithInstallation = (apiKey: string): boolean => {
  const owners = [
    window.dialog?.instance?.apiKey,
    getAssistantRoot()?.dataset.apiKey,
  ];

  return owners.some((key) => isKey(key) && key !== apiKey);
};

export const reserveClientPage = (
  options: PageOptions,
  mode: "lightweight" | "constructor" = "lightweight",
): Readonly<PageOptions> | undefined => {
  if (typeof window === "undefined") return undefined;
  if (conflictsWithInstallation(options.apiKey)) {
    console.warn(
      "Dialog: Another API key already owns this page. Ignoring initialization.",
    );

    return undefined;
  }
  if (mode === "constructor" && isKey(options.apiKey) && hasLegacyTracker()) {
    return options;
  }

  return reservePage(options);
};

export const startTracking = (page: Readonly<PageOptions>): DialogClient => {
  init({
    apiKey: page.apiKey,
    apiUrl: config.monolithApiUrl,
    pageViews:
      page.pageViews ?? (page.platform === "shopify" ? false : undefined),
    source: page.pageViewSource,
  });

  startDialogEventBridge(page.apiKey);

  if (!hasLegacyTracker()) return { consent, track: trackSdkEvent };

  return {
    consent,
    track(name, params) {
      const allowed: boolean = allowsEvent(name, "sdk", page);
      if (allowed) trackSdkEvent(name, params);
    },
  };
};
