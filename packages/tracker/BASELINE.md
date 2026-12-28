# Storefront tracker baseline

Run `pnpm --filter @askdialog/tracker test --reporter=verbose` from the repository root after a frozen install. To vary test order reproducibly, add `--sequence.shuffle --sequence.seed=5922`.

The [delivery cases](src/browser/tracker.spec.ts) compare the public API with revision `b6e10c5` (same tracker source as 0.5.0). The browser fixture uses synthetic actions, a controlled clock, jsdom cookies and intercepted requests. Counts describe dispatch attempts, not collector receipts. Automatic page views are disabled except for the two-bundle case.

| Scenario | Observed result |
| --- | --- |
| 49, 50 or 51 numbered actions while consent is pending | No cookies or requests. After grant, 49, 50 or 50 actions respectively. Actions retain their order, time, URL and page view ID after navigation. Visitor and session IDs come from dispatch. |
| A returning visitor initially declines, then grants | Pending and denied actions disappear. The prior visitor cookie survives. Only the subsequent purchase is sent. |
| Withdrawal while reading identity | No request. Cookies disappear. A fresh grant creates new visitor and session IDs. |
| Visitor cookie writes blocked | No visitor or session returned. The action is dropped. A later action succeeds when storage works. |
| Two bundles initialize, first request gets 503, page hides | One automatic page view from the first producer. Two identical requests with the same event ID, including an immediate retry on page hide. |

The [widget's legacy PostHog buffer](https://github.com/askdialog/dialog-ecom/blob/c2d4a843b6477f5b820701e2381ebbb8bf862e57/frontend/widget/src/tracking/dialogLayer/DialogLayerReceiver.ts#L85-L90) keeps the last 50 slots, including catalogue placeholders. Its contents can differ from the first 50 actions retained by the storefront tracker.

## Withdrawal before and after DEC-5964

Each row uses one action and counts only requests that start after withdrawal. The original sender retained queued actions even after identity cookies were cleared.

| Withdrawal point | Baseline | With DEC-5964 |
| --- | ---: | ---: |
| Before the idle flush | 1 initial send | 0 |
| After a completed 503, before retry | 1 retry | 0 |
| While a 429, 503 or network error is in flight | 1 retry | 0 |

A request already dispatched can finish. [Sender checks](src/core/sender.spec.ts) verify that a late failure cannot restart delivery. With uninterrupted consent, a failing batch still gets up to three retries with the original ID and timestamp.

The first tracker owns delivery. In Chromium, loading the fixed `tracker.js` before constructing an npm SDK client (3.20.1, 3.21.0, 3.22.0 or 3.23.0) prevented stale sends. Constructing that client first kept its original tracker (0.4.0 or 0.5.0) and the original withdrawal gap. A later script cannot cancel an older tracker's private timers.

Related coverage includes [visitor readiness, cancellation and legacy trackers](src/browser/waitForVisitorId.spec.ts) and [visitor changes across bundles](src/browser/onVisitorChange.spec.ts).
