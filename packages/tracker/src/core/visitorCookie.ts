import { uuidv7 } from "uuidv7";

import {
  buildCookie,
  cookieDomains,
  type CookieJar,
  type PageLocation,
  sharedPerJar,
} from "./cookie.js";

export const DIALOG_VISITOR_ID_COOKIE = "_dialog_visitor_id";

const THIRTEEN_MONTHS_IN_SECONDS = 395 * 24 * 60 * 60;

const readVisitorId = async (jar: CookieJar): Promise<string | undefined> => {
  const id = await jar.get(DIALOG_VISITOR_ID_COOKIE);

  return id === "" ? undefined : id;
};

// Undefined when the browser refuses the cookie: an id that is not stored is no visitor.
const readOrCreateDialogVisitorId = async (
  jar: CookieJar,
  location: PageLocation,
): Promise<string | undefined> => {
  const existingId = await readVisitorId(jar);
  if (existingId !== undefined) {
    return existingId;
  }
  // Generated only when a write is needed: the pixel calls this on every event.
  const visitorId = uuidv7();
  for (const domain of cookieDomains(location.hostname)) {
    // Read before every write: it finds our previous write, or another Dialog script's, which wins.
    const storedId = await readVisitorId(jar);
    if (storedId !== undefined) {
      return storedId;
    }
    await jar.set(
      buildCookie(
        `${DIALOG_VISITOR_ID_COOKIE}=${visitorId}`,
        THIRTEEN_MONTHS_IN_SECONDS,
        domain,
        location,
      ),
    );
  }

  return readVisitorId(jar);
};

export const getOrCreateDialogVisitorId = sharedPerJar(
  readOrCreateDialogVisitorId,
);
