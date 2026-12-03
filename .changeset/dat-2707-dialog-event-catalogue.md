---
"@askdialog/dialog-sdk": minor
---

Dialog event catalogue. `@askdialog/dialog-sdk/events` declares the 18 Dialog events (components, product questions, message, products, flow, handoff) in `DialogEventProperties`, with their closed value lists (`DIALOG_EVENT_VALUES`, `DialogEventValue`) and shared property groups (`FlowProperties`, `FlowStepProperties`, `ProductListProperties`, `NoProductListProperties`, `HandoffProperties`, `DialogEventItem`, `DialogEventLocation`). `trackDialogEvent` now type-checks a catalogue event's properties: a missing or unknown property, or a value outside its list, does not compile, and a name outside the catalogue is refused. Every event takes `feature` and `component`; the widget adds `locale`, `country_code` and `page_product_id`. Nothing is sent differently. `dialog_product_question_viewed` and `dialog_product_question_clicked` (`PRODUCT_QUESTION_VIEWED`, `PRODUCT_QUESTION_CLICKED`) are deprecated and still accepted with any properties.
