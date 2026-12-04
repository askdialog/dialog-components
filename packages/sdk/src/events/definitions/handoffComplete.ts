import type { HandoffProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * The helpdesk's chat opened.
 */
export const HANDOFF_COMPLETE = "dialog_handoff_complete";

export interface HandoffCompleteProperties
  extends DialogEventLocation,
    HandoffProperties {}
