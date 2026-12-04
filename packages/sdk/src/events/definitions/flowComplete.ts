import type { FlowProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * A flow run completed.
 */
export const FLOW_COMPLETE = "dialog_flow_complete";

export interface FlowCompleteProperties
  extends DialogEventLocation,
    FlowProperties {}
