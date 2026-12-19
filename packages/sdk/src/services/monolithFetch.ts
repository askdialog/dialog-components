import { identifiers } from "@askdialog/tracker";
import { config } from "../config";

const addTrackerHeaders = async (
  headers: Record<string, string>,
): Promise<void> => {
  try {
    const { page_view_id, dialog_visitor_id, dialog_session_id, window_id } =
      await identifiers();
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
  acceptsVisitor?: (id: string | undefined) => boolean,
): Promise<Response> => {
  const headers: Record<string, string> = {
    ...init?.headers,
    "x-dialog-api-key": apiKey,
  };
  const signal = init?.signal;
  const send = (): Promise<Response> => {
    if (signal?.aborted === true) {
      return Promise.reject(signal.reason);
    }
    if (acceptsVisitor?.(headers["dialog-visitor-id"]) === false) {
      signal?.throwIfAborted();
      delete headers["dialog-visitor-id"];
    }

    return fetch(`${config.monolithApiUrl}${path}`, { ...init, headers });
  };
  if (typeof window === "undefined" || signal?.aborted === true) {
    return send();
  }

  if (signal == null) {
    return addTrackerHeaders(headers).then(send);
  }

  const listener = new AbortController();
  const aborted = new Promise<never>((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), {
      once: true,
      signal: listener.signal,
    });
  });

  return Promise.race([addTrackerHeaders(headers), aborted])
    .finally(() => listener.abort())
    .then(send);
};
