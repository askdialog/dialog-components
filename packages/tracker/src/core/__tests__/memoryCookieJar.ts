import type { CookieJar } from "../cookie.js";

// A browser that keeps the cookies `accepts` lets through, as it refuses a public suffix.
export const memoryCookieJar = (
  accepts: (cookie: string) => boolean = () => true,
): CookieJar & { writes: string[] } => {
  const cookies = new Map<string, string>();
  const writes: string[] = [];

  return {
    writes,
    get: (name) => cookies.get(name),
    set: (cookie) => {
      writes.push(cookie);
      if (accepts(cookie)) {
        const [pair = ""] = cookie.split("; ");
        const separator = pair.indexOf("=");
        cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
      }
    },
  };
};

// A jar that stores a cookie 10 ms after it is set, as the Shopify pixel's `browser.cookie` may.
export const slowWritingCookieJar = (): CookieJar => {
  const jar = memoryCookieJar();

  return {
    get: async (name) => jar.get(name),
    set: async (cookie) =>
      new Promise<void>((resolve) => {
        setTimeout(() => {
          jar.set(cookie);
          resolve();
        }, 10);
      }),
  };
};
