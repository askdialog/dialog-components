---
"@askdialog/dialog-sdk": minor
"@askdialog/dialog-react": minor
"@askdialog/dialog-vue": minor
---

React and Vue send `dialog_component_view` when at least half of a product block, standalone assistant input, search bar, or SDK-rendered results surface on a search page is visible for one continuous second. The SDK exposes `observeComponentView` for component roots and the configured search surface on the controller snapshot. The widget deduplicates these views per component and session.
