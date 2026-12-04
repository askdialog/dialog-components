import type { FlowStepProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * A step skipped.
 */
export const FLOW_STEP_SKIP = "dialog_flow_step_skip";

export interface FlowStepSkipProperties
  extends DialogEventLocation,
    FlowStepProperties {}
