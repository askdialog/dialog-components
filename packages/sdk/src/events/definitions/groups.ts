import type { DialogEventValue } from "./values";

/** A flow run. `flow_run_id` is the server's `qualification_id`. */
export interface FlowProperties {
  flow_id: string;
  flow_run_id: string;
}

export interface FlowStepProperties extends FlowProperties {
  step_type: DialogEventValue<"step_type">;
  /** 1-based. */
  step_number: number;
}

/** A product, with GA4's item names. */
export interface DialogEventItem {
  /** The store's product id, the GA4 `item_id` of `view_item` and `add_to_cart`. */
  item_id: string;
  /** 1-based position in its list; none outside a list. */
  index?: number;
}

/** The list a product comes from, by the server identifier of what produced it. */
export type ProductListProperties = { flow_id?: string } & (
  | {
      list_type: "recommendation" | "comparison";
      message_id: string;
      query_id?: never;
    }
  | { list_type: "search_results"; query_id: string; message_id?: never }
  | { list_type: "cross_sell"; message_id?: never; query_id?: never }
);

/** A product outside any list. */
export interface NoProductListProperties {
  list_type?: never;
  message_id?: never;
  query_id?: never;
  flow_id?: never;
}

export interface HandoffProperties {
  handoff_type: DialogEventValue<"handoff_type">;
  /** The helpdesk, e.g. `gorgias`, `zendesk`. */
  provider: string;
  /** The assistant message that offered the handoff. */
  message_id: string;
}
