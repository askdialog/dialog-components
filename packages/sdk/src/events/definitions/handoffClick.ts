import type { HandoffProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * The handoff button clicked.
 */
export const HANDOFF_CLICK = "dialog_handoff_click";

export interface HandoffClickProperties
  extends DialogEventLocation,
    HandoffProperties {}
