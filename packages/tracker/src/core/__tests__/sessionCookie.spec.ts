// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { documentCookieJar } from "../../browser/documentCookieJar.js";
import { type CookieJar, deleteCookie } from "../cookie.js";
import {
  DIALOG_SESSION_ID_COOKIE,
  getOrCreateDialogSessionId,
} from "../sessionCookie.js";
import { slowWritingCookieJar } from "./memoryCookieJar.js";

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const UUID_V7 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const sendEvent = (
  jar: CookieJar = documentCookieJar,
): Promise<string | undefined> => getOrCreateDialogSessionId(jar, location);

const storedSession = (): unknown =>
  JSON.parse(
    decodeURIComponent(documentCookieJar.get(DIALOG_SESSION_ID_COOKIE) ?? ""),
  );

describe("getOrCreateDialogSessionId", () => {
  const start = Date.now() - HOUR_MS;

  beforeEach(() => {
    vi.useFakeTimers({ now: start });
  });

  afterEach(async () => {
    vi.useRealTimers();
    await deleteCookie(documentCookieJar, DIALOG_SESSION_ID_COOKIE, location);
  });

  it("stores the last activity, a uuid v7 id and the start", async () => {
    const id = await sendEvent();
    vi.advanceTimersByTime(MINUTE_MS);
    await sendEvent();

    expect(id).toMatch(UUID_V7);
    expect(storedSession()).toEqual([start + MINUTE_MS, id, start]);
  });

  it("keeps the session while events are at most 30 minutes apart", async () => {
    const id = await sendEvent();
    vi.advanceTimersByTime(30 * MINUTE_MS);
    await sendEvent();
    vi.advanceTimersByTime(30 * MINUTE_MS);

    expect(await sendEvent()).toBe(id);
  });

  it("starts a new session after more than 30 minutes without an event", async () => {
    const id = await sendEvent();
    vi.advanceTimersByTime(30 * MINUTE_MS + 1);
    const nextId = await sendEvent();

    expect(nextId).toMatch(UUID_V7);
    expect(nextId).not.toBe(id);
  });

  it("replaces a session started more than 24 hours ago, even an active one", async () => {
    const id = await sendEvent();
    for (let minutes = 0; minutes < 24 * 60; minutes += 20) {
      vi.advanceTimersByTime(20 * MINUTE_MS);
      expect(await sendEvent()).toBe(id);
    }
    vi.advanceTimersByTime(1);

    expect(await sendEvent()).not.toBe(id);
    expect(storedSession()).toEqual([
      start + 24 * HOUR_MS + 1,
      expect.any(String),
      start + 24 * HOUR_MS + 1,
    ]);
  });

  it("adopts the session another tab started between two reads of the cookie", async () => {
    await sendEvent();
    vi.advanceTimersByTime(HOUR_MS);
    let otherTabId: string | undefined;
    const jar: CookieJar = {
      ...documentCookieJar,
      get: async (name) => {
        const seen = documentCookieJar.get(name);
        otherTabId ??= await sendEvent();

        return seen;
      },
    };
    // Two domains to try, so two reads: the browser refuses the first, as it does a public suffix.
    const id = await getOrCreateDialogSessionId(jar, {
      hostname: "boutique.test",
      protocol: location.protocol,
    });

    expect(id).toBe(otherTabId);
  });

  it("gives overlapping calls the session it stores", async () => {
    const jar = slowWritingCookieJar();

    const first = sendEvent(jar);
    await vi.advanceTimersByTimeAsync(2);
    const second = sendEvent(jar);
    await vi.runAllTimersAsync();

    expect(await first).toBe(await second);
  });

  it("replaces a value that is not a session", async () => {
    const postHogSessionId = crypto.randomUUID();
    documentCookieJar.set(`${DIALOG_SESSION_ID_COOKIE}=${postHogSessionId}`);

    expect(await sendEvent()).not.toBe(postHogSessionId);
    expect(storedSession()).toEqual([
      start,
      expect.stringMatching(UUID_V7),
      start,
    ]);
  });
});
