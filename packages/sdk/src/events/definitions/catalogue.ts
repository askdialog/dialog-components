// Links each event name to its properties, for `trackDialogEvent` to check them.
import { COMPONENT_VIEW, type ComponentViewProperties } from "./componentView";
import { COMPONENT_OPEN, type ComponentOpenProperties } from "./componentOpen";
import {
  PRODUCT_QUESTION_VIEW,
  type ProductQuestionViewProperties,
} from "./productQuestionView";
import {
  PRODUCT_QUESTION_CLICK,
  type ProductQuestionClickProperties,
} from "./productQuestionClick";
import { MESSAGE_SUBMIT, type MessageSubmitProperties } from "./messageSubmit";
import {
  PRODUCT_LIST_VIEW,
  type ProductListViewProperties,
} from "./productListView";
import { PRODUCT_CLICK, type ProductClickProperties } from "./productClick";
import { PRODUCT_ADD, type ProductAddProperties } from "./productAdd";
import { FLOW_START, type FlowStartProperties } from "./flowStart";
import { FLOW_STEP_VIEW, type FlowStepViewProperties } from "./flowStepView";
import { FLOW_STEP_START, type FlowStepStartProperties } from "./flowStepStart";
import {
  FLOW_STEP_COMPLETE,
  type FlowStepCompleteProperties,
} from "./flowStepComplete";
import { FLOW_STEP_SKIP, type FlowStepSkipProperties } from "./flowStepSkip";
import { FLOW_COMPLETE, type FlowCompleteProperties } from "./flowComplete";
import { HANDOFF_VIEW, type HandoffViewProperties } from "./handoffView";
import { HANDOFF_CLICK, type HandoffClickProperties } from "./handoffClick";
import {
  HANDOFF_COMPLETE,
  type HandoffCompleteProperties,
} from "./handoffComplete";
import { HANDOFF_FAIL, type HandoffFailProperties } from "./handoffFail";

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

const catalogue = {
  [COMPONENT_VIEW]: true,
  [COMPONENT_OPEN]: true,
  [PRODUCT_QUESTION_VIEW]: true,
  [PRODUCT_QUESTION_CLICK]: true,
  [MESSAGE_SUBMIT]: true,
  [PRODUCT_LIST_VIEW]: true,
  [PRODUCT_CLICK]: true,
  [PRODUCT_ADD]: true,
  [FLOW_START]: true,
  [FLOW_STEP_VIEW]: true,
  [FLOW_STEP_START]: true,
  [FLOW_STEP_COMPLETE]: true,
  [FLOW_STEP_SKIP]: true,
  [FLOW_COMPLETE]: true,
  [HANDOFF_VIEW]: true,
  [HANDOFF_CLICK]: true,
  [HANDOFF_COMPLETE]: true,
  [HANDOFF_FAIL]: true,
} satisfies Record<DialogEventName, true>;

export const isCatalogueEvent = (name: string): name is DialogEventName =>
  Object.hasOwn(catalogue, name);

// Technical diagnostics bypass the merchant-facing trackDialogEvent call.
export type { TrackerDiagnosticProperties as DialogDiagnosticProperties } from "@askdialog/tracker/core";
