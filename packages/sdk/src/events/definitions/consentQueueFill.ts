import type { TrackerDiagnosticProperties } from "@askdialog/tracker/core";

/** Reported after grant when the native pending queue filled, outside the UI layer. */
export const CONSENT_QUEUE_FILL = "dialog_consent_queue_fill";
export type ConsentQueueFillProperties =
  TrackerDiagnosticProperties[typeof CONSENT_QUEUE_FILL];
