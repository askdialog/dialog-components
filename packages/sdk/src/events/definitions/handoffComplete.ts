import type { HandoffProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Sent when the helpdesk chat opens successfully after the shopper clicks
 * the handoff button.
 */
export const HANDOFF_COMPLETE = "dialog_handoff_complete";

export interface HandoffCompleteProperties
  extends DialogEventLocation,
    HandoffProperties {}
