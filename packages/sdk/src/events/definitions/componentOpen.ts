import type { DialogEventLinkType, DialogEventLocation } from "./values";

/**
 * Sent when the AI Bar unfolds, the modal opens, or search opens.
 * An opening from a Dialog link also carries `link_type` and `link_content`.
 */
export const COMPONENT_OPEN = "dialog_component_open";

export type ComponentOpenProperties = DialogEventLocation &
  (
    | { link_type?: never; link_content?: never }
    /** Opened by a Dialog link. */
    | { link_type: DialogEventLinkType; link_content: string }
  );
