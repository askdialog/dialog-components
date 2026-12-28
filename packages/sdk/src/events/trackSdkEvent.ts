import { track, type TrackedEventName } from "@askdialog/tracker";
import { pushDialogEvent } from "./dialogLayer";

export const trackSdkEvent = (
  name: TrackedEventName,
  params?: Record<string, unknown>,
): void => {
  if (typeof name === "string" && name.startsWith("dialog_")) {
    pushDialogEvent(name, params);
  } else {
    track(name, params, "sdk");
  }
};
