// Needs no window and no document: it runs in the Shopify pixel's sandbox,
// which reaches cookies through `browser.cookie` only.
export type { CookieJar, PageLocation } from "./cookie.js";
export {
  deleteDialogVisitor,
  type DialogVisitor,
  getOrCreateDialogVisitor,
} from "./dialogVisitor.js";
export * from "./envelope.js";
export { sendStorefrontEvent } from "./sender.js";
export {
  DIALOG_SESSION_ID_COOKIE,
  getOrCreateDialogSessionId,
} from "./sessionCookie.js";
export {
  DIALOG_VISITOR_ID_COOKIE,
  getOrCreateDialogVisitorId,
} from "./visitorCookie.js";
