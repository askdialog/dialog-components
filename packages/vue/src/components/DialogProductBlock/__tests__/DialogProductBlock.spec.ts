// @vitest-environment jsdom
import type { Dialog, Suggestion } from "@askdialog/dialog-sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp, h } from "vue";
import DialogProductBlock from "../DialogProductBlock.vue";

const questions = (count: number): Suggestion["questions"] =>
  Array.from({ length: count }, (_, index) => ({
    id: `question-${index + 1}`,
    question: `Question ${index + 1}?`,
  }));

describe("product block shown questions", () => {
  let openAssistantWithSuggestions: ReturnType<typeof vi.fn>;
  let container: HTMLDivElement;
  let unmount: () => void;

  const renderWith = async (suggestion: Suggestion): Promise<void> => {
    const client = {
      locale: "en",
      theme: { primaryColor: "#000000", ctaTextColor: "#ffffff" },
      getLocalizationInformations: () => ({ languageCode: "en" }),
      getSuggestions: vi.fn().mockResolvedValue(suggestion),
      openAssistantWithSuggestions,
      sendProductMessage: vi.fn(),
    } as unknown as Dialog;
    const app = createApp({
      render: () =>
        h(DialogProductBlock, {
          client,
          productId: "8123456789",
          productTitle: "Night cream",
        }),
    });
    app.mount(container);
    unmount = () => app.unmount();
    await vi.waitFor(() => {
      if (!container.querySelector(".dialog-block-suggestions-item")) {
        throw new Error("questions not shown yet");
      }
    });
  };

  const shownQuestions = (): string[] =>
    Array.from(
      container.querySelectorAll(".dialog-block-suggestions-item-label"),
      (label) => label.textContent?.trim() ?? "",
    );

  beforeEach(() => {
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      },
    );
    openAssistantWithSuggestions = vi.fn();
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(() => {
    unmount();
    container.remove();
    vi.unstubAllGlobals();
  });

  it("shows the organization's number of questions, in the order received", async () => {
    await renderWith({ questions: questions(5), shownCount: 4 });

    expect(shownQuestions()).toEqual([
      "Question 1?",
      "Question 2?",
      "Question 3?",
      "Question 4?",
    ]);
  });

  it("shows 2 questions when the response carries no count", async () => {
    await renderWith({ questions: questions(5) });

    expect(shownQuestions()).toEqual(["Question 1?", "Question 2?"]);
  });

  it("shows every question received when there are fewer than the count", async () => {
    await renderWith({ questions: questions(3), shownCount: 5 });

    expect(shownQuestions()).toHaveLength(3);
  });

  it("still hands every question received to the ask something else panel", async () => {
    await renderWith({ questions: questions(5), shownCount: 1 });

    container
      .querySelector<HTMLButtonElement>(".dialog-ask-something-else")
      ?.click();

    expect(openAssistantWithSuggestions).toHaveBeenCalledWith(
      expect.objectContaining({ questions: questions(5) }),
    );
  });
});
