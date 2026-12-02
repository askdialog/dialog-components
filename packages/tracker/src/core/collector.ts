export const DEFAULT_API_URL = "https://api.askdialog.ai";

const COLLECT_PATH = "storefront-events/collect";

export const collectorUrl = (apiUrl: string): string =>
  `${apiUrl.endsWith("/") ? apiUrl.slice(0, -1) : apiUrl}/${COLLECT_PATH}`;
