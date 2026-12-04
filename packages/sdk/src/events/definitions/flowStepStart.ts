import type { FlowStepProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * The first gesture of a two-gesture step: photo (take or upload), email (accept).
 */
export const FLOW_STEP_START = "dialog_flow_step_start";

export interface FlowStepStartProperties
  extends DialogEventLocation,
    FlowStepProperties {}
