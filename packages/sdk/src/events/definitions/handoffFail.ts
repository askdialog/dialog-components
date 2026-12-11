import type { HandoffProperties } from "./groups";
import type { DialogEventFailReason, DialogEventLocation } from "./values";

/**
 * Sent with `helpdesk_missing` if the helpdesk is unavailable after 10 seconds.
 * In that case this is the only handoff event. After a handoff click, an
 * unsuccessful chat opening sends `chat_not_opened`.
 */
export const HANDOFF_FAIL = "dialog_handoff_fail";

export interface HandoffFailProperties
  extends DialogEventLocation,
    HandoffProperties {
  fail_reason: DialogEventFailReason;
}
