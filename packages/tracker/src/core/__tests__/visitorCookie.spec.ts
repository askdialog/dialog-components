import { describe, expect, it, vi } from "vitest";
import {
  DIALOG_VISITOR_ID_COOKIE,
  getOrCreateDialogVisitorId,
} from "../visitorCookie.js";
import { memoryCookieJar, slowWritingCookieJar } from "./memoryCookieJar.js";

const THIRTEEN_MONTHS_IN_SECONDS = 395 * 24 * 60 * 60;
const location = { hostname: "boutique.myshopify.com", protocol: "https:" };

describe("getOrCreateDialogVisitorId", () => {
  it("stores a new id for 13 months on the widest domain the browser accepts", async () => {
    const jar = memoryCookieJar(
      (cookie) => !cookie.includes("domain=.myshopify.com;"),
    );

    const id = await getOrCreateDialogVisitorId(jar, location);

    expect(await jar.get(DIALOG_VISITOR_ID_COOKIE)).toBe(id);
    expect(jar.writes).toEqual([
      `${DIALOG_VISITOR_ID_COOKIE}=${id}; path=/; max-age=${THIRTEEN_MONTHS_IN_SECONDS}; SameSite=Lax; domain=.myshopify.com; Secure`,
      `${DIALOG_VISITOR_ID_COOKIE}=${id}; path=/; max-age=${THIRTEEN_MONTHS_IN_SECONDS}; SameSite=Lax; domain=.boutique.myshopify.com; Secure`,
    ]);
  });

  it("keeps the id already stored", async () => {
    const jar = memoryCookieJar();
    jar.set(`${DIALOG_VISITOR_ID_COOKIE}=visitor-1`);

    expect(await getOrCreateDialogVisitorId(jar, location)).toBe("visitor-1");
    expect(jar.writes).toHaveLength(1);
  });

  it("is undefined when the browser refuses the cookie", async () => {
    const jar = memoryCookieJar(() => false);

    expect(await getOrCreateDialogVisitorId(jar, location)).toBeUndefined();
  });

  it("gives overlapping calls the id it stores", async () => {
    vi.useFakeTimers();
    const jar = slowWritingCookieJar();

    const first = getOrCreateDialogVisitorId(jar, location);
    await vi.advanceTimersByTimeAsync(2);
    const second = getOrCreateDialogVisitorId(jar, location);
    await vi.runAllTimersAsync();
    vi.useRealTimers();

    const storedId = await jar.get(DIALOG_VISITOR_ID_COOKIE);
    expect([await first, await second]).toEqual([storedId, storedId]);
  });
});
