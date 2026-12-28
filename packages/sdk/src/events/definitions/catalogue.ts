// Links each event name to its properties, for `trackDialogEvent` to check them.
import type { COMPONENT_VIEW, ComponentViewProperties } from "./componentView";
import type { COMPONENT_OPEN, ComponentOpenProperties } from "./componentOpen";
import type {
  PRODUCT_QUESTION_VIEW,
  ProductQuestionViewProperties,
} from "./productQuestionView";
import type {
  PRODUCT_QUESTION_CLICK,
  ProductQuestionClickProperties,
} from "./productQuestionClick";
import type { MESSAGE_SUBMIT, MessageSubmitProperties } from "./messageSubmit";
import type {
  PRODUCT_LIST_VIEW,
  ProductListViewProperties,
} from "./productListView";
import type { PRODUCT_CLICK, ProductClickProperties } from "./productClick";
import type { PRODUCT_ADD, ProductAddProperties } from "./productAdd";
import type { FLOW_START, FlowStartProperties } from "./flowStart";
import type { FLOW_STEP_VIEW, FlowStepViewProperties } from "./flowStepView";
import type { FLOW_STEP_START, FlowStepStartProperties } from "./flowStepStart";
import type {
  FLOW_STEP_COMPLETE,
  FlowStepCompleteProperties,
} from "./flowStepComplete";
import type { FLOW_STEP_SKIP, FlowStepSkipProperties } from "./flowStepSkip";
import type { FLOW_COMPLETE, FlowCompleteProperties } from "./flowComplete";
import type { HANDOFF_VIEW, HandoffViewProperties } from "./handoffView";
import type { HANDOFF_CLICK, HandoffClickProperties } from "./handoffClick";
import type {
  HANDOFF_COMPLETE,
  HandoffCompleteProperties,
} from "./handoffComplete";
import type { HANDOFF_FAIL, HandoffFailProperties } from "./handoffFail";

export interface DialogEventProperties {
  [COMPONENT_VIEW]: ComponentViewProperties;
  [COMPONENT_OPEN]: ComponentOpenProperties;
  [PRODUCT_QUESTION_VIEW]: ProductQuestionViewProperties;
  [PRODUCT_QUESTION_CLICK]: ProductQuestionClickProperties;
  [MESSAGE_SUBMIT]: MessageSubmitProperties;
  [PRODUCT_LIST_VIEW]: ProductListViewProperties;
  [PRODUCT_CLICK]: ProductClickProperties;
  [PRODUCT_ADD]: ProductAddProperties;
  [FLOW_START]: FlowStartProperties;
  [FLOW_STEP_VIEW]: FlowStepViewProperties;
  [FLOW_STEP_START]: FlowStepStartProperties;
  [FLOW_STEP_COMPLETE]: FlowStepCompleteProperties;
  [FLOW_STEP_SKIP]: FlowStepSkipProperties;
  [FLOW_COMPLETE]: FlowCompleteProperties;
  [HANDOFF_VIEW]: HandoffViewProperties;
  [HANDOFF_CLICK]: HandoffClickProperties;
  [HANDOFF_COMPLETE]: HandoffCompleteProperties;
  [HANDOFF_FAIL]: HandoffFailProperties;
}

export type DialogEventName = keyof DialogEventProperties;

// Technical diagnostics bypass the merchant-facing trackDialogEvent call.
export type { TrackerDiagnosticProperties as DialogDiagnosticProperties } from "@askdialog/tracker/core";
