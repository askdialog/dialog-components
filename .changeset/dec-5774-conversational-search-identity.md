---
"@askdialog/dialog-sdk": minor
---

Accept optional client-owned search_id and backend-issued ranking_id on search product views, clicks and adds, including empty result views. Forward search_id from the first AI search request unchanged; callers reuse it across pages, filters, sorts and retries and supply a new ID for every explicit request, including repeated text. Expose backend ranking_id and execution queryID plus an optional search_id correlation echo. Preserve these fields in search catalogue views and clicks without generating a search ID or changing lexical search and legacy callbacks.
