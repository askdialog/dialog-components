// @vitest-environment jsdom
import { consent, identifiers, init } from "@askdialog/tracker";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { searchAi } from "../services/aiSearch";
import { loadDialogConfig } from "../services/dialogConfig";
import { searchLexical, searchLexicalFacets } from "../services/search";

const query = { indexName: "products_fr_be", query: "shirt" };
const products = { requests: [query] };
const counts = { ...query, facets: ["color"] };
const sent: Record<string, string>[] = [];

beforeEach(() => {
  vi.stubGlobal("fetch", (_url: string, request: RequestInit) => {
    sent.push(request.headers as Record<string, string>);

    return Promise.resolve(new Response("{}"));
  });
  init({ apiKey: "key", pageViews: false });
  consent(true);
});

afterEach(() => {
  consent(false);
  sent.length = 0;
  vi.unstubAllGlobals();
});

it("sends the current storefront identifiers on both lexical routes by default", async () => {
  const ids = await identifiers();
  expect(ids.dialog_visitor_id).toEqual(expect.any(String));

  await searchLexical("key", products);
  await searchLexicalFacets("key", counts);

  const headers = {
    "Content-Type": "application/json",
    "x-dialog-api-key": "key",
    "dialog-page-view-id": ids.page_view_id,
    "dialog-visitor-id": ids.dialog_visitor_id,
    "dialog-session-id": ids.dialog_session_id,
    "dialog-window-id": ids.window_id,
  };
  expect(sent).toStrictEqual([headers, headers]);
});

it("still sends both requests with only the page identifier without consent", async () => {
  consent(false);
  const { page_view_id } = await identifiers();

  await searchLexical("key", products);
  await searchLexicalFacets("key", counts);

  const headers = {
    "Content-Type": "application/json",
    "x-dialog-api-key": "key",
    "dialog-page-view-id": page_view_id,
  };
  expect(sent).toStrictEqual([headers, headers]);
});

it.each([null, "forged"])(
  "keeps both routes anonymous for a context with visitor %s",
  async (visitorId) => {
    const options = { requestContext: { visitorId } };

    await searchLexical("key", products, options);
    await searchLexicalFacets("key", counts, options);

    expect(sent).toHaveLength(2);
    for (const headers of sent) {
      expect(headers).not.toHaveProperty("dialog-visitor-id");
      expect(headers["dialog-session-id"]).toEqual(expect.any(String));
    }
  },
);

it("uses the matching visitor until consent is withdrawn during a read", async () => {
  const { dialog_visitor_id } = await identifiers();
  const options = { requestContext: { visitorId: dialog_visitor_id ?? null } };

  await searchLexical("key", products, options);
  const pending = searchLexicalFacets("key", counts, options);
  consent(false);
  await pending;

  expect(sent[0]["dialog-visitor-id"]).toBe(dialog_visitor_id);
  expect(sent[1]).not.toHaveProperty("dialog-visitor-id");
  expect(sent[1]).not.toHaveProperty("dialog-session-id");
});

it("cancels both pending sends even with a shared context", async () => {
  const controller = new AbortController();
  const options = {
    signal: controller.signal,
    requestContext: { visitorId: null },
  };

  const hits = searchLexical("key", products, options);
  const facets = searchLexicalFacets("key", counts, options);
  controller.abort();

  await expect(hits).rejects.toBe(controller.signal.reason);
  await expect(facets).rejects.toBe(controller.signal.reason);
  await identifiers();
  expect(sent).toHaveLength(0);
});

it("limits the visitor restriction to lexical requests", async () => {
  const { dialog_visitor_id } = await identifiers();
  const options = { requestContext: { visitorId: null } };

  await searchLexical("key", products, options);
  await searchAi("key", products, options);
  await loadDialogConfig("key", "fr");

  expect(sent.map((headers) => headers["dialog-visitor-id"])).toEqual([
    undefined,
    dialog_visitor_id,
    dialog_visitor_id,
  ]);
});
