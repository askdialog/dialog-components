import { track, type TrackedEventName } from "@askdialog/tracker";
import type { TrackingOwner } from "../createDialog";
import { pushDialogEvent } from "./dialogLayer";

export const trackSdkEvent = (
  name: TrackedEventName,
  params: Record<string, unknown> | undefined,
  commerceOwner: TrackingOwner,
): void => {
  if (typeof name === "string" && name.startsWith("dialog_")) {
    pushDialogEvent(name, params);
  } else if (commerceOwner === "sdk") {
    track(name, params, "sdk");
  }
};
