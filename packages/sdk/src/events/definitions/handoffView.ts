import type { HandoffProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Sent when at least half the handoff button is visible for one continuous
 * second, through the SDK impression tracker. A missing helpdesk sends only
 * `dialog_handoff_fail`.
 */
export const HANDOFF_VIEW = "dialog_handoff_view";

export interface HandoffViewProperties
  extends DialogEventLocation,
    HandoffProperties {}
