import { waitForVisitorId } from "@askdialog/tracker";

const STARTUP_MS = 32;

export interface PreparedSearchVisitor {
  readonly query: string;
  readonly ready: Promise<{ visitorId: string | null; deadline: number }>;
  cancel(): void;
}

/** Start alongside the merchant config on a direct link. Pass once as initialVisitor. */
export const prepareSearchVisitor = (query: string): PreparedSearchVisitor => {
  const controller = new AbortController();
  const deadline = performance.now() + STARTUP_MS;
  const ready = waitForVisitorId({
    timeoutMs: STARTUP_MS,
    signal: controller.signal,
  }).then(
    (visitorId) => ({ visitorId: visitorId ?? null, deadline }),
    () => ({ visitorId: null, deadline }),
  );

  return { query: query.trim(), ready, cancel: () => controller.abort() };
};
