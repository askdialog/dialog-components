import { type CookieJar, deleteCookie, type PageLocation } from "./cookie.js";
import {
  DIALOG_SESSION_ID_COOKIE,
  getOrCreateDialogSessionId,
} from "./sessionCookie.js";
import {
  DIALOG_VISITOR_ID_COOKIE,
  getOrCreateDialogVisitorId,
} from "./visitorCookie.js";

// Named as in a storefront event's `data.context`.
export interface DialogVisitor {
  dialog_visitor_id: string;
  dialog_session_id?: string;
}

// Called on every event, after consent. Undefined without a stored visitor cookie;
// a session that cannot be stored only leaves the event without one.
export const getOrCreateDialogVisitor = async (
  jar: CookieJar,
  location: PageLocation,
): Promise<DialogVisitor | undefined> => {
  const visitorId = await getOrCreateDialogVisitorId(jar, location);
  if (visitorId === undefined) {
    return undefined;
  }

  return {
    dialog_visitor_id: visitorId,
    dialog_session_id: await getOrCreateDialogSessionId(jar, location).catch(
      () => undefined,
    ),
  };
};

export const deleteDialogVisitor = async (
  jar: CookieJar,
  location: PageLocation,
): Promise<void> => {
  await deleteCookie(jar, DIALOG_VISITOR_ID_COOKIE, location);
  await deleteCookie(jar, DIALOG_SESSION_ID_COOKIE, location);
};
