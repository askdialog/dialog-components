import type { DialogEventLocation } from "./values";

/**
 * Sent when at least half the component is visible for one continuous second,
 * through the SDK impression tracker. Analytics counts at most one view per
 * session and component. The modal has no component view event.
 */
export const COMPONENT_VIEW = "dialog_component_view";

export type ComponentViewProperties = DialogEventLocation;
