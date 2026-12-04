import type { HandoffProperties } from "./groups";
import type { DialogEventLocation } from "./values";

/**
 * The handoff button seen.
 * Counted once half visible for one continuous second, through `createImpressionTracker` of `@askdialog/dialog-sdk/impressions`.
 */
export const HANDOFF_VIEW = "dialog_handoff_view";

export interface HandoffViewProperties
  extends DialogEventLocation,
    HandoffProperties {}
