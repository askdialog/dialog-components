// @vitest-environment jsdom
import { afterEach, assert, beforeEach, expect, it, vi } from "vitest";
import { createDialog } from "../createDialog";
import { getDialogEventBridge } from "../events/bridge";
import { bridgeKey } from "../events/bridgeState";
import { requestQuestions, selectQuestion } from "../product-block";
import { DIALOG_CUSTOM_EVENT } from "../types/events";
import type { BlockClient } from "../services/blockClient";

const settings = { apiKey: "shop", locale: "fr-FR" };
const track = vi.fn();
let consent: (granted: boolean) => void;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("dialogDataLayer", []);
  vi.stubGlobal("__dialogTracker", {
    supportsPageRegistry: true,
    supportsDialogBridge: true,
    api: { init: vi.fn(), track },
    subscribeConsent(listener: typeof consent) {
      consent = listener;

      return () => {};
    },
  });
});

afterEach(() => {
  document.body.replaceChildren();
  document.head.querySelectorAll("script").forEach((script) => script.remove());
  delete window.dialog;
  Reflect.deleteProperty(window, bridgeKey);
  Reflect.deleteProperty(window, Symbol.for("@askdialog/page/v1"));
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("keeps the most recent block action during a single assistant load", async () => {
  const first = createDialog(settings).productBlock;
  const second = createDialog(settings).productBlock;
  expect(window.dialog?.instance).toBeUndefined();
  const receive = vi.fn();
  window.addEventListener(DIALOG_CUSTOM_EVENT, receive);
  try {
    first?.openAssistantWithSuggestions({
      questions: [{ question: "First?" }],
    });
    const message = {
      productId: "B",
      productTitle: "Night cream",
      selectedVariantId: "variant",
      question: "Can I use it twice a day?",
    };
    second?.sendProductMessage(message);
    await vi.dynamicImportSettled();
    vi.advanceTimersByTime(50);
    expect(document.scripts).toHaveLength(1);
    expect(receive).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("dialogAssistant:ready"));
    await Promise.resolve();
    expect(receive).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        detail: { type: "PRODUCT_QUESTION", payload: message },
      }),
    );
  } finally {
    window.removeEventListener(DIALOG_CUSTOM_EVENT, receive);
  }
});

it("sends a question click once to each destination and leaves refused actions out of PostHog", () => {
  vi.stubGlobal("dialogAssistant", { isReady: true });
  const client = createDialog(settings).productBlock;
  assert.isDefined(client);
  const pick = (id: string) =>
    selectQuestion(
      {
        client,
        productId: "A",
        productTitle: "Cream",
        selectedVariantId: "V",
        questions: [{ id, question: "Daily?" }],
        recommendationId: "list",
      },
      0,
    );
  pick("before");
  consent(false);
  pick("refused");
  consent(true);
  const receive = vi.fn();
  getDialogEventBridge("shop")?.attachPostHog(receive);
  track.mockClear();
  pick("allowed");
  expect(track).toHaveBeenCalledExactlyOnceWith(
    "dialog_product_question_click",
    expect.objectContaining({
      product_question_id: "allowed",
      question_list_id: "list",
      position: 1,
    }),
    "sdk",
  );
  expect(receive).toHaveBeenCalledExactlyOnceWith(
    "dialog_product_question_clicked",
    expect.objectContaining({
      product_question_id: "allowed",
      product_id: "A",
      recommendation_id: "list",
      position: 1,
    }),
    expect.any(Object),
  );
});

it("ignores a replaced request even with an older client that cannot abort", async () => {
  const receive = vi.fn();
  const getSuggestions = vi.fn<BlockClient["getSuggestions"]>(async (id) => ({
    questions: [{ question: id }],
  }));
  const dispose = requestQuestions({ getSuggestions }, "old", receive);
  requestQuestions({ getSuggestions }, "other", receive);
  dispose();
  await Promise.resolve();
  expect(
    getSuggestions.mock.calls.map(([, options]) => options?.signal?.aborted),
  ).toEqual([true, false]);
  expect(receive).toHaveBeenCalledExactlyOnceWith({
    questions: [{ question: "other" }],
  });
});
