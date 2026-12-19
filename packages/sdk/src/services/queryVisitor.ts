import { onVisitorChange } from "@askdialog/tracker";
import type { PreparedSearchVisitor } from "../search/prepareSearchVisitor";
import type { SearchOptions } from "../types/search";
import type { ReadDeadline } from "./monolithFetch";

// A controller and a custom transport can load separate copies of the SDK.
const accepts = Symbol.for("@askdialog/dialog-sdk/search/acceptsVisitor");
const watch = Symbol.for("@askdialog/dialog-sdk/search/watchVisitor");
const readDeadline = Symbol.for("@askdialog/dialog-sdk/search/readDeadline");
type Initial = Awaited<PreparedSearchVisitor["ready"]>;
type VisitorCheck = (current: string | undefined, expired: boolean) => boolean;
type RequestContext = NonNullable<SearchOptions["requestContext"]> & {
  readonly [readDeadline]?: ReadDeadline;
  readonly [watch]?: () => void;
  readonly [accepts]?: VisitorCheck;
};

export const visitorCheck = ({
  visitorId,
  [accepts]: check,
  [watch]: start,
  [readDeadline]: deadline,
}: RequestContext): {
  acceptsVisitor: VisitorCheck;
  deadline?: ReadDeadline;
} => {
  start?.();

  return {
    acceptsVisitor: check ?? ((current) => current === visitorId),
    deadline,
  };
};

// Match the UUID accepted by the storefront request context.
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Decide on the first actual send using the tracker read already made for its headers. */
const createQueryVisitor = (
  query: string,
  onInvalidate: () => void,
  initial?: Initial,
): {
  query: string;
  request: () => RequestContext;
  stop: () => void;
} => {
  const startupDeadline = initial?.deadline;
  let deadline: ReadDeadline | undefined = startupDeadline;
  let expected = initial?.visitorId;
  let id: string | null | undefined = expected === null ? null : undefined;
  let unsubscribe: (() => void) | undefined;

  const stop = (): void => {
    id = null;
    expected = undefined;
    unsubscribe?.();
    unsubscribe = undefined;
  };
  const invalidate = (expired = false): void => {
    stop();
    // A sibling request may already have sent its ID before this read timed out.
    deadline = expired ? "expired" : startupDeadline;
    onInvalidate();
  };
  const start = (): void => {
    if (id !== null && typeof window !== "undefined") {
      unsubscribe ??= onVisitorChange(invalidate);
    }
  };
  const check: VisitorCheck = (current, expired) => {
    if (id === undefined) {
      // A missed first read can go anonymous in place. Nothing has been sent yet.
      if (
        current === undefined ||
        !UUID.test(current) ||
        (expected !== undefined && expected !== current)
      ) {
        stop();
      } else {
        id = current;
      }
    } else if (id !== null && current !== id) {
      invalidate(expired);
    }

    return id !== null;
  };

  // A transport without the per-send check must never receive a cached visitor ID.
  const context = { visitorId: null, [accepts]: check, [watch]: start };

  return {
    query,
    stop,
    request() {
      const limit = deadline;
      deadline = undefined;

      return limit === undefined
        ? context
        : { ...context, [readDeadline]: limit };
    },
  };
};

type QueryVisitor = ReturnType<typeof createQueryVisitor>;

// The previous products stay visible during the debounce and until new products answer.
export const createQueryVisitors = (
  pending: PreparedSearchVisitor | undefined,
  invalidate: (active: boolean) => void,
): {
  readonly ready?: PreparedSearchVisitor["ready"];
  prepare: (query: string, initial?: Initial) => RequestContext;
  display: () => void;
  forget: (nextQuery: string) => boolean;
  stop: () => void;
} => {
  let current: QueryVisitor | undefined;
  let displayed: QueryVisitor | undefined;

  return {
    get ready() {
      return pending?.ready;
    },
    prepare(query, initial) {
      pending = undefined;
      if (current === undefined) {
        const visitor = createQueryVisitor(
          query,
          () => invalidate(current === visitor),
          initial,
        );
        current = visitor;
      }

      return current.request();
    },
    display() {
      if (displayed !== current) {
        displayed?.stop();
        displayed = current;
      }
    },
    forget(nextQuery) {
      if ((current?.query ?? pending?.query) === nextQuery.trim()) {
        return false;
      }
      pending?.cancel();
      pending = undefined;
      if (current !== displayed) {
        current?.stop();
      }
      current = undefined;

      return true;
    },
    stop() {
      pending?.cancel();
      pending = undefined;
      current?.stop();
      displayed?.stop();
      current = undefined;
      displayed = undefined;
    },
  };
};
