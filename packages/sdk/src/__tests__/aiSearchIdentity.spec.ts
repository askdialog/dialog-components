import { afterEach, expect, it, vi } from "vitest";
import { type AiSearchRequest, searchAi } from "../index";

const query = { indexName: "products_fr_be", query: "robe rouge" };
const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
  });

afterEach(() => vi.unstubAllGlobals());

it.each([
  [
    "019b42f4-fde0-7000-8000-000000000001",
    "019b42f4-fde0-7000-8000-000000000002",
  ],
  ["chat:message/opaque-1", "chat:message/opaque-2"],
])(
  "forwards client search %s from the first call across refinements and retries",
  async (first, next) => {
    const requests: AiSearchRequest[] = [
      { requests: [query], search_id: first },
      { requests: [{ ...query, page: 1 }], search_id: first },
      {
        requests: [
          { ...query, facetFilters: [[{ attribute: "color", value: "red" }]] },
        ],
        search_id: first,
      },
      { requests: [{ ...query, sort: "price_asc" }], search_id: first },
      { requests: [query], search_id: first }, // Retry of the original request.
      { requests: [query], search_id: next }, // Explicit request, identical text.
    ];
    // The server fixture shares a ranking, returns fresh execution IDs and no search ID.
    const responses = requests.map((_, index) => ({
      results: [
        { queryID: `execution-${index}`, ranking_id: "shared-ranking" },
      ],
    }));
    const fetch = vi.fn();
    for (const response of responses) {
      fetch.mockResolvedValueOnce(json(response));
    }
    vi.stubGlobal("fetch", fetch);

    const received = [];
    for (const request of requests) {
      received.push(await searchAi("key", request));
    }

    expect(fetch).toHaveBeenCalledTimes(requests.length); // No initialization call.
    expect(fetch.mock.calls.map(([, init]) => JSON.parse(init.body))).toEqual(
      requests,
    );
    expect(received).toEqual(responses); // No inferred, generated or response-dependent ID.
  },
);

it("preserves a correlation echo without replacing the caller's opaque ID", async () => {
  const request: AiSearchRequest = {
    requests: [query],
    search_id: "chat:message/opaque",
  };
  const response = {
    results: [
      {
        queryID: "execution",
        ranking_id: "ranking",
        search_id: request.search_id,
      },
    ],
  };
  const fetch = vi.fn().mockResolvedValue(json(response));
  vi.stubGlobal("fetch", fetch);
  expect(await searchAi("key", request)).toEqual(response);
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(request);
});

it("keeps a missing search ID absent on the request and response", async () => {
  const request: AiSearchRequest = { requests: [query] };
  const response = {
    results: [{ queryID: "execution", ranking_id: "ranking" }],
  };
  const fetch = vi.fn().mockResolvedValue(json(response));
  vi.stubGlobal("fetch", fetch);
  expect(await searchAi("key", request)).toEqual(response);
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(request);
});
