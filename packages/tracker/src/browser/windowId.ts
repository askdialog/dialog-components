import { uuidv7 } from "uuidv7";

import { WINDOW_ID_STORAGE_KEY } from "../core/envelope.js";

const PRIMARY_WINDOW_STORAGE_KEY = "_dialog_primary_window";

// Shared on window with every Dialog script of the page.
const sharedWindow = (): Window & { __dialogWindowId?: string } => window;

const markPrimaryWindow = (): void => {
  sessionStorage.setItem(PRIMARY_WINDOW_STORAGE_KEY, "1");
};

let watchingPage = false;

// Once per page; a page restored from the back-forward cache after a withdrawal stores nothing.
const watchPage = (): void => {
  if (watchingPage) {
    return;
  }
  watchingPage = true;
  addEventListener("pagehide", () => {
    sessionStorage.removeItem(PRIMARY_WINDOW_STORAGE_KEY);
  });
  addEventListener("pageshow", (event) => {
    if (event.persisted && sharedWindow().__dialogWindowId !== undefined) {
      markPrimaryWindow();
    }
  });
};

// The flag leaves with the page, so a reload or the next page keeps the id. Found when a page
// first resolves the id, it was copied by a duplicated tab, which takes a new one.
const resolveWindowId = (): string => {
  const stored = sessionStorage.getItem(WINDOW_ID_STORAGE_KEY);
  const duplicated =
    sessionStorage.getItem(PRIMARY_WINDOW_STORAGE_KEY) !== null;
  const id = stored !== null && !duplicated ? stored : uuidv7();
  sessionStorage.setItem(WINDOW_ID_STORAGE_KEY, id);
  markPrimaryWindow();
  watchPage();

  return id;
};

// Stored, so read only after consent.
export const currentWindowId = (): string | undefined => {
  try {
    sharedWindow().__dialogWindowId ??= resolveWindowId();

    return sharedWindow().__dialogWindowId;
  } catch {
    // No sessionStorage (blocked storage, opaque origin): no window id.
    return undefined;
  }
};

export const forgetWindowId = (): void => {
  sharedWindow().__dialogWindowId = undefined;
  try {
    sessionStorage.removeItem(WINDOW_ID_STORAGE_KEY);
    sessionStorage.removeItem(PRIMARY_WINDOW_STORAGE_KEY);
  } catch {
    // No sessionStorage: nothing was stored.
  }
};
