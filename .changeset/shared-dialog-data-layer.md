---
"@askdialog/dialog-sdk": patch
"@askdialog/tracker": minor
---

Share `window.dialogDataLayer` between the tracker script and SDK events. The script accepts `init`, `consent` and `event` commands as arrays or argument lists. Older SDK and widget versions can use the same array through `window.dialogLayer`.
