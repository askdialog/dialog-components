import { identifiers } from "@askdialog/tracker";
import { config } from "../config";

export type ReadDeadline = number | "expired";

export interface VisitorCheck {
  acceptsVisitor: (id: string | undefined, expired: boolean) => boolean;
  deadline?: ReadDeadline;
}

const readBefore = async (deadline: number) => {
  // Even after a slow config, let local reads finish in this turn.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<undefined>((resolve) => {
    timer = setTimeout(
      () => resolve(undefined),
      Math.max(0, deadline - performance.now()),
    );
  });
  try {
    return await Promise.race([identifiers(), timeout]);
  } finally {
    clearTimeout(timer);
  }
};

const addTrackerHeaders = async (
  headers: Record<string, string>,
  deadline?: ReadDeadline,
): Promise<"expired" | undefined> => {
  if (deadline === "expired") {
    return "expired";
  }
  try {
    const ids =
      deadline === undefined ? await identifiers() : await readBefore(deadline);
    if (ids === undefined) {
      return "expired";
    }
    const { page_view_id, dialog_visitor_id, dialog_session_id, window_id } =
      ids;
    headers["dialog-page-view-id"] = page_view_id;
    if (dialog_visitor_id !== undefined) {
      headers["dialog-visitor-id"] = dialog_visitor_id;
    }
    if (dialog_session_id !== undefined) {
      headers["dialog-session-id"] = dialog_session_id;
    }
    if (window_id !== undefined) {
      headers["dialog-window-id"] = window_id;
    }
  } catch {
    // Keep service calls available when the tracker cannot read identifiers.
  }
};

export const fetchMonolith = (
  apiKey: string,
  path: string,
  init?: Omit<RequestInit, "headers"> & { headers?: Record<string, string> },
  { acceptsVisitor, deadline }: Partial<VisitorCheck> = {},
): Promise<Response> => {
  const headers: Record<string, string> = {
    ...init?.headers,
    "x-dialog-api-key": apiKey,
  };
  const signal = init?.signal;
  const send = (read?: "expired"): Promise<Response> => {
    if (signal?.aborted === true) {
      return Promise.reject(signal.reason);
    }
    if (
      acceptsVisitor?.(headers["dialog-visitor-id"], read === "expired") ===
      false
    ) {
      signal?.throwIfAborted();
      delete headers["dialog-visitor-id"];
    }

    return fetch(`${config.monolithApiUrl}${path}`, { ...init, headers });
  };
  if (typeof window === "undefined" || signal?.aborted === true) {
    return send();
  }

  if (signal == null) {
    return addTrackerHeaders(headers, deadline).then(send);
  }

  const listener = new AbortController();
  const aborted = new Promise<never>((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), {
      once: true,
      signal: listener.signal,
    });
  });

  return Promise.race([addTrackerHeaders(headers, deadline), aborted])
    .finally(() => listener.abort())
    .then(send);
};
