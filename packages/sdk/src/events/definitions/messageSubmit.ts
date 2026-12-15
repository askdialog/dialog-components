import type {
  DialogEventAttachmentType,
  DialogEventInputMethod,
  DialogEventLocation,
} from "./values";

/**
 * Sent for each shopper message sent to the server, including flow answers.
 * The event carries no message text. A product question carries `product_question_id`.
 * A message that answers a flow step follows `dialog_flow_step_complete`.
 * After the flow result, "more recommendations" is `assistant` and `suggested_question`.
 */
export const MESSAGE_SUBMIT = "dialog_message_submit";

export type MessageSubmitProperties = DialogEventLocation & {
  message_id: string;
  attachment_type?: DialogEventAttachmentType;
} & (
    | {
        input_method: typeof DialogEventInputMethod.ProductQuestion;
        product_question_id: string | null;
      }
    | {
        input_method: Exclude<
          DialogEventInputMethod,
          typeof DialogEventInputMethod.ProductQuestion
        >;
        product_question_id?: never;
      }
  );
