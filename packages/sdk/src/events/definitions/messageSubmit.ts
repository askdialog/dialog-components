import type {
  DialogAttachmentType,
  DialogEventLocation,
  DialogInputMethod,
} from "./values";

/**
 * A message sent to the server, flow steps included; never its text.
 */
export const MESSAGE_SUBMIT = "dialog_message_submit";

export type MessageSubmitProperties = DialogEventLocation & {
  message_id: string;
  attachment_type?: DialogAttachmentType;
} & (
    | {
        input_method: typeof DialogInputMethod.ProductQuestion;
        product_question_id: string | null;
      }
    | {
        input_method: Exclude<
          DialogInputMethod,
          typeof DialogInputMethod.ProductQuestion
        >;
        product_question_id?: never;
      }
  );
