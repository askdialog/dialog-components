import { expect, it, vi } from "vitest";
import type { DialogClient } from "../createDialog";
import { createSearchBinding } from "../search/createSearchBinding";
import { createSearchController } from "../search/createSearchController";
import { createSearchDraft } from "../search/createSearchDraft";
import type { SearchController } from "../search/types";

const factories = { createSearchController, createSearchDraft };
const index = "products_fr_be";

const setup = (query = "") => {
  const load = Promise.withResolvers<SearchController>();
  const client = {
    createSearchController: vi.fn<DialogClient["createSearchController"]>(
      () => load.promise,
    ),
  };
  const transport = vi.fn(async () => ({ results: [] }));
  const options = {
    client,
    transport,
    language: "fr",
    country: "BE",
    initialSearchState: { [index]: { query } },
  };
  const binding = createSearchBinding(options, factories);
  const ready = createSearchController({
    ...options,
    currency: "EUR",
    analytics: {
      surface: "search_page",
      trackSelectSearchResult: vi.fn(),
      trackViewSearchResults: vi.fn(),
    },
  });

  return { binding, client, ready, load, transport };
};

it("keeps the latest input visible and submits it once when the client loads", async () => {
  const { binding, ready, load, transport } = setup();
  binding.start?.();
  binding.open();
  binding.setSearchState({ [index]: { query: "coat" } });
  const refine = vi.fn(() => ({ [index]: { query: "coats" } }));
  binding.setSearchState(refine);
  binding.search();
  expect(binding.getSnapshot().searchState[index].query).toBe("coats");
  expect(transport).not.toHaveBeenCalled();

  load.resolve(ready);
  await load.promise;
  expect(refine).toHaveBeenCalledOnce();
  expect(binding.getSnapshot().context.currency).toBe("EUR");
  expect(transport).toHaveBeenCalledOnce();
  expect(transport.mock.calls[0]).toMatchObject([
    { requests: [{ query: "coats" }] },
    expect.anything(),
  ]);
  binding.dispose();
});

it("drops the latest request when closed before loading", async () => {
  const { binding, ready, load, transport } = setup();
  binding.start?.();
  binding.open();
  binding.search();
  binding.close();
  load.resolve(ready);
  await load.promise;
  expect(transport).not.toHaveBeenCalled();
  binding.dispose();
});

it("disposes a late controller after unmount", async () => {
  const { binding, ready, load, transport, client } = setup();
  const dispose = vi.spyOn(ready, "dispose");
  binding.start?.();
  binding.setSearchState({ [index]: { query: "old" } });
  binding.search();
  binding.close();
  expect(binding.getSnapshot().searchState[index].query).toBe("");
  binding.dispose();
  expect(client.createSearchController.mock.calls[0][0].signal?.aborted).toBe(
    true,
  );
  load.resolve(ready);
  await load.promise;
  expect(dispose).toHaveBeenCalledOnce();
  expect(transport).not.toHaveBeenCalled();
});

it("reports a failed load and accepts a single explicit retry", async () => {
  const { binding, ready, load, client, transport } = setup();
  const failure = new Error("offline");
  client.createSearchController.mockRejectedValueOnce(failure);
  binding.start?.();
  binding.search();
  await Promise.resolve();
  expect(binding.getSnapshot().results).toEqual({
    status: "error",
    error: failure,
  });
  binding.retry();
  binding.retry();
  load.resolve(ready);
  await load.promise;
  expect(client.createSearchController).toHaveBeenCalledTimes(2);
  expect(transport).toHaveBeenCalledOnce();
  binding.dispose();
});

it("still searches when early edits return to the initial query", async () => {
  const { binding, ready, load, transport } = setup("coat");
  binding.start?.();
  binding.search();
  binding.setSearchState({ [index]: { query: "coats" } });
  binding.setSearchState({ [index]: { query: "coat" } });
  load.resolve(ready);
  await load.promise;
  expect(transport).toHaveBeenCalledOnce();
  binding.dispose();
});

it("does not submit twice when the latest page change already sends immediately", async () => {
  const { binding, ready, load, transport } = setup("coat");
  binding.start?.();
  binding.setSearchState({ [index]: { query: "coat", page: 2 } });
  binding.search();
  load.resolve(ready);
  await load.promise;
  expect(transport).toHaveBeenCalledOnce();
  binding.dispose();
});

it("retains edits outside the products index without sending a products request", async () => {
  const { binding, ready, load, transport } = setup("coat");
  binding.start?.();
  binding.setSearchState((state) => ({
    ...state,
    collections_fr_be: { query: "winter" },
  }));
  load.resolve(ready);
  await load.promise;
  expect(binding.getSnapshot().searchState.collections_fr_be.query).toBe(
    "winter",
  );
  expect(transport).not.toHaveBeenCalled();
  binding.dispose();
});
