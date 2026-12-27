---
"@askdialog/dialog-sdk": patch
---

Keep the first assistant and its queued events when several Dialog integrations use the same API key. The legacy constructor now shares tracking with `createDialog()`. A different key warns and leaves the existing integration untouched.
