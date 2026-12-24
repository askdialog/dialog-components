---
"@askdialog/dialog-sdk": minor
---

Add `client.setLocale(locale, countryCode?)` to change the language after construction, for headless storefronts that switch language without a reload. The assistant, `getSuggestions()`, `getDialogConfig()` and the locale of assistant events follow the new language.
