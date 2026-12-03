---
"@askdialog/dialog-sdk": minor
---

Search texts answer in Czech and Danish too: `getSearchTexts` and the controller's `context.texts` add `cs` and `da`, the two widget languages they lacked, so `DialogSearchResults` and `DialogSearchPagination` in React and Vue speak them as well. Czech counts follow its plural forms.
