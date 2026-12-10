import type {
  DialogEventAttachmentType,
  DialogEventInputMethod,
  DialogEventLocation,
} from "./values";

/**
 * A message sent to the server, flow steps included; never its text.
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
