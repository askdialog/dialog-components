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
  /**
   * Position in the run, starting at 1. Count every step, including a photo the
   * shopper skips. Omit automatically skipped disabled photo steps from the count.
   * A form of question cards sent as one message counts as one step. A resumed
   * run continues the browser's saved count. Without it, send no step events.
   */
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

/**
 * The product's original list, including when the shopper opens its details.
 * Recommendations and comparisons carry `message_id`, search results carry
 * `query_id`, optional backend-issued `ranking_id` and client-owned `search_id`.
 * Cross-sell lists carry none of these identifiers.
 */
export type ProductListProperties = { flow_id?: string } & (
  | {
      list_type:
        | typeof DialogEventListType.Recommendation
        | typeof DialogEventListType.Comparison;
      message_id: string;
      query_id?: never;
      ranking_id?: never;
      search_id?: never;
    }
  | {
      list_type: typeof DialogEventListType.SearchResults;
      query_id: string;
      /** Shared cached ranking, issued by the backend. */
      ranking_id?: string;
      /** Client-owned logical search ID, reused across pages, filters, sorts and retries. */
      search_id?: string;
      message_id?: never;
    }
  | {
      list_type: typeof DialogEventListType.CrossSell;
      message_id?: never;
      query_id?: never;
      ranking_id?: never;
      search_id?: never;
    }
);

/** A product outside any list. */
export interface NoProductListProperties {
  list_type?: never;
  message_id?: never;
  query_id?: never;
  ranking_id?: never;
  search_id?: never;
  flow_id?: never;
}

export interface HandoffProperties {
  handoff_type: DialogEventHandoffType;
  /** The helpdesk, e.g. `gorgias`, `zendesk`. */
  provider: string;
  /** The assistant message that offered the handoff. */
  message_id: string;
}
