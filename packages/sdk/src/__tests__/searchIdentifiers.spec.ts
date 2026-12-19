// @vitest-environment jsdom
import { consent, identifiers, init } from "@askdialog/tracker";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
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
