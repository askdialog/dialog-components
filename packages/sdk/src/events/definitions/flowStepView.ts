import type { FlowStepProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * A step seen.
 * Counted once half visible for one continuous second, through `createImpressionTracker` of `@askdialog/dialog-sdk/impressions`.
 */
export const FLOW_STEP_VIEW = "dialog_flow_step_view";

export interface FlowStepViewProperties
  extends DialogEventLocation,
    FlowStepProperties {}
