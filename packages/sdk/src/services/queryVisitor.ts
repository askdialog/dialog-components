import type { SearchOptions } from "../types/search";

// A controller and a custom transport can load separate copies of the SDK.
const accepts = Symbol.for("@askdialog/dialog-sdk/search/acceptsVisitor");
type VisitorCheck = (current: string | undefined) => boolean;
type RequestContext = NonNullable<SearchOptions["requestContext"]> & {
  readonly [accepts]?: VisitorCheck;
};

export const visitorCheck = ({
  visitorId,
  [accepts]: check,
}: RequestContext): VisitorCheck =>
  check ?? ((current) => current === visitorId);

// Match the UUID accepted by the storefront request context.
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Decide on the first actual send using the tracker read already made for its headers. */
export const createQueryVisitor = (
  query: string,
): {
  query: string;
  context: RequestContext;
} => {
  let id: string | null | undefined;
  const check: VisitorCheck = (current) => {
    if (id === undefined) {
      id = current !== undefined && UUID.test(current) ? current : null;
    } else if (current !== id) {
      id = null;
    }

    return id !== null;
  };

  // A transport without the per-send check must never receive a cached visitor ID.
  return { query, context: { visitorId: null, [accepts]: check } };
};
