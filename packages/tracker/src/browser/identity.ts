import {
  deleteDialogVisitor,
  getOrCreateDialogVisitor,
} from "../core/dialogVisitor.js";
import type { StorefrontVisitor } from "../core/envelope.js";
import { documentCookieJar } from "./documentCookieJar.js";
import { currentWindowId, forgetWindowId } from "./windowId.js";

// Re-read per event: another Dialog script may have set the cookies since.
export const readDialogIdentity = async (): Promise<
  StorefrontVisitor | undefined
> => {
  const visitor = await getOrCreateDialogVisitor(
    documentCookieJar,
    window.location,
  );

  return visitor === undefined
    ? undefined
    : { ...visitor, window_id: currentWindowId() };
};

export const forgetDialogIdentity = async (): Promise<void> => {
  forgetWindowId();
  await deleteDialogVisitor(documentCookieJar, window.location);
};
