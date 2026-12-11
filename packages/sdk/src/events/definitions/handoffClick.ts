import type { HandoffProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Sent when the shopper clicks the handoff button to open the helpdesk chat.
 * The attempt is then recorded as `dialog_handoff_complete` or `dialog_handoff_fail`.
 */
export const HANDOFF_CLICK = "dialog_handoff_click";

export interface HandoffClickProperties
  extends DialogEventLocation,
    HandoffProperties {}
