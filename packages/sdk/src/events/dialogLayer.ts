// Miniature copy of trackDialogEvent from dialog-ecom's @dialog/storefront-events
// (private package): Dialog's surfaces push their events onto `window.dialogDataLayer`,
// as onto GA4's `dataLayer`, and the widget sends them on.
// Not declared on Window: the Dialog tag declares it for its gtag-style commands.
import type {
  DialogEventName,
  DialogEventProperties,
} from "./definitions/catalogue";
import type { PRODUCT_QUESTION_CLICKED } from "./definitions/productQuestionClicked";
import type { PRODUCT_QUESTION_VIEWED } from "./definitions/productQuestionViewed";

/** @deprecated Sent to PostHog only; use `dialog_product_question_view` and `dialog_product_question_click`. */
export type LegacyDialogEventName =
  | typeof PRODUCT_QUESTION_VIEWED
  | typeof PRODUCT_QUESTION_CLICKED;

const getDialogDataLayer = (): unknown[] => {
  const current: unknown = Reflect.get(window, "dialogDataLayer");
  const legacy: unknown = Reflect.get(window, "dialogLayer");
  // Keep the push handler installed by an older CDN widget, if present.
  const layer: unknown[] = Array.isArray(legacy)
    ? legacy
    : Array.isArray(current)
      ? current
      : [];
  Reflect.set(window, "dialogDataLayer", layer);
  Reflect.set(window, "dialogLayer", layer);
  if (Array.isArray(current) && current !== layer) {
    for (const entry of current) {
      layer.push(entry);
    }
  }

  return layer;
};

// One tuple per event, so a name typed as a union still needs the properties of the event it sends.
type DialogEventArguments =
  | {
      [Name in DialogEventName]: [
        event: Name,
        properties: DialogEventProperties[Name],
      ];
    }[DialogEventName]
  // The legacy events were never typed: their callers pass any object.
  | [event: LegacyDialogEventName, properties: object];

export const pushDialogEvent = (
  event: string,
  properties: object = {},
): void => {
  getDialogDataLayer().push({ ...properties, event });
};

/** Push one Dialog event onto `window.dialogDataLayer`, for the widget to send. */
export const trackDialogEvent = (
  ...[event, properties]: DialogEventArguments
): void => pushDialogEvent(event, properties);
