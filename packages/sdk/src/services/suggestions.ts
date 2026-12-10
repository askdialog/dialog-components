import { Suggestion } from "../types/suggestion";
import { fetchMonolith } from "./monolithFetch";

const PRODUCT_QUESTIONS_PATH = "/public/product-page-questions";

export const loadSuggestions = async (
  apiKey: string,
  locale: string,
  productId: string,
  limit?: number,
): Promise<Suggestion> => {
  const pagePath =
    typeof window === "undefined" ? "/" : window.location.pathname;
  const query = new URLSearchParams({ pagePath, locale, productId });
  if (limit !== undefined) {
    query.set("limit", String(limit));
  }

  const response = await fetchMonolith(
    apiKey,
    `${PRODUCT_QUESTIONS_PATH}?${query.toString()}`,
  );
  const data = await response.json();

  return data as Suggestion;
};
