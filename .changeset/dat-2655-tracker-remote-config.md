---
"@askdialog/tracker": patch
---

Load the organization's configuration once on `init`. Up to 50 storefront events wait for the response and include `organization_slug` when it is available. If the request fails, events are sent without it. Event tracking behaves the same on every hostname. The `identifiers()` call follows consent while the configuration loads.
