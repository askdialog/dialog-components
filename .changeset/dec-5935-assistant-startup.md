---
"@askdialog/dialog-sdk": patch
---

Separate assistant startup from functional user identity and tracker setup. Existing `new Dialog()` integrations continue to load the assistant automatically.
