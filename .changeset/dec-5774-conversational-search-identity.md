---
"@askdialog/dialog-sdk": minor
---

Accept optional backend-issued ranking and search turn IDs on search product views, clicks and adds, including empty result views. Expose continuation search_turn_id on the AI search request and ranking_id/search_turn_id on its results alongside queryID. Preserve these IDs in search catalogue views and clicks without changing legacy callbacks.
