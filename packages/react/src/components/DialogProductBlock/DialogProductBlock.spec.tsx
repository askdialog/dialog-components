// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Dialog, Suggestion } from "@askdialog/dialog-sdk";
import { DialogProductBlock } from "./DialogProductBlock";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const questions = (count: number): Suggestion["questions"] =>
  Array.from({ length: count }, (_, index) => ({
    id: `question-${index + 1}`,
    question: `Question ${index + 1}?`,
  }));

describe("product block shown questions", () => {
  let openAssistantWithSuggestions: ReturnType<typeof vi.fn>;
  let container: HTMLDivElement;
  let root: Root;

  const renderWith = async (suggestion: Suggestion): Promise<void> => {
    const client = {
      locale: "en",
      theme: { primaryColor: "#000000", ctaTextColor: "#ffffff" },
      getLocalizationInformations: () => ({ languageCode: "en" }),
      getSuggestions: vi.fn().mockResolvedValue(suggestion),
      openAssistantWithSuggestions,
      sendProductMessage: vi.fn(),
    } as unknown as Dialog;
    await act(async () => {
      root.render(
        <DialogProductBlock
          client={client}
          productId="8123456789"
          productTitle="Night cream"
        />,
      );
    });
  };

  const shownQuestions = (): string[] =>
    Array.from(
      container.querySelectorAll(".dialog-block-suggestions-item-label"),
      (label) => label.textContent ?? "",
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
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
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

    act(() =>
      container
        .querySelector<HTMLButtonElement>(".dialog-ask-something-else")
        ?.click(),
    );

    expect(openAssistantWithSuggestions).toHaveBeenCalledWith(
      expect.objectContaining({ questions: questions(5) }),
    );
  });
});
