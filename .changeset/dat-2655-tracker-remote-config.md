---
"@askdialog/tracker": patch
---

Load the organization's configuration on `init`. Event tracking skips events and their cookie writes on ignored hostnames. On other hostnames, events include the organization slug when the configuration is available. The `identifiers()` call follows consent on every hostname, even while the configuration loads.
