import { onVisitorChange } from "@askdialog/tracker";
import type { SearchOptions } from "../types/search";

// A controller and a custom transport can load separate copies of the SDK.
const accepts = Symbol.for("@askdialog/dialog-sdk/search/acceptsVisitor");
const watch = Symbol.for("@askdialog/dialog-sdk/search/watchVisitor");
type VisitorCheck = (current: string | undefined) => boolean;
type RequestContext = NonNullable<SearchOptions["requestContext"]> & {
  readonly [watch]?: () => void;
  readonly [accepts]?: VisitorCheck;
};

export const visitorCheck = ({
  visitorId,
  [accepts]: check,
  [watch]: start,
}: RequestContext): VisitorCheck => {
  start?.();

  return check ?? ((current) => current === visitorId);
};

// Match the UUID accepted by the storefront request context.
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Decide on the first actual send using the tracker read already made for its headers. */
const createQueryVisitor = (
  query: string,
  onInvalidate: () => void,
): {
  query: string;
  context: RequestContext;
  stop: () => void;
} => {
  let id: string | null | undefined;
  let unsubscribe: (() => void) | undefined;

  const stop = (): void => {
    id = null;
    unsubscribe?.();
    unsubscribe = undefined;
  };
  const invalidate = (): void => {
    stop();
    onInvalidate();
  };
  const start = (): void => {
    if (id !== null && typeof window !== "undefined") {
      unsubscribe ??= onVisitorChange(invalidate);
    }
  };
  const check: VisitorCheck = (current) => {
    if (id === undefined) {
      if (current === undefined || !UUID.test(current)) {
        stop();
      } else {
        id = current;
      }
    } else if (id !== null && current !== id) {
      invalidate();
    }

    return id !== null;
  };

  // A transport without the per-send check must never receive a cached visitor ID.
  return {
    query,
    stop,
    context: { visitorId: null, [accepts]: check, [watch]: start },
  };
};

type QueryVisitor = ReturnType<typeof createQueryVisitor>;

// The previous products stay visible during the debounce and until new products answer.
export const createQueryVisitors = (
  invalidate: (active: boolean) => void,
): {
  prepare: (query: string) => RequestContext;
  display: () => void;
  forget: (nextQuery: string) => boolean;
  stop: () => void;
} => {
  let current: QueryVisitor | undefined;
  let displayed: QueryVisitor | undefined;

  return {
    prepare(query) {
      if (current === undefined) {
        const visitor = createQueryVisitor(query, () =>
          invalidate(current === visitor),
        );
        current = visitor;
      }

      return current.context;
    },
    display() {
      if (displayed !== current) {
        displayed?.stop();
        displayed = current;
      }
    },
    forget(nextQuery) {
      if (current?.query === nextQuery.trim()) {
        return false;
      }
      if (current !== displayed) {
        current?.stop();
      }
      current = undefined;

      return true;
    },
    stop() {
      current?.stop();
      displayed?.stop();
      current = undefined;
      displayed = undefined;
    },
  };
};
