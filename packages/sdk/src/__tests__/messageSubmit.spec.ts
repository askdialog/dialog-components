import { expect, expectTypeOf, it, vi } from "vitest";
import {
  type DialogEventInputMethod,
  DialogEventSuggestionType,
  MESSAGE_SUBMIT,
  type MessageSubmitProperties,
  trackDialogEvent,
} from "../events";

it("describes a suggested question by origin and display position", () => {
  const dialogDataLayer: unknown[] = [];
  vi.stubGlobal("window", { dialogDataLayer });
  const question = {
    feature: "assistant",
    component: "cart_panel",
    message_id: "m1",
    input_method: "suggested_question",
  } as const;

  try {
    trackDialogEvent(MESSAGE_SUBMIT, {
      ...question,
      suggestion_type: DialogEventSuggestionType.Starter,
      suggestion_position: 2,
    });
    expect(dialogDataLayer).toEqual([
      {
        ...question,
        event: "dialog_message_submit",
        suggestion_type: "starter",
        suggestion_position: 2,
      },
    ]);
  } finally {
    vi.unstubAllGlobals();
  }

  expectTypeOf(question).toExtend<MessageSubmitProperties>();
  expectTypeOf<
    Omit<typeof question, "input_method"> & {
      input_method: Exclude<DialogEventInputMethod, "product_question">;
    }
  >().toExtend<MessageSubmitProperties>();
  expectTypeOf<MessageSubmitProperties["suggestion_type"]>().toEqualTypeOf<
    "starter" | "ai" | undefined
  >();
  expectTypeOf<
    typeof question & { suggestion_type: "ai" }
  >().not.toExtend<MessageSubmitProperties>();
  expectTypeOf<{
    feature: "assistant";
    component: "cart_panel";
    message_id: string;
    input_method: "typed";
    suggestion_type: "starter";
    suggestion_position: number;
  }>().not.toExtend<MessageSubmitProperties>();
});
