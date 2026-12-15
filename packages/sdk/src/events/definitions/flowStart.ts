import type { FlowProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Sent once when a new flow run begins.
 * A resumed run keeps its `flow_run_id` and does not send another start event.
 */
export const FLOW_START = "dialog_flow_start";

export interface FlowStartProperties
  extends DialogEventLocation,
    FlowProperties {}
