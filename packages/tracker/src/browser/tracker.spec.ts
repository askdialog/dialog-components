// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://localhost/"}
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { StorefrontEvent } from "../core/envelope.js";

const requests: StorefrontEvent[][] = [];
const statuses: number[] = [];
const config = { apiKey: "test", pageViews: false };

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers({ now: new Date("2026-12-01T10:00:00Z") });
  const page = Object.assign(new EventTarget(), {
    location: new URL("https://localhost/search"),
    screen,
    history: {},
  });
  vi.stubGlobal("window", page);
  vi.spyOn(document, "addEventListener").mockImplementation(
    page.addEventListener.bind(page),
  );
  vi.stubGlobal("addEventListener", page.addEventListener.bind(page));
  vi.stubGlobal("fetch", async (_url: string, { body }: RequestInit) => {
    requests.push(JSON.parse(String(body)) as StorefrontEvent[]);

    return { status: statuses.shift() ?? 202 };
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  requests.length = 0;
  statuses.length = 0;
  sessionStorage.clear();
  document.cookie = "_dialog_visitor_id=; Max-Age=0; Path=/; Secure";
  document.cookie = "_dialog_session_id=; Max-Age=0; Path=/; Secure";
});

it("discards pending and denied actions while preserving a returning visitor on initial denial", async () => {
  document.cookie = "_dialog_visitor_id=returning; Secure";
  const { init, track, consent, identifiers } = await import("../index.js");
  init(config);
  track("view_item");
  consent(false);
  track("add_to_cart");
  await vi.runAllTimersAsync();
  expect(requests).toEqual([]);
  expect(document.cookie).toBe("_dialog_visitor_id=returning");
  expect(await identifiers()).toEqual({ page_view_id: expect.any(String) });

  consent(true);
  track("purchase");
  await vi.runAllTimersAsync();
  expect(requests.flat()).toHaveLength(1);
  const [purchase] = requests.flat();
  expect(purchase.type).toBe("com.dialog.storefront.purchase");
  expect(purchase.data.context).toMatchObject({
    dialog_visitor_id: "returning",
    dialog_session_id: expect.any(String),
  });
});

it("stops a pending identity read on withdrawal and starts a fresh session on regrant", async () => {
  const { init, track, consent, identifiers } = await import("../index.js");
  init(config);
  consent(true);
  const first = await identifiers();
  expect(first.dialog_visitor_id).toBeDefined();
  expect(first.dialog_session_id).toBeDefined();
  const stored = document.cookie;
  vi.spyOn(document, "cookie", "get").mockImplementationOnce(() => {
    consent(false);

    return stored;
  });
  track("add_to_cart");
  await vi.runAllTimersAsync();
  expect(document.cookie).toBe("");
  expect(requests).toEqual([]);

  consent(true);
  track("purchase");
  const next = await identifiers();
  expect(next.dialog_visitor_id).toBeDefined();
  expect(next.dialog_visitor_id).not.toBe(first.dialog_visitor_id);
  expect(next.dialog_session_id).toBeDefined();
  expect(next.dialog_session_id).not.toBe(first.dialog_session_id);
  await vi.runAllTimersAsync();
  expect(requests.flat()).toMatchObject([{ data: { context: next } }]);
});

it("drops an action without a stored visitor and resumes when cookies work", async () => {
  const { init, track, consent, identifiers } = await import("../index.js");
  const blocked = vi
    .spyOn(document, "cookie", "set")
    .mockImplementation(() => {});
  init(config);
  consent(true);
  track("view_item");
  await vi.runAllTimersAsync();
  expect(await identifiers()).toEqual({ page_view_id: expect.any(String) });
  expect(requests).toEqual([]);

  blocked.mockRestore();
  track("add_to_cart");
  await vi.runAllTimersAsync();
  expect(requests.flat()).toMatchObject([
    { type: "com.dialog.storefront.add_to_cart" },
  ]);
});

it.each([49, 50, 51])(
  "retains up to the first 50 of %i actions with their original context",
  async (count) => {
    const { init, track, consent, identifiers } = await import("../index.js");
    init(config);
    const original = window.location.href;
    const { page_view_id } = await identifiers();
    const expected = [];
    for (let n = 1; n <= count; n++) {
      vi.advanceTimersByTime(10);
      track("view_item", { n });
      const time = new Date().toISOString();
      expected.push({ time, data: { properties: { n } } });
    }
    await vi.runAllTimersAsync();
    expect(requests).toEqual([]);
    expect(document.cookie).toBe("");
    window.location.href = "https://localhost/cart";
    document.cookie = "_dialog_visitor_id=accepted; Secure";
    consent(true);
    const { dialog_session_id } = await identifiers();
    expect(dialog_session_id).toBeDefined();
    await vi.runAllTimersAsync();
    expect(requests.flat()).toMatchObject(expected.slice(0, 50));
    const context = {
      page_location: original,
      page_view_id,
      dialog_visitor_id: "accepted",
      dialog_session_id,
    };
    for (const event of requests.flat()) {
      expect(event.data.context).toMatchObject(context);
    }
  },
);

it("emits one initial page view across two bundles and retries the same event on page hide", async () => {
  const script = await import("../index.js");
  vi.resetModules();
  const sdk = await import("../index.js");
  statuses.push(503);
  script.init({ apiKey: "test", source: "gtm" });
  sdk.init({ apiKey: "test" });
  sdk.consent(true);
  await vi.advanceTimersByTimeAsync(1000);
  expect(requests.flat()).toHaveLength(1);
  const [view] = requests.flat();
  expect(view.type).toBe("com.dialog.storefront.page_view");
  expect(view.source).toBe("gtm");
  expect(view.id).toEqual(expect.any(String));
  window.dispatchEvent(new Event("pagehide"));
  expect(requests).toHaveLength(2);
  expect(requests[1]).toEqual(requests[0]);
  await vi.runAllTimersAsync();
  expect(requests).toHaveLength(2);
});

it.each([
  { elapsed: 0, sent: 0, status: 202 },
  { elapsed: 1000, sent: 1, status: 503 },
])(
  "known gap: a new request starts after withdrawal at $elapsed ms",
  async ({ elapsed, sent, status }) => {
    const { init, consent, track, identifiers } = await import("../index.js");
    init(config);
    consent(true);
    statuses.push(status);
    track("view_item");
    const original = await identifiers();
    await vi.advanceTimersByTimeAsync(elapsed);
    expect(requests).toHaveLength(sent);
    consent(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(document.cookie).toBe("");
    expect(requests).toHaveLength(sent);
    await vi.runAllTimersAsync();
    expect(requests).toHaveLength(sent + 1);
    expect(requests[sent]).toMatchObject([{ data: { context: original } }]);
    expect(requests[sent]).toEqual(requests[0]);
  },
);
