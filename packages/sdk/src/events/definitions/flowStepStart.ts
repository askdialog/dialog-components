import type { FlowStepProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Sent on the first gesture of a two-gesture step, when the shopper chooses
 * to take or upload a photo, or accepts the email step.
 * A resumed run with no saved step count sends no step events.
 */
export const FLOW_STEP_START = "dialog_flow_step_start";

export interface FlowStepStartProperties
  extends DialogEventLocation,
    FlowStepProperties {}
