import { createSearchController } from "./createSearchController";

// The single-file CDN already includes Search. A dynamic import adds ~2 KB gzip of module wrappers.
export const loadController = (): Promise<
  typeof import("./createSearchController")
> => Promise.resolve({ createSearchController });
