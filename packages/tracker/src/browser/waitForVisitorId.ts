import { getTrackerInstance } from "./instance.js";

export interface VisitorIdOptions {
  timeoutMs: number;
  signal?: AbortSignal;
}

export const waitForVisitorId = ({
  timeoutMs,
  signal,
}: VisitorIdOptions): Promise<string | undefined> => {
  if (
    !Number.isFinite(timeoutMs) ||
    timeoutMs <= 0 ||
    signal?.aborted === true
  ) {
    return Promise.resolve(undefined);
  }
  const deadline = performance.now() + timeoutMs;
  const { api, readiness } = getTrackerInstance();

  if (typeof api?.identifiers !== "function") {
    return Promise.resolve(undefined);
  }

  return new Promise((resolve) => {
    let reading = false;
    let settled = false;
    const finish = (id?: string): void => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
      unsubscribe?.();
      resolve(performance.now() < deadline ? id : undefined);
    };
    const cancel = (): void => finish();
    const read = async (): Promise<void> => {
      reading = true;
      try {
        finish((await api.identifiers?.())?.dialog_visitor_id);
      } catch {
        cancel();
      }
    };
    const check = (): void => {
      // Older page trackers expose only the immediate consent-checked read.
      const state = readiness?.current() ?? "ready";
      if (state === "unavailable" || performance.now() >= deadline) {
        cancel();
      } else if (state === "ready" && !reading) {
        void read();
      }
    };

    const timer = setTimeout(cancel, timeoutMs);
    const unsubscribe = readiness?.subscribe(check);
    signal?.addEventListener("abort", cancel, { once: true });
    check();
  });
};
