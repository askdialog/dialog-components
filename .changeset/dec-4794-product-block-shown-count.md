---
"@askdialog/dialog-sdk": minor
"@askdialog/dialog-react": minor
"@askdialog/dialog-vue": minor
---

The React and Vue product blocks show as many questions as the organization chose for its product pages (DEC-4794). `Suggestion` gains an optional `shownCount` (1 to 5), returned by `GET /public/product-page-questions`; the block shows the first `shownCount` questions it received, and 2 when the response carries none (an older API, or an organization on the legacy reader). The "Ask something else" panel still gets every question received, up to 5. No SDK upgrade is needed: with an older SDK, the blocks read the field from the response all the same.
