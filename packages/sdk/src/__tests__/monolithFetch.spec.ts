// @vitest-environment jsdom
import { identifiers } from "@askdialog/tracker";
import { afterEach, expect, it, vi } from "vitest";
import { fetchMonolith } from "../services/monolithFetch";

vi.mock("@askdialog/tracker", () => ({ identifiers: vi.fn() }));

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("cancels the request while waiting for the tracker", async () => {
  vi.mocked(identifiers).mockImplementation(() => new Promise(() => {}));
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const controller = new AbortController();

  const request = fetchMonolith("key", "/public/search/config", {
    signal: controller.signal,
  });
  controller.abort();

  await expect(request).rejects.toBe(controller.signal.reason);
  expect(fetch).not.toHaveBeenCalled();
});

it("sends the request when the tracker cannot supply identifiers", async () => {
  vi.mocked(identifiers).mockRejectedValue(new Error("unavailable"));
  const response = new Response("{}");
  const fetch = vi.fn().mockResolvedValue(response);
  vi.stubGlobal("fetch", fetch);

  await expect(fetchMonolith("key", "/public/search/config")).resolves.toBe(
    response,
  );
  expect(fetch).toHaveBeenCalledWith(expect.any(String), {
    headers: { "x-dialog-api-key": "key" },
  });
});
