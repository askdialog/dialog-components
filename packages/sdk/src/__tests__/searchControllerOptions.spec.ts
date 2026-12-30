import { expect, it, vi } from "vitest";
import { searchControllerOptions } from "../search/searchControllerOptions";

const client = {
  apiKey: "shop",
  currency: "EUR",
  search: vi.fn(),
  trackOpenedSearch: vi.fn(),
  trackViewSearchResults: vi.fn(),
  trackSelectSearchResult: vi.fn(),
};
const options = { client, language: "fr", country: "BE" };

it("uses the client's market and bound lexical transport by default", async () => {
  const { currency, transport } = searchControllerOptions(options);
  expect(currency).toBe("EUR");
  await transport?.({ requests: [] });
  expect(client.search.mock.contexts).toEqual([client]);
});

it("respects controller overrides without changing the client's AI defaults", () => {
  const ai = { ...options, mode: "ai" } as const;
  const transport = vi.fn();
  const custom = searchControllerOptions({ ...ai, currency: "CHF", transport });
  expect(custom.currency).toBe("CHF");
  expect(custom.transport).toBe(transport);
  expect(searchControllerOptions(ai).transport).toBeUndefined();
  expect(searchControllerOptions(ai).currency).toBe("EUR");
});
