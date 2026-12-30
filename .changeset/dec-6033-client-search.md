---
"@askdialog/dialog-sdk": minor
---

Use `await client.createSearchController(options)` on a `createDialog` client for Search without the assistant. Each controller uses the client's API key, keeps its own UI state, and forwards Search events to the shared tracking bridge unless you supply your own callbacks. The standalone `createSearchController` stays synchronous.
