import type { DialogEventLinkType, DialogEventLocation } from "./values";

/**
 * A component opened: the AI Bar unfolds, the modal or the search opens.
 */
export const COMPONENT_OPEN = "dialog_component_open";

export type ComponentOpenProperties = DialogEventLocation &
  (
    | { link_type?: never; link_content?: never }
    /** Opened by a Dialog link. */
    | { link_type: DialogEventLinkType; link_content: string }
  );
