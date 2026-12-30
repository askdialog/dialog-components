import { Dialog } from "../Dialog";

// The single-file CDN already contains the constructor.
export const loadDialog = (): Promise<typeof import("../Dialog")> =>
  Promise.resolve({ Dialog });
