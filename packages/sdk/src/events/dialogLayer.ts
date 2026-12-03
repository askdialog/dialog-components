// Miniature copy of trackDialogEvent from dialog-ecom's @dialog/storefront-events
// (private package): Dialog's surfaces push their events onto `window.dialogLayer`,
// as onto GA4's `dataLayer`, and the widget sends them on.
// Not declared on Window: the Dialog tag declares it for its gtag-style commands.
import type {
  DialogEventName,
  DialogEventProperties,
} from "./definitions/catalogue";
import type { PRODUCT_QUESTION_CLICKED } from "./definitions/productQuestionClicked";
import type { PRODUCT_QUESTION_VIEWED } from "./definitions/productQuestionViewed";

const DIALOG_LAYER_GLOBAL = "dialogLayer";

/** @deprecated Sent to PostHog only; use `dialog_product_question_view` and `dialog_product_question_click`. */
export type LegacyDialogEventName =
  | typeof PRODUCT_QUESTION_VIEWED
  | typeof PRODUCT_QUESTION_CLICKED;

const getDialogLayer = (): unknown[] => {
  const existing: unknown = Reflect.get(window, DIALOG_LAYER_GLOBAL);
  if (Array.isArray(existing)) {
    return existing;
  }
  const layer: unknown[] = [];
  Reflect.set(window, DIALOG_LAYER_GLOBAL, layer);

  return layer;
};

/** Push one Dialog event onto `window.dialogLayer`, for the widget to send. */
export const trackDialogEvent = <
  Name extends DialogEventName | LegacyDialogEventName,
>(
  event: Name,
  // The legacy events were never typed: their callers pass any object.
  properties: Name extends DialogEventName
    ? DialogEventProperties[Name]
    : object,
): void => {
  getDialogLayer().push({ ...properties, event });
};
