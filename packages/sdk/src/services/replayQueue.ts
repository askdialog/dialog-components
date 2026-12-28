import { onConsentChange } from "@askdialog/tracker";
import {
  isTrackingUnavailable,
  MAX_PENDING_EVENTS,
} from "@askdialog/tracker/registry";

// A listener can detach without a refusal. Authorized callbacks still wait
// for the consumer, independent of the pending consent limit.
export class ReplayQueue {
  private consent: "legacy" | "pending" | boolean = "legacy";
  private attached = false;
  private draining = false;
  private readonly buffered: Array<() => void> = [];

  observeConsent(): void {
    this.consent = "pending";
    const unsubscribe = onConsentChange((granted: boolean) => {
      this.consent = granted;
      if (!granted) {
        this.detach();
        this.buffered.length = 0;

        return;
      }
      this.drain();
    });
    if (unsubscribe === undefined) this.consent = "legacy";
  }

  emit(snapshot: () => () => void, live?: () => void): void {
    if (this.blocked()) return;
    if (
      this.consent === "pending" &&
      this.buffered.length >= MAX_PENDING_EVENTS
    )
      return;
    if (live !== undefined && this.canReplay() && !this.draining) return live();
    this.buffered.push(snapshot());
    this.drain();
  }

  ready(): void {
    this.attached = true;
    this.drain();
  }

  detach(): void {
    this.attached = false;
  }

  private blocked(): boolean {
    return (
      this.consent === false ||
      (this.consent !== "legacy" && isTrackingUnavailable())
    );
  }

  private canReplay(): boolean {
    return this.attached && this.consent !== "pending";
  }

  private drain(): void {
    if (this.draining || this.buffered.length === 0) return;
    this.draining = true;
    try {
      while (this.canReplay() && !this.blocked()) {
        const next = this.buffered.shift();
        if (next === undefined) break;
        next();
      }
    } finally {
      this.draining = false;
    }
  }
}
