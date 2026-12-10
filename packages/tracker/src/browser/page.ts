import { uuidv7 } from "uuidv7";

import type { StorefrontEventInput, StorefrontPage } from "../core/envelope.js";

interface PageView {
  id: string;
  location: string;
}

export interface EventContext {
  page: StorefrontPage;
  page_view_id: string;
  time: string;
}

// Shared on window with every Dialog script of the page.
const sharedWindow = (): Window & { __dialogPageView?: PageView } => window;
let localPageView: PageView | undefined;

const emptyToUndefined = (value: string | undefined): string | undefined =>
  value === "" ? undefined : value;

const positiveOrUndefined = (size: number): number | undefined =>
  size > 0 ? size : undefined;

const currentPage = (): StorefrontPage => ({
  page_location: window.location.href,
  page_title: document.title,
  page_referrer: emptyToUndefined(document.referrer),
  viewport_width: positiveOrUndefined(window.innerWidth),
  viewport_height: positiveOrUndefined(window.innerHeight),
});

// A new URL is a new display, as for page_view.
export const currentPageViewId = (): string => {
  let location = "";
  try {
    location = window.location.href;
    const pageView = sharedWindow().__dialogPageView;
    if (pageView?.location === location) {
      return pageView.id;
    }
    const id = uuidv7();
    sharedWindow().__dialogPageView = { id, location };

    return id;
  } catch {
    if (localPageView?.location !== location) {
      localPageView = { id: uuidv7(), location };
    }

    return localPageView.id;
  }
};

export const captureEventContext = (): EventContext => ({
  page: currentPage(),
  page_view_id: currentPageViewId(),
  time: new Date().toISOString(),
});

// IANA, e.g. Europe/Paris; Intl may be missing or broken in an old browser.
const getTimezone = (): string | undefined => {
  try {
    return emptyToUndefined(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return undefined;
  }
};

export const currentContext = (
  page_view_id: string,
): StorefrontEventInput["context"] => ({
  shop_domain: window.location.hostname,
  page_view_id,
  browser_language: emptyToUndefined(navigator.language),
  timezone: getTimezone(),
  screen_width: positiveOrUndefined(window.screen.width),
  screen_height: positiveOrUndefined(window.screen.height),
});
