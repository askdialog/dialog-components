# Storefront tracker baseline

Run `pnpm --filter @askdialog/tracker test --reporter=verbose` from the repository root after a frozen install. To vary test order reproducibly, add `--sequence.shuffle --sequence.seed=5922`.

The [delivery cases](src/browser/tracker.spec.ts) exercise the public API from revision `b6e10c5` (same tracker source as 0.5.0). The browser fixture uses synthetic actions, a controlled clock, jsdom cookies and intercepted requests. Counts describe dispatch attempts, not collector receipts. Automatic page views are disabled except for the two-bundle case.

| Scenario | Observed result |
| --- | --- |
| 49, 50 or 51 numbered actions while consent is pending | No cookies or requests. After grant, 49, 50 or 50 actions respectively. Actions retain their order, time, URL and page view ID after navigation. Visitor and session IDs come from dispatch. |
| A returning visitor initially declines, then grants | Pending and denied actions disappear. The prior visitor cookie survives. Only the subsequent purchase is sent. |
| Withdrawal while reading identity | No request. Cookies disappear. A fresh grant creates new visitor and session IDs. |
| Visitor cookie writes blocked | No visitor or session returned. The action is dropped. A later action succeeds when storage works. |
| Two bundles initialize, first request gets 503, page hides | One automatic page view from the first producer. Two identical requests with the same event ID, including an immediate retry on page hide. |

The [widget's legacy PostHog buffer](https://github.com/askdialog/dialog-ecom/blob/c2d4a843b6477f5b820701e2381ebbb8bf862e57/frontend/widget/src/tracking/dialogLayer/DialogLayerReceiver.ts#L85-L90) keeps the last 50 slots, including catalogue placeholders. Its contents can differ from the first 50 actions retained by the storefront tracker.

## Known withdrawal gap

Once an authorized action reaches the sender, deleting the cookies does not cancel the serialized batch. Each row uses one action. No request is in flight at withdrawal.

| Withdrawal point | Requests already completed | New requests after cookie deletion |
| --- | ---: | ---: |
| Before the idle flush | 0 | 1 initial send |
| After a completed 503, before retry | 1 | 1 retry |

Both new requests carry the previous identity. These are baseline observations. When implementing cancellation in [milestone 3](https://linear.app/dialog/project/unify-the-storefront-sdk-and-integrations-b8e037d28c6f/overview#milestone-0faf16a3-d668-491a-a6f1-09b7602e609f), change the two known-gap expectations to zero new dispatches.

Related coverage includes [visitor readiness, cancellation and legacy trackers](src/browser/waitForVisitorId.spec.ts) and [visitor changes across bundles](src/browser/onVisitorChange.spec.ts).
