import type { BlockClient } from "../services/blockClient";
import type { Suggestion } from "../types/suggestion";

export { observeQuestions, selectQuestion } from "./questions";
export { blockStyle } from "./style";

const PANEL_QUESTIONS_LIMIT = 5;
const DEFAULT_SHOWN_COUNT = 2;

export const shownQuestions = (
  data?: Partial<Suggestion>,
): Suggestion["questions"] | undefined =>
  data?.questions?.slice(0, data.shownCount ?? DEFAULT_SHOWN_COUNT);

export function requestQuestions(
  client: Pick<BlockClient, "getSuggestions">,
  productId: string,
  update: (data?: Suggestion) => void,
): () => void {
  const controller = new AbortController();
  const { signal } = controller;

  const load = async () => {
    let data: Suggestion | undefined;
    try {
      data = await client.getSuggestions(productId, {
        limit: PANEL_QUESTIONS_LIMIT,
        signal,
      });
    } catch (error) {
      if (!signal.aborted)
        console.error("Dialog: could not load product questions", error);
    }
    // Older clients ignore the signal and may still resolve after replacement.
    if (!signal.aborted) update(data);
  };
  void load();

  return () => controller.abort();
}
