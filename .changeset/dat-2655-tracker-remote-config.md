---
"@askdialog/tracker": patch
---

Load the organization's configuration on `init`. The tracker skips events and cookies on ignored hostnames. On other hostnames, events include the organization slug when the configuration is available.

On an ignored hostname, `identifiers()` returns only the in-memory page view ID.
