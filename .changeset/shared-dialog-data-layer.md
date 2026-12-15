---
"@askdialog/dialog-sdk": patch
"@askdialog/tracker": minor
---

Use `window.dialogDataLayer` for tracker script commands and SDK event objects. Pass `init`, `consent` and `event` commands as arrays or argument lists. Use `event` for script events and `track()` for npm and SDK calls.
