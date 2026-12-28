// Needs no window and no document: it runs in the Shopify pixel's sandbox,
// which reaches cookies through `browser.cookie` only.
export type { CookieJar, PageLocation } from "./cookie.js";
export {
  type DialogVisitor,
  getOrCreateDialogVisitor,
} from "./dialogVisitor.js";
export {
  attributeStorefrontEvent,
  createStorefrontEvent,
  type StorefrontAttribution,
  type StorefrontEvent,
  type StorefrontEventContext,
  type StorefrontEventInput,
  type StorefrontPage,
  type StorefrontSource,
  type StorefrontVisitor,
  type UnattributedStorefrontEvent,
  WINDOW_ID_STORAGE_KEY,
} from "./envelope.js";
export type {
  StorefrontEventName,
  TrackerDiagnosticProperties,
} from "./eventNames.js";
export { sendStorefrontEvent } from "./sender.js";
