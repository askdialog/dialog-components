---
"@askdialog/dialog-sdk": minor
"@askdialog/dialog-react": patch
---

Search controllers send search's Dialog catalogue events on `window.dialogLayer`, with `feature: 'search'` and the surface's component (`search_bar` for `autocomplete`, `search_page`, `ai_bar`): `dialog_component_open` on `open()`, `dialog_product_list_view` (`list_type: 'search_results'`, `query_id`, each product with its one-based rank) for the results half visible for one continuous second, and `dialog_product_click` on `selectHit`, at once and without counting the result as seen. A result without hits reports `items: []` once the element given to the new `observeEmptyState(element)` (`connectHits(...).observeEmpty(element)`) meets the same rule. The legacy `trackOpenedSearch`, `trackViewSearchResults` and `trackSelectSearchResult` callbacks keep their behaviour and gain `catalogue_tracked: true`, so that a bridge translating them skips what the catalogue already has. The retired `smart_discovery` surface sends no catalogue event. React's `DialogSearch` controller forwards `observeEmptyState`.
