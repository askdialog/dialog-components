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
  apiKey?: string;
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
let withdrawals = 0;

// Past the budget, the browser refuses a keepalive request outright, even on a hidden page:
// a batch over it goes as a plain request, which a page that is only hidden still completes.
const keepaliveBytes = (batch: Batch): number =>
  pendingKeepaliveBytes + batch.bytes <= MAX_KEEPALIVE_BYTES ? batch.bytes : 0;

const post = async (batch: Batch): Promise<number> => {
  const reserved = keepaliveBytes(batch);
  pendingKeepaliveBytes += reserved;
  const body = `[${batch.events.join(",")}]`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (batch.apiKey !== undefined) {
    headers["x-dialog-api-key"] = batch.apiKey;
  }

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

const settleBatch = (batch: Batch): void => {
  batch.settles.forEach((settle) => settle());
};

// Status 0 is no answer.
const deliver = async (batch: Batch): Promise<void> => {
  const withdrawalsAtSend = withdrawals;
  const status = await post(batch);
  const retryable = status === 0 || status === 429 || status >= 500;
  if (
    retryable &&
    batch.retries < MAX_RETRIES &&
    withdrawalsAtSend === withdrawals
  ) {
    const delay =
      RETRY_DELAY_MS * 2 ** batch.retries++ + Math.random() * RETRY_JITTER_MS;
    retries.set(
      batch,
      setTimeout(() => retry(batch), delay),
    );

    return;
  }
  settleBatch(batch);
};

const retry = (batch: Batch): void => {
  clearTimeout(retries.get(batch));
  retries.delete(batch);
  void deliver(batch);
};

const drainQueue = (): Batch[] => {
  clearTimeout(idleTimer);
  queuedEvents = 0;

  return queue.splice(0);
};

export const cancelDeliveries = (): void => {
  withdrawals += 1;
  drainQueue().forEach(settleBatch);
  for (const [batch, timer] of retries) {
    clearTimeout(timer);
    settleBatch(batch);
  }
  retries.clear();
};

const flush = (): void => {
  drainQueue().forEach((batch) => void deliver(batch));
};

const leave = (): void => {
  flush();
  [...retries.keys()].forEach(retry);
};

// The Shopify pixel's worker has no page: its events go at once.
const hasPage = (): boolean => typeof document !== "undefined";
// A hidden page may be frozen before an idle timer fires.
const sendsAtOnce = (): boolean =>
  !hasPage() || document.visibilityState === "hidden";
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
  apiKey?: string,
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
    if (
      last?.url === url &&
      last.apiKey === apiKey &&
      last.bytes + bytes < MAX_KEEPALIVE_BYTES
    ) {
      last.events.push(serialised);
      last.bytes += bytes;
      last.settles.push(settle);
    } else {
      queue.push({
        url,
        apiKey,
        events: [serialised],
        bytes: bytes + 1,
        retries: 0,
        settles: [settle],
      });
    }
    queuedEvents += 1;
    clearTimeout(idleTimer);
    if (sendsAtOnce() || queuedEvents >= MAX_BATCH_EVENTS) {
      flush();
    } else {
      idleTimer = setTimeout(flush, IDLE_FLUSH_MS);
    }
  });
};
