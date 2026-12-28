export const currentLayer = (): unknown[] | undefined => {
  try {
    const page: Window & { dialogDataLayer?: unknown[] } = window;

    return page.dialogDataLayer;
  } catch {
    // An inaccessible merchant property must not interrupt a withdrawal.
    return undefined;
  }
};

export const isCommand = (entry: unknown): entry is ArrayLike<unknown> => {
  if (typeof entry !== "object" || entry === null || "event" in entry) {
    return false;
  }

  return (
    Array.isArray(entry) ||
    Object.prototype.toString.call(entry) === "[object Arguments]"
  );
};

export const isConsentCommand = (entry: unknown): boolean => {
  try {
    return (
      isCommand(entry) &&
      entry[0] === "consent" &&
      typeof entry[1] === "boolean"
    );
  } catch {
    return false;
  }
};
