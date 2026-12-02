import type { StorefrontEvent } from "./envelope.js";

const IDLE_FLUSH_MS = 1000;
const MAX_BATCH_EVENTS = 20;
// Browsers share 64 KiB between a page's pending keepalive requests: each body, and all of them, stay under it.
const MAX_KEEPALIVE_BYTES = 60_000;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;
const RETRY_JITTER_MS = 1000;

interface Batch {
  url: string;
  events: string[];
  bytes: number;
  retries: number;
  settles: (() => void)[];
}

const queue: Batch[] = [];
const retries = new Map<Batch, ReturnType<typeof setTimeout>>();
let pendingKeepaliveBytes = 0;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
let queuedEvents = 0;

// Page hidden: keepalive whatever the budget, since the page may not live to send it otherwise.
// A batch over the limit (one event larger than it) never: the browser would refuse it outright.
const keepaliveBytes = (batch: Batch, pageHidden: boolean): number => {
  const withinBudget =
    pageHidden || pendingKeepaliveBytes + batch.bytes <= MAX_KEEPALIVE_BYTES;

  return withinBudget && batch.bytes <= MAX_KEEPALIVE_BYTES ? batch.bytes : 0;
};

const post = async (batch: Batch, pageHidden: boolean): Promise<number> => {
  const reserved = keepaliveBytes(batch, pageHidden);
  pendingKeepaliveBytes += reserved;
  const body = `[${batch.events.join(",")}]`;
  const headers = { "Content-Type": "application/json" };

  return fetch(batch.url, {
    method: "POST",
    headers,
    body,
    keepalive: reserved > 0,
  })
    .then((response) => response.status)
    .catch(() => 0)
    .finally(() => {
      pendingKeepaliveBytes -= reserved;
    });
};

// Status 0 is no answer.
const deliver = async (batch: Batch, pageHidden: boolean): Promise<void> => {
  const status = await post(batch, pageHidden);
  const retryable = status === 0 || status === 429 || status >= 500;
  if (retryable && batch.retries < MAX_RETRIES) {
    const delay =
      RETRY_DELAY_MS * 2 ** batch.retries++ + Math.random() * RETRY_JITTER_MS;
    retries.set(
      batch,
      setTimeout(() => retry(batch, false), delay),
    );

    return;
  }
  batch.settles.forEach((settle) => settle());
};

const retry = (batch: Batch, pageHidden: boolean): void => {
  clearTimeout(retries.get(batch));
  retries.delete(batch);
  void deliver(batch, pageHidden);
};

const flush = (pageHidden = false): void => {
  clearTimeout(idleTimer);
  queuedEvents = 0;
  queue.splice(0).forEach((batch) => void deliver(batch, pageHidden));
};

const leave = (): void => {
  flush(true);
  [...retries.keys()].forEach((batch) => retry(batch, true));
};

// The Shopify pixel's worker has no page: its events go at once.
const hasPage = (): boolean => typeof document !== "undefined";
let watchingPage = false;

const watchPage = (): void => {
  watchingPage = true;
  addEventListener("pagehide", leave);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      leave();
    }
  });
};

// Resolves once the event's batch is delivered or given up. Best effort: never rejects, even on
// an event JSON cannot serialise (a cycle, a BigInt).
export const sendStorefrontEvent = async (
  url: string,
  event: StorefrontEvent,
): Promise<void> => {
  let serialised: string;
  try {
    serialised = JSON.stringify(event);
  } catch {
    return;
  }
  if (hasPage() && !watchingPage) {
    watchPage();
  }
  const bytes = new TextEncoder().encode(serialised).length + 1;
  await new Promise<void>((settle) => {
    const last = queue.at(-1);
    if (last?.url === url && last.bytes + bytes < MAX_KEEPALIVE_BYTES) {
      last.events.push(serialised);
      last.bytes += bytes;
      last.settles.push(settle);
    } else {
      queue.push({
        url,
        events: [serialised],
        bytes: bytes + 1,
        retries: 0,
        settles: [settle],
      });
    }
    queuedEvents += 1;
    clearTimeout(idleTimer);
    if (!hasPage() || queuedEvents >= MAX_BATCH_EVENTS) {
      flush();
    } else {
      idleTimer = setTimeout(flush, IDLE_FLUSH_MS);
    }
  });
};
