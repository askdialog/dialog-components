import type {
  DialogEventItem,
  FlowProperties,
  FlowStepProperties,
  HandoffProperties,
  NoProductListProperties,
  ProductListProperties,
} from "./groups";
import type { DialogEventLocation, DialogEventValue } from "./values";

type ComponentOpenProperties =
  | { link_type?: never; link_content?: never }
  | { link_type: DialogEventValue<"link_type">; link_content: string };

interface ProductQuestionProperties {
  /** Null for a question generated on the fly. */
  product_question_id: string | null;
  /** 1-based, in the component. */
  position: number;
  /** The draw of questions, the server's `recommendation_id`; null when none. */
  question_list_id: string | null;
}

type MessageSubmitProperties = {
  message_id: string;
  attachment_type?: DialogEventValue<"attachment_type">;
} & (
  | { input_method: "product_question"; product_question_id: string | null }
  | {
      input_method: Exclude<
        DialogEventValue<"input_method">,
        "product_question"
      >;
      product_question_id?: never;
    }
);

type ProductEventProperties = ProductListProperties | NoProductListProperties;

/**
 * The properties the emitter passes for each Dialog event. `feature` and
 * `component` are on every event; the widget adds `locale`, `country_code`
 * and `page_product_id`.
 */
export interface DialogEventProperties {
  /** A component seen, once per session and component; none for `modal`. Counted once half visible for one continuous second, through `@askdialog/dialog-sdk/impressions`. */
  dialog_component_view: DialogEventLocation;
  /** A component opened: the AI Bar unfolds, the modal or the search opens. */
  dialog_component_open: DialogEventLocation & ComponentOpenProperties;
  /** A product question seen. Counted once half visible for one continuous second, through `@askdialog/dialog-sdk/impressions`. */
  dialog_product_question_view: DialogEventLocation & ProductQuestionProperties;
  dialog_product_question_click: DialogEventLocation &
    ProductQuestionProperties;
  /** Every message sent to the server, flow steps included; never its text. */
  dialog_message_submit: DialogEventLocation & MessageSubmitProperties;
  /** The products of a list seen, only those seen; empty `items` for no results. Counted once half visible for one continuous second, through `@askdialog/dialog-sdk/impressions`. */
  dialog_product_list_view: DialogEventLocation &
    ProductListProperties & { items: DialogEventItem[] };
  /** A click on a product, in a list or not. */
  dialog_product_click: DialogEventLocation &
    ProductEventProperties & { items: [DialogEventItem] };
  /** Products the cart accepted; "add all" is one event. */
  dialog_product_add: DialogEventLocation &
    ProductEventProperties & { items: DialogEventItem[] };
  /** Once per flow run; a resumed run keeps its `flow_run_id`. */
  dialog_flow_start: DialogEventLocation & FlowProperties;
  /** A step seen. Counted once half visible for one continuous second, through `@askdialog/dialog-sdk/impressions`. */
  dialog_flow_step_view: DialogEventLocation & FlowStepProperties;
  /** The first gesture of a two-gesture step: photo (take or upload), email (accept). */
  dialog_flow_step_start: DialogEventLocation & FlowStepProperties;
  /** A step answered; `message_id` when a message answers it. */
  dialog_flow_step_complete: DialogEventLocation &
    FlowStepProperties & { message_id?: string };
  dialog_flow_step_skip: DialogEventLocation & FlowStepProperties;
  dialog_flow_complete: DialogEventLocation & FlowProperties;
  /** The handoff button seen. Counted once half visible for one continuous second, through `@askdialog/dialog-sdk/impressions`. */
  dialog_handoff_view: DialogEventLocation & HandoffProperties;
  dialog_handoff_click: DialogEventLocation & HandoffProperties;
  /** The helpdesk's chat opened. */
  dialog_handoff_complete: DialogEventLocation & HandoffProperties;
  dialog_handoff_fail: DialogEventLocation &
    HandoffProperties & { fail_reason: DialogEventValue<"fail_reason"> };
}

export type DialogEventName = keyof DialogEventProperties;
