import type { SearchOptions } from "../types/search";

// A controller and a custom transport can load separate copies of the SDK.
const accepts = Symbol.for("@askdialog/dialog-sdk/search/acceptsVisitor");
type VisitorCheck = (current: string | undefined) => boolean;
const readDeadline = Symbol.for("@askdialog/dialog-sdk/search/readDeadline");
type RequestContext = NonNullable<SearchOptions["requestContext"]> & {
  readonly [accepts]?: VisitorCheck;
  readonly [readDeadline]?: number;
};

export const initialRequestContext = (
  context: RequestContext,
  deadline?: number,
): RequestContext =>
  deadline === undefined ? context : { ...context, [readDeadline]: deadline };

export const visitorCheck = ({
  visitorId,
  [accepts]: check,
  [readDeadline]: deadline,
}: RequestContext): { acceptsVisitor: VisitorCheck; deadline?: number } => ({
  acceptsVisitor: check ?? ((current) => current === visitorId),
  deadline,
});

// Match the UUID accepted by the storefront request context.
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const validId = (id: string | null | undefined): string | null =>
  id != null && UUID.test(id) ? id : null;

/** A direct link can restrict the first send. Every send checks the current ID. */
export const createQueryVisitor = (
  query: string,
  initial?: string | null,
): {
  query: string;
  context: RequestContext;
} => {
  let id = initial === undefined ? undefined : validId(initial);
  const check: VisitorCheck = (current) => {
    if (id === undefined) {
      id = validId(current);
    } else if (current !== id) {
      id = null;
    }

    return id !== null;
  };

  // A transport without the per-send check must never receive a cached visitor ID.
  return { query, context: { visitorId: null, [accepts]: check } };
};
