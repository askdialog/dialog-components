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
