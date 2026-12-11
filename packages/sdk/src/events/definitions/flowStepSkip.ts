import type { FlowStepProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Sent when the shopper skips a flow step. A skipped photo keeps its step number.
 * A disabled photo skipped automatically has no step number and sends no event.
 */
export const FLOW_STEP_SKIP = "dialog_flow_step_skip";

export interface FlowStepSkipProperties
  extends DialogEventLocation,
    FlowStepProperties {}
