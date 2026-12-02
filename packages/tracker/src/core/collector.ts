export const DEFAULT_API_URL = "https://api.askdialog.ai";

const COLLECT_PATH = "storefront-events/collect";

export const collectorUrl = (apiUrl: string): string =>
  `${apiUrl.replace(/\/+$/, "")}/${COLLECT_PATH}`;
