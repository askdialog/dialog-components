import { type Mock, vi } from "vitest";

type Tracker = typeof import("../../index.js");

interface SentEvent {
  type: string;
  source: string;
  data: {
    properties: Record<string, unknown>;
    context: Record<string, unknown>;
  };
}

export const VISITOR_COOKIE = "_dialog_visitor_id";
export const SESSION_COOKIE = "_dialog_session_id";
export const WINDOW_ID_KEY = "_dialog_window_id";
const IDLE_FLUSH_MS = 1000;
const cookieDescriptor = Object.getOwnPropertyDescriptor(
  Document.prototype,
  "cookie",
);

export const readCookie = (name: string): string | undefined =>
  document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1);

// A browser that refuses the cookie writes `refuses` matches.
export const refuseCookies = (refuses: (cookie: string) => boolean): void => {
  Object.defineProperty(document, "cookie", {
    configurable: true,
    get: () => cookieDescriptor?.get?.call(document),
    set: (cookie: string) => {
      if (!refuses(cookie)) {
        cookieDescriptor?.set?.call(document, cookie);
      }
    },
  });
};

// Past the sender's idle delay, with every pending promise settled.
export const settle = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(IDLE_FLUSH_MS);
};

export interface TrackerPage {
  tracker: Tracker;
  fetch: Mock;
  collectorRequests: () => [string, { body: string }][];
  sentEvents: () => SentEvent[];
}

// A fresh tracker, as on a newly loaded page.
export const openPage = async (): Promise<TrackerPage> => {
  vi.useFakeTimers();
  const fetch = vi
    .fn()
    .mockImplementation((url: string) =>
      Promise.resolve(
        url.includes("/widget/dialog-config")
          ? { ok: true, json: () => Promise.resolve({}) }
          : { status: 202 },
      ),
    );
  const collectorRequests = () =>
    (fetch.mock.calls as [string, { body: string }][]).filter(([url]) =>
      url.endsWith("/storefront-events/collect"),
    );
  vi.stubGlobal("fetch", fetch);
  vi.resetModules();

  return {
    tracker: await import("../../index.js"),
    fetch,
    collectorRequests,
    sentEvents: () =>
      collectorRequests().flatMap(
        ([, request]) => JSON.parse(request.body) as SentEvent[],
      ),
  };
};

export const closePage = (): void => {
  Reflect.deleteProperty(document, "cookie");
  for (const name of [VISITOR_COOKIE, SESSION_COOKIE]) {
    document.cookie = `${name}=; path=/; max-age=0`;
  }
  sessionStorage.clear();
  Reflect.deleteProperty(window, "__dialogPageView");
  Reflect.deleteProperty(window, "__dialogWindowId");
  document.documentElement.lang = "";
  history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
};
