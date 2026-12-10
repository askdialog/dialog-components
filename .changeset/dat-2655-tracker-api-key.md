---
"@askdialog/tracker": patch
---

The browser tracker sends the API key from `init` in the `x-dialog-api-key` header of each collector request. Events and page views can be sent after consent without a configuration request. The collector can use the key to resolve the organization. The core sender also accepts events without a key, including Shopify web pixel events that supply their own `organization_slug`.
