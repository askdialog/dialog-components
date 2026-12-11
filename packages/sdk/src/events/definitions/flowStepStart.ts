import type { FlowStepProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Sent on the first gesture of a two-gesture step, when the shopper chooses
 * to take or upload a photo, or accepts the email step.
 */
export const FLOW_STEP_START = "dialog_flow_step_start";

export interface FlowStepStartProperties
  extends DialogEventLocation,
    FlowStepProperties {}
