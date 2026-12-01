---
"@askdialog/dialog-sdk": minor
---

`SearchProductHit` carries its default purchase option (DEC-4573): `default_purchase_option?` (`SearchDefaultPurchaseOption`), the option `_display.price` is for and the one to add to cart, as `{ selling_plan_id?, category?, requires_selling_plan }`. `selling_plan_id` (the plan's GID) and `category` (`SearchSellingPlanCategory`) are absent for a one-time purchase; `requires_selling_plan` is true when the product can only be bought with a selling plan. `SearchProductHitDisplay` gains `price_note?`, what the price is or what else the product offers (e.g. "Subscription"). All are optional: a hit without them is a one-time purchase, handled as before.
