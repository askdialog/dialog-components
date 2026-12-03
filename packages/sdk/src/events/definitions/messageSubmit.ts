import type {
  AttachmentType,
  DialogEventLocation,
  InputMethod,
} from "./values";

/**
 * A message sent to the server, flow steps included; never its text.
 */
export const MESSAGE_SUBMIT = "dialog_message_submit";

export type MessageSubmitProperties = DialogEventLocation & {
  message_id: string;
  attachment_type?: AttachmentType;
} & (
    | {
        input_method: typeof InputMethod.ProductQuestion;
        product_question_id: string | null;
      }
    | {
        input_method: Exclude<InputMethod, typeof InputMethod.ProductQuestion>;
        product_question_id?: never;
      }
  );
