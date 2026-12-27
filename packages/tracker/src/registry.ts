const registryKey = Symbol.for("@askdialog/page/v1");

export interface PageOptions {
  apiKey: string;
}

type DialogPage = Window & { [registryKey]?: PageOptions };

/** Claim the page before starting a client. No window means no shared state. */
export const reservePage = (
  options: PageOptions,
): Readonly<PageOptions> | undefined => {
  if (typeof window === "undefined") {
    return undefined;
  }
  const page: DialogPage = window;

  return (page[registryKey] ??= { apiKey: options.apiKey });
};
