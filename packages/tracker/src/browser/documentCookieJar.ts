import type { CookieJar } from "../core/cookie.js";

export const documentCookieJar = {
  get: (name: string): string | undefined =>
    document.cookie
      .split("; ")
      .find((cookie) => cookie.startsWith(`${name}=`))
      ?.slice(name.length + 1),
  set: (cookie: string): void => {
    document.cookie = cookie;
  },
} satisfies CookieJar;
