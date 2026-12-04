import type { FlowProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * A flow run started, once per run; a resumed run keeps its `flow_run_id`.
 */
export const FLOW_START = "dialog_flow_start";

export interface FlowStartProperties
  extends DialogEventLocation,
    FlowProperties {}
