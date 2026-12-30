export const loadController = (): Promise<
  typeof import("./createSearchController")
> => import("./createSearchController");
