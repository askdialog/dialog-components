// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  closePage,
  openPage,
  readCookie,
  refuseCookies,
  SESSION_COOKIE,
  settle,
  type TrackerPage,
  VISITOR_COOKIE,
  WINDOW_ID_KEY,
} from "./trackerPage.js";

let page: TrackerPage;

beforeEach(async () => {
  page = await openPage();
});

afterEach(closePage);

it("keeps only the page view id until initialized and consented, and after denial", async () => {
  const { consent, identifiers, init } = page.tracker;
  const writeCookie = vi.spyOn(Document.prototype, "cookie", "set");
  const writeStorage = vi.spyOn(Storage.prototype, "setItem");

  const beforeInit = await identifiers();
  expect(beforeInit).toStrictEqual({ page_view_id: expect.any(String) });
  consent(true);
  await expect(identifiers()).resolves.toStrictEqual(beforeInit);
  consent(false);
  init({ apiKey: "key", pageViews: false });
  await expect(identifiers()).resolves.toStrictEqual(beforeInit);

  expect(writeCookie).not.toHaveBeenCalled();
  expect(writeStorage).not.toHaveBeenCalled();
});

it("shares its page view id with events and changes it when the URL changes", async () => {
  const { consent, identifiers, init, track } = page.tracker;
  init({ apiKey: "key", pageViews: false });
  const first = await identifiers();
  expect(first).toStrictEqual({ page_view_id: expect.any(String) });
  track("view_item");

  history.pushState(null, "", "/products/shirt");
  const second = await identifiers();
  expect(second.page_view_id).not.toBe(first.page_view_id);
  track("view_item");
  consent(true);
  await settle();

  expect(
    page.sentEvents().map((event) => event.data.context.page_view_id),
  ).toEqual([first.page_view_id, second.page_view_id]);
});

it("creates the identifiers used by events and extends the session on a later call", async () => {
  const { consent, identifiers, init, track } = page.tracker;
  init({ apiKey: "key", pageViews: false });
  consent(true);
  const ids = await identifiers();
  expect(ids).toStrictEqual({
    page_view_id: expect.any(String),
    dialog_visitor_id: expect.any(String),
    dialog_session_id: expect.any(String),
    window_id: expect.any(String),
  });
  expect(readCookie(VISITOR_COOKIE)).toBe(ids.dialog_visitor_id);
  expect(sessionStorage.getItem(WINDOW_ID_KEY)).toBe(ids.window_id);
  const firstSession = readCookie(SESSION_COOKIE);
  expect(firstSession).toBeDefined();
  vi.setSystemTime(Date.now() + 60_000);

  await expect(identifiers()).resolves.toStrictEqual(ids);
  expect(readCookie(SESSION_COOKIE)).not.toBe(firstSession);
  track("view_item");
  await settle();
  expect(page.sentEvents()[0]?.data.context).toMatchObject(ids);
});

it("leaves out the persistent identifiers when the visitor cookie is refused", async () => {
  const { consent, identifiers, init } = page.tracker;
  refuseCookies((cookie) => cookie.startsWith(`${VISITOR_COOKIE}=`));
  init({ apiKey: "key", pageViews: false });
  consent(true);

  await expect(identifiers()).resolves.toStrictEqual({
    page_view_id: expect.any(String),
  });
  expect(readCookie(SESSION_COOKIE)).toBeUndefined();
  expect(sessionStorage.length).toBe(0);
});

it("returns consented identifiers while config is pending and after it marks the hostname as ignored", async () => {
  const { consent, identifiers, init } = page.tracker;
  let answerConfig = () => {};
  const config = new Promise((resolve) => {
    answerConfig = () =>
      resolve({ gtmInstall: { ignoredHostnames: ["localhost"] } });
  });
  page.fetch.mockResolvedValueOnce({ ok: true, json: () => config });
  init({ apiKey: "key", pageViews: false });
  consent(true);

  const ids = identifiers();
  const resolved = vi.fn();
  void ids.then(resolved);
  await settle();

  expect(resolved).toHaveBeenCalledExactlyOnceWith({
    page_view_id: expect.any(String),
    dialog_visitor_id: expect.any(String),
    dialog_session_id: expect.any(String),
    window_id: expect.any(String),
  });

  answerConfig();
  await settle();
  await expect(identifiers()).resolves.toStrictEqual(await ids);

  consent(false);
  await settle();
  await expect(identifiers()).resolves.toStrictEqual({
    page_view_id: (await ids).page_view_id,
  });
  expect(document.cookie).toBe("");
  expect(sessionStorage.length).toBe(0);
});

it("leaves out the window id when session storage throws", async () => {
  const { consent, identifiers, init } = page.tracker;
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("blocked", "SecurityError");
  });
  init({ apiKey: "key", pageViews: false });
  consent(true);

  await expect(identifiers()).resolves.toStrictEqual({
    page_view_id: expect.any(String),
    dialog_visitor_id: expect.any(String),
    dialog_session_id: expect.any(String),
  });
});

it("resolves when reading cookies throws", async () => {
  const { consent, identifiers, init } = page.tracker;
  vi.spyOn(Document.prototype, "cookie", "get").mockImplementation(() => {
    throw new DOMException("blocked", "SecurityError");
  });
  init({ apiKey: "key", pageViews: false });
  consent(true);

  await expect(identifiers()).resolves.toStrictEqual({
    page_view_id: expect.any(String),
  });
});

it("discards an in-flight read when consent is withdrawn and granted again", async () => {
  const { consent, identifiers, init } = page.tracker;
  page.fetch.mockImplementationOnce(() => new Promise(() => {}));
  refuseCookies((cookie) => {
    if (
      cookie.startsWith(`${VISITOR_COOKIE}=`) &&
      !cookie.includes("max-age=0")
    ) {
      consent(false);
      consent(true);
    }

    return false;
  });
  init({ apiKey: "key", pageViews: false });
  consent(true);

  await expect(identifiers()).resolves.toStrictEqual({
    page_view_id: expect.any(String),
  });
  await settle();
  expect(document.cookie).toBe("");
  expect(sessionStorage.length).toBe(0);
});
