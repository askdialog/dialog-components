import {
  deleteDialogVisitor,
  getOrCreateDialogVisitor,
} from "../core/dialogVisitor.js";
import type { StorefrontVisitor } from "../core/envelope.js";
import { documentCookieJar } from "./documentCookieJar.js";
import { currentWindowId, forgetWindowId } from "./windowId.js";

// Another Dialog script may have set the cookies since the last read.
export const readDialogIdentity = async (): Promise<
  StorefrontVisitor | undefined
> => {
  const visitor = await getOrCreateDialogVisitor(
    documentCookieJar,
    window.location,
  );

  if (visitor === undefined) {
    return undefined;
  }
  const { dialog_visitor_id, dialog_session_id } = visitor;
  const window_id = currentWindowId();

  return {
    dialog_visitor_id,
    ...(dialog_session_id === undefined ? {} : { dialog_session_id }),
    ...(window_id === undefined ? {} : { window_id }),
  };
};

export const forgetDialogIdentity = async (
  withdrawal: "local" | "remote",
): Promise<void> => {
  forgetWindowId();
  // The sender clears shared cookies. A delayed tab could erase a new grant.
  if (withdrawal === "local")
    await deleteDialogVisitor(documentCookieJar, window.location);
};
