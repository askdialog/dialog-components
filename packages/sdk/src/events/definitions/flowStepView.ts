import type { FlowStepProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * Sent when at least half the flow step is visible for one continuous second,
 * through the SDK impression tracker. Like all step events, it requires the
 * browser's step count. A resumed run with no saved count sends no step events.
 */
export const FLOW_STEP_VIEW = "dialog_flow_step_view";

export interface FlowStepViewProperties
  extends DialogEventLocation,
    FlowStepProperties {}
