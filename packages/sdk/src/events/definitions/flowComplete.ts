import type { FlowProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Sent when the flow result is shown.
 * An email step offered after the result comes after this event.
 */
export const FLOW_COMPLETE = "dialog_flow_complete";

export interface FlowCompleteProperties
  extends DialogEventLocation,
    FlowProperties {}
