---
"@askdialog/dialog-react": minor
"@askdialog/dialog-vue": minor
"@askdialog/dialog-sdk": patch
---

The React and Vue product blocks send the catalogue's product question events, `dialog_product_question_view` once a question is half visible for one continuous second and `dialog_product_question_click` on the selected question, with `feature: 'assistant'`, `component: 'product_block'`, the nullable `product_question_id`, the 1-based `position` and the draw's `recommendationId` as the nullable `question_list_id`. They still send `dialog_product_question_viewed` and `dialog_product_question_clicked` with their original properties, plus `catalogue_tracked: true`: the Dialog widget sends that copy to PostHog only, without the marker, and the collector gets the new event. React's and Vue's peer `@askdialog/dialog-sdk` is now `^3.14.0`, the SDK release that adds the catalogue. The SDK declares the optional `catalogue_tracked` on `ProductQuestionViewedProperties` and `ProductQuestionClickedProperties`.
