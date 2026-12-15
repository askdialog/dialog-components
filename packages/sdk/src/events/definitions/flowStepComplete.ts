import type { FlowStepProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Sent when the shopper completes a flow step. A form with several question
 * cards submitted as one message counts as one step.
 * A message answer adds `message_id` and sends `dialog_message_submit` next.
 * Completing the email step sends no message.
 * A resumed run with no saved step count sends no step events.
 */
export const FLOW_STEP_COMPLETE = "dialog_flow_step_complete";

export interface FlowStepCompleteProperties
  extends DialogEventLocation,
    FlowStepProperties {
  /** The message that answers the step, when one does. */
  message_id?: string;
}
