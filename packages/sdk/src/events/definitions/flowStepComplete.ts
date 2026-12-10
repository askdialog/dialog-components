import type { FlowStepProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * A step answered.
 */
export const FLOW_STEP_COMPLETE = "dialog_flow_step_complete";

export interface FlowStepCompleteProperties
  extends DialogEventLocation,
    FlowStepProperties {
  /** The message that answers the step, when one does. */
  message_id?: string;
}
