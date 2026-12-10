export const watchPageViews = (
  record: (properties: Record<string, unknown>) => void,
): void => {
  const { history, location } = window;
  let lastUrl = location.href;
  record({});

  const onChange = (): void => {
    const url = location.href;
    if (url === lastUrl) {
      return;
    }
    const previousUrl = lastUrl;
    lastUrl = url;
    try {
      record({ page_referrer: previousUrl });
    } catch {
      // Tracking must never throw from a successful history call.
    }
  };

  for (const method of ["pushState", "replaceState"] as const) {
    const original = history[method];
    history[method] = function (this: History, ...args) {
      original.apply(this, args);
      onChange();
    };
  }
  window.addEventListener("popstate", onChange);
};
