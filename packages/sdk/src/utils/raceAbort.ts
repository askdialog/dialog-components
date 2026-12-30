export const raceAbort = <T>(
  start: () => Promise<T>,
  signal?: AbortSignal | null,
): Promise<T> => {
  if (signal == null) return start();
  if (signal.aborted) return Promise.reject(signal.reason);

  const listener = new AbortController();
  const aborted = new Promise<never>((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), {
      once: true,
      signal: listener.signal,
    });
  });

  return Promise.race([start(), aborted]).finally(() => listener.abort());
};
