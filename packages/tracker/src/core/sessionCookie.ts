import { uuidv7 } from "uuidv7";

import {
  buildCookie,
  cookieDomains,
  type CookieJar,
  type PageLocation,
  sharedPerJar,
} from "./cookie.js";

export const DIALOG_SESSION_ID_COOKIE = "_dialog_session_id";

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const MAX_SESSION_MS = 24 * 60 * 60 * 1000;
const ONE_DAY_IN_SECONDS = 24 * 60 * 60;

// The shape of PostHog's `$sesid`.
type Session = [lastActivity: number, id: string, start: number];

const parseSession = (value: string | undefined): Session | undefined => {
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(value ?? ""));
    const fields: unknown[] = Array.isArray(parsed) ? parsed : [];
    const [lastActivity, id, start] = fields;

    return typeof lastActivity === "number" &&
      typeof id === "string" &&
      typeof start === "number"
      ? [lastActivity, id, start]
      : undefined;
  } catch {
    return undefined;
  }
};

const readLiveSession = async (
  jar: CookieJar,
  now: number,
): Promise<Session | undefined> => {
  const session = parseSession(await jar.get(DIALOG_SESSION_ID_COOKIE));
  if (session === undefined) {
    return undefined;
  }
  const [lastActivity, , start] = session;

  return now - lastActivity <= IDLE_TIMEOUT_MS && now - start <= MAX_SESSION_MS
    ? session
    : undefined;
};

// Called on every event: it starts a session, or records the event as the session's last activity.
// Undefined when the browser refuses the cookie.
const readOrCreateDialogSessionId = async (
  jar: CookieJar,
  location: PageLocation,
): Promise<string | undefined> => {
  const now = Date.now();
  for (const domain of cookieDomains(location.hostname)) {
    // Read before every write: a session another tab kept alive or rotated is adopted, not replaced,
    // and our own write ends the loop once a domain took it.
    const [lastActivity, id = uuidv7(), start = now] =
      (await readLiveSession(jar, now)) ?? [];
    if (lastActivity !== undefined && lastActivity >= now) {
      return id;
    }
    const session = encodeURIComponent(JSON.stringify([now, id, start]));
    await jar.set(
      buildCookie(
        `${DIALOG_SESSION_ID_COOKIE}=${session}`,
        ONE_DAY_IN_SECONDS,
        domain,
        location,
      ),
    );
  }

  return (await readLiveSession(jar, now))?.[1];
};

export const getOrCreateDialogSessionId = sharedPerJar(
  readOrCreateDialogSessionId,
);
