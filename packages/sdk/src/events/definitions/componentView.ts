import type { DialogEventLocation } from "./values";

/**
 * A component seen, once per session and component; never for the modal.
 * Counted once half visible for one continuous second, through `createImpressionTracker` of `@askdialog/dialog-sdk/impressions`.
 */
export const COMPONENT_VIEW = "dialog_component_view";

export type ComponentViewProperties = DialogEventLocation;
