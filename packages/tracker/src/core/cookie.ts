const HTTPS_PROTOCOL = "https:";
const LOCALHOST = "localhost";

// Shape of the Shopify pixel's `browser.cookie`: `set` takes a full cookie string.
export interface CookieJar {
  get: (name: string) => string | undefined | Promise<string | undefined>;
  set: (cookie: string) => unknown;
}

export interface PageLocation {
  hostname: string;
  protocol: string;
}

// Widest first: the browser refuses public suffixes (`.com`, `.myshopify.com`). Last, the host alone.
export const cookieDomains = (hostname: string): (string | undefined)[] => {
  if (hostname === LOCALHOST || /^[0-9.]+$/.test(hostname)) {
    return [undefined];
  }

  const labels = hostname.split(".");

  return [
    ...labels
      .slice(0, -1)
      .map((_, index) => `.${labels.slice(index).join(".")}`)
      .reverse(),
    undefined,
  ];
};

export const buildCookie = (
  nameAndValue: string,
  maxAgeSeconds: number,
  domain: string | undefined,
  location: PageLocation,
): string => {
  const domainAttribute = domain === undefined ? "" : `; domain=${domain}`;
  const secure = location.protocol === HTTPS_PROTOCOL ? "; Secure" : "";

  return `${nameAndValue}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax${domainAttribute}${secure}`;
};

// Expires the cookie on every domain it may have been written to.
// Only when present, so a visitor who never had one never sees Dialog write a cookie.
export const deleteCookie = async (
  jar: CookieJar,
  name: string,
  location: PageLocation,
): Promise<void> => {
  if ((await jar.get(name)) === undefined) {
    return;
  }
  for (const domain of cookieDomains(location.hostname)) {
    await jar.set(buildCookie(`${name}=`, 0, domain, location));
  }
};

type CookieIdGetter = (
  jar: CookieJar,
  location: PageLocation,
) => Promise<string | undefined>;

// Overlapping calls on one jar share one run: run apart, each would read no cookie, and the id
// one of them returns could be overwritten by the other's.
export const sharedPerJar = (getId: CookieIdGetter): CookieIdGetter => {
  const running = new WeakMap<CookieJar, Promise<string | undefined>>();

  return async (jar, location) => {
    const current = running.get(jar);
    if (current !== undefined) {
      return current;
    }
    const started = getId(jar, location).finally(() => running.delete(jar));
    running.set(jar, started);

    return started;
  };
};
