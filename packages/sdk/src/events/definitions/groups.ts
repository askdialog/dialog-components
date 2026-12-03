// Property groups shared by several events.
import type {
  DialogEventHandoffType,
  DialogEventListType,
  DialogEventStepType,
} from "./values";

/** A flow run. `flow_run_id` is the server's `qualification_id`. */
export interface FlowProperties {
  flow_id: string;
  flow_run_id: string;
}

export interface FlowStepProperties extends FlowProperties {
  step_type: DialogEventStepType;
  /** 1-based. */
  step_number: number;
}

export interface ProductQuestionProperties {
  /** Null for a question generated on the fly. */
  product_question_id: string | null;
  /** 1-based, in the component. */
  position: number;
  /** The draw of questions, the server's `recommendation_id`; null when none. */
  question_list_id: string | null;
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
      list_type:
        | typeof DialogEventListType.Recommendation
        | typeof DialogEventListType.Comparison;
      message_id: string;
      query_id?: never;
    }
  | {
      list_type: typeof DialogEventListType.SearchResults;
      query_id: string;
      message_id?: never;
    }
  | {
      list_type: typeof DialogEventListType.CrossSell;
      message_id?: never;
      query_id?: never;
    }
);

/** A product outside any list. */
export interface NoProductListProperties {
  list_type?: never;
  message_id?: never;
  query_id?: never;
  flow_id?: never;
}

export interface HandoffProperties {
  handoff_type: DialogEventHandoffType;
  /** The helpdesk, e.g. `gorgias`, `zendesk`. */
  provider: string;
  /** The assistant message that offered the handoff. */
  message_id: string;
}
