import type { HandoffProperties } from "./groups";
import type { DialogEventLocation, DialogFailReason } from "./values";

/**
 * The handoff failed: no `handoff_view` before a missing helpdesk.
 */
export const HANDOFF_FAIL = "dialog_handoff_fail";

export interface HandoffFailProperties
  extends DialogEventLocation,
    HandoffProperties {
  fail_reason: DialogFailReason;
}
