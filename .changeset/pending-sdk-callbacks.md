---
"@askdialog/tracker": minor
"@askdialog/dialog-sdk": patch
---

Keep the first 50 pending SDK tracking callbacks and replay them in order after consent and widget readiness. A compatible tracker discards pending callbacks on refusal or withdrawal. The tracker registry exports the shared pending event limit and a synchronous availability check.
