import { createLayers, layers, recordLayerDecision } from "./dialogLayer.js";
import { CONSENT_QUEUE_FILL } from "../core/eventNames.js";
import {
  allowsEvent,
  hasPageKey,
  MAX_PENDING_EVENTS,
  resolvePageOptions,
} from "./registry.js";
import {
  consent,
  eventSource,
  identifiers,
  type InitOptions,
  track as record,
  init as startTracker,
} from "./api.js";
import { subscribeConsent } from "./consent.js";
import { warn } from "./warn.js";
import { failStart, readiness, subscribeVisitor } from "./tracker.js";

// A late pre-bridge widget spreads the layer record into a second native call.
// Symbols survive that spread but never enter a JSON event.
export const NATIVE_DELIVERED = Symbol.for("@askdialog/native-delivered/v1");

const localInstance = {
  layers,
  supportsDialogBridge: true,
  api: { consent, identifiers, init, track },
  supportsPageRegistry: true,
  failStart,
  readiness,
  subscribeVisitor,
  subscribeConsent,
};

interface TrackerInstance {
  layers?: typeof layers;
  supportsDialogBridge?: boolean;
  api?: Partial<typeof localInstance.api>;
  failStart?: typeof failStart;
  readiness?: typeof readiness;
  subscribeConsent?: typeof subscribeConsent;
  subscribeVisitor?: typeof subscribeVisitor;
  watchingLayer?: true;
}

type TrackerWindow = Window & { __dialogTracker?: TrackerInstance };

const reserveTrackerPage = (options: InitOptions) => {
  if (typeof window === "undefined") return undefined;
  const page: TrackerWindow = window;
  const existing = page.__dialogTracker;
  if (existing !== undefined && typeof existing.api?.init !== "function") {
    warn(
      "The existing tracker cannot initialize. Keeping its available capabilities.",
    );

    return undefined;
  }

  return resolvePageOptions(options, "tracker");
};

export const getTrackerInstance = (): TrackerInstance => {
  try {
    const page: TrackerWindow = window;
    page.__dialogTracker ??= localInstance;

    return page.__dialogTracker;
  } catch {
    // Server-side imports and calls have no browser instance to share.
    return localInstance;
  }
};

export const getTrackerLayers = (): typeof layers => {
  const instance = getTrackerInstance();
  if (instance.layers !== undefined) return instance.layers;
  const legacy = createLayers();
  if (!Object.isExtensible(instance)) return legacy;
  instance.layers = legacy;
  // A prior tracker cannot report historical decisions, but can still share
  // new ones from the moment a compatible script or reader attaches.
  if (instance.api?.consent !== undefined) {
    let attaching = true;
    instance.subscribeConsent?.((granted) => {
      // A synchronous grant describes the current state, not the time of grant.
      if (attaching && granted) return;
      recordLayerDecision(granted, MAX_PENDING_EVENTS, legacy);
    });
    attaching = false;
  }

  return legacy;
};

// Older bundles can call window.__dialogTracker.api.init directly. Both paths must reserve first.
export function init(options: InitOptions): void {
  try {
    const page = reserveTrackerPage(options);
    if (page === undefined) {
      if (!hasPageKey(options)) {
        getTrackerInstance().failStart?.();
      }

      return;
    }
    const instance = getTrackerInstance();
    const settings = {
      apiKey: page.apiKey,
      pageViews: page.pageViews,
      apiUrl: options.apiUrl,
      source: options.source,
    };
    if (instance === localInstance) {
      startTracker(settings);
    } else {
      instance.api?.init?.(settings);
    }
  } catch {
    // Invalid commands and older trackers must not interrupt the host page.
  }
}

// Both old scripts calling the global API and new clients delegating to an
// older tracker must check the owner before the event enters the consent queue.
export function track(...args: Parameters<typeof record>): void {
  const [name, params, rawSource] = args;
  const forwarded: { [NATIVE_DELIVERED]?: unknown } | undefined = params;
  if (forwarded?.[NATIVE_DELIVERED] === name) return;
  const source = eventSource(rawSource);
  if (name === CONSENT_QUEUE_FILL || !allowsEvent(name, source)) return;
  const instance = getTrackerInstance();
  if (instance === localInstance) {
    record(name, params, source);
  } else {
    instance.api?.track?.(name, params, source);
  }
}
