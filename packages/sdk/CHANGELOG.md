# @askdialog/dialog-sdk

## 3.27.0

### Minor Changes

- 22474d4: Expose reserveStorefront and watchTrackerCommands from @askdialog/dialog-sdk/storefront so browser adapters can share page ownership, tracking and consent with the SDK without loading UI or requesting a separate tracker script.
- 64b77c2: Support synchronous Search bindings for both the original Dialog constructor and lightweight clients, including input while Search loads.
- e8bc2da: Use a lightweight `createDialog()` client with `DialogProductBlock` in React and Vue. Questions load independently and only a shopper interaction starts the assistant. Existing `Dialog` clients keep their component props and styling.
- 881e77c: Use the same Search controller settings across JavaScript, React and Vue. React and Vue now use the client's market currency when Search does not specify its own.

### Patch Changes

- 26326c6: Leave page views and commerce to the Shopify pixel when a matching Dialog app embed has rendered before its script starts.
- 77dadc3: Respect consent at the time Search opens while a lightweight controller loads. Closing early cancels the request without erasing an eligible opening.
- d811443: Keep the Dialog constructor available when esbuild bundles a named import and removes unused SDK exports.
- Updated dependencies [22474d4]
  - @askdialog/tracker@0.7.0

## 3.26.0

### Minor Changes

- 1cc16f0: Use `createDialog({ apiKey }).mountProductBlock(target, options)` to show product questions on demand. Each block can be disposed independently. The shared assistant starts only when a shopper interacts.

### Patch Changes

- a1b7c03: Allow an explicit `loadAssistant()` call to retry a failed configuration on a compatible widget without remounting it.
- cab1e8b: Keep page product attribution and updates isolated when an assistant with a different API key appears after the storefront client.

## 3.25.0

### Minor Changes

- 507823d: Use `await client.createSearchController(options)` on a `createDialog` client for Search without the assistant. Each controller uses the client's API key, keeps its own UI state, and forwards Search events to the shared tracking bridge unless you supply your own callbacks. The standalone `createSearchController` stays synchronous.
- 96f6c5f: Use `createDialog().loadAssistant()` to start the assistant on demand. Same-key clients share readiness and can retry a failed script load. The legacy constructor still starts the assistant automatically.
- c8e33e7: Read the theme values supplied to each Dialog instance through `themeOverrides`. The existing `theme` property still includes Dialog defaults.
- ca94bcd: Expose catalogue event classification and legacy product question mapping through `@askdialog/dialog-sdk/events` for storefront integrations.
- ad533fa: Use `setCurrentProduct(productId, variantId?)` and `clearCurrentProduct()` on the lightweight `createDialog()` client to keep page attribution and an assistant loaded later in sync with storefront navigation.

## 3.24.3

### Patch Changes

- 197a17c: Report pending queue saturation once after consent is granted, including the number of dropped actions.
- Updated dependencies [197a17c]
  - @askdialog/tracker@0.6.2

## 3.24.2

### Patch Changes

- 7611868: Preserve the locale, country and page product of queued interactions when the widget starts event delivery.

## 3.24.1

### Patch Changes

- ea3c73d: Respect prior refusals and pending event limits when the SDK starts reading Dialog interactions after a consent change.
- ef51544: Start native Dialog interaction delivery when initializing a compatible SDK client, even if the assistant is delayed or blocked. Clients sharing an API key reuse the same delivery path.

## 3.24.0

### Minor Changes

- 1471490: Reserve the native consent queue saturation diagnostic and expose its catalogue type. Reporting stays disabled until the collector and analytics readers are ready.
- 844a65a: Use `createDialog` to initialize tracking without mounting the assistant. Compatible clients share the page's tracking settings. A refused API key cannot send events or change consent through its client.
- 8a66584: Add an optional SDK bridge for native Dialog interactions before the widget loads. Compatible receivers share pending analytics callbacks in occurrence order. Existing integrations keep their current delivery path.
- b103d5d: Share consent transitions across compatible clients and same-origin tabs. Check Shopify Customer Privacy before accepting grants on Shopify storefronts. Consent adapters can subscribe to accepted decisions and pass the observation time of delayed signals.
- 272f6b6: Choose a producer for each commerce action with commerceOverrides at initialization. SDK and script calls respect the same choices, including split checkouts where a different integration reports purchases.

### Patch Changes

- 0865148: Separate assistant startup from functional user identity and tracker setup. Existing `new Dialog()` integrations continue to load the assistant automatically.
- b41a63f: Keep the first 50 pending SDK tracking callbacks and replay them in order after consent and widget readiness. A compatible tracker discards pending callbacks on refusal or withdrawal. The tracker registry exports the shared pending event limit and a synchronous availability check.
- e525757: Reconnect buffered Search, cart and checkout events when the widget loads before the SDK. Preserve the active client and wait for the widget's listener and consent before dispatch.
- debcacf: Keep the first assistant and its queued events when several Dialog integrations use the same API key. The legacy constructor now shares tracking with `createDialog()`. A different key warns and leaves the existing integration untouched.
- 53747b8: Keep Shopify commerce events with the pixel when another SDK client starts on the same page. Stores without the pixel can still select SDK or GTM tracking on the first Shopify call.
- 57f451c: Discard queued storefront events and cancel retries when a shopper withdraws consent. A failure from an earlier request can no longer restart delivery.
- Updated dependencies [1471490]
- Updated dependencies [47d6972]
- Updated dependencies [844a65a]
- Updated dependencies [b41a63f]
- Updated dependencies [8a66584]
- Updated dependencies [b103d5d]
- Updated dependencies [53747b8]
- Updated dependencies [272f6b6]
- Updated dependencies [57f451c]
  - @askdialog/tracker@0.6.0

## 3.23.0

### Minor Changes

- 925c477: Add `client.setLocale(locale, countryCode?)` to change the language after construction, for headless storefronts that switch language without a reload. The assistant, `getSuggestions()`, `getDialogConfig()` and the locale of assistant events follow the new language.

## 3.22.0

### Minor Changes

- f5d3d2b: Add an optional pair of fields to `dialog_message_submit` for suggested questions. `suggestion_type` distinguishes merchant starter questions from AI suggestions, and `suggestion_position` records the one-based display position.

## 3.21.0

### Minor Changes

- d905d88: Add `prepareSearchVisitor(query)` and the opt-in `initialVisitor` controller option to share a 32 ms tracker startup window across results and facet counts on direct links.
- 9c917e0: Allow lexical results and facet counts to share a request context that limits the visitor header to the same consented visitor.

### Patch Changes

- 589d3cc: Expose `onVisitorChange` on the tracker. Lexical search clears previous products, pages and facet counts on withdrawal or an observed visitor change, then resumes the same query anonymously.
- 3e9d1e6: Keep a lexical search query anonymous across suggestions, filters, retries and pagination if its first request had no consented visitor. A new search can use a newly available visitor ID.
- Updated dependencies [86c5fe3]
- Updated dependencies [589d3cc]
  - @askdialog/tracker@0.5.0

## 3.20.1

### Patch Changes

- cb1d8a8: Use `window.dialogDataLayer` for tracker script commands and SDK event objects. Pass `init`, `consent` and `event` commands as arrays or argument lists. Use `event` for script events and `track()` for npm and SDK calls.
- Updated dependencies [cb1d8a8]
  - @askdialog/tracker@0.4.0

## 3.20.0

### Minor Changes

- 447dc6e: `DialogEventComponent` gains `CartPanel` (`cart_panel`), the assistant panel in the cart drawer, accepted as the `component` of every Dialog catalogue event. The other components and events are unchanged.

### Patch Changes

- 23f78d6: Document when Dialog events fire, what their values mean, and how the storefront tracker sends them.

## 3.19.0

### Minor Changes

- 5c03ee0: Pass `{ addToCart: true }` to search hit selection to keep legacy analytics without emitting a catalogue product click or calling the SDK's `navigate` callback.

## 3.18.0

### Minor Changes

- 79b7ed3: Forward existing merchant cart and order tracking to the storefront collector. Warn once per page when using the deprecated tracking methods or constructor consent option.
- cac28e4: Measure storefront activity through the SDK with `consent()`, `track()`, and automatic page views.

### Patch Changes

- fadf53f: Associate Dialog requests with the current page view and, with consent, the shopper's storefront visit.
- Updated dependencies [dce31a7]
  - @askdialog/tracker@0.3.0

## 3.17.0

### Minor Changes

- 61dbefd: Add the optional `productQuestionId` to the SDK's product question payload. The React and Vue product blocks include it when a shopper clicks a suggestion with an ID.

## 3.16.0

### Minor Changes

- f1b7c7b: React and Vue send `dialog_component_view` when at least half of a product block, standalone assistant input, search bar, or SDK-rendered results surface on a search page is visible for one continuous second. The SDK exposes `observeComponentView` for component roots and the configured search surface on the controller snapshot. The widget deduplicates these views per component and session.

## 3.15.1

### Patch Changes

- dcefd1f: The React and Vue product blocks send the catalogue's product question events, `dialog_product_question_view` once a question is half visible for one continuous second and `dialog_product_question_click` on the selected question, with `feature: 'assistant'`, `component: 'product_block'`, the nullable `product_question_id`, the 1-based `position` and the draw's `recommendationId` as the nullable `question_list_id`. They still send `dialog_product_question_viewed` and `dialog_product_question_clicked` with their original properties, plus `catalogue_tracked: true`: the Dialog widget sends that copy to PostHog only, without the marker, and the collector gets the new event. React's and Vue's peer `@askdialog/dialog-sdk` is now `^3.14.0`, the SDK release that adds the catalogue. The SDK declares the optional `catalogue_tracked` on `ProductQuestionViewedProperties` and `ProductQuestionClickedProperties`.

## 3.15.0

### Minor Changes

- 0843662: Search controllers send search's Dialog catalogue events on `window.dialogLayer`, with `feature: 'search'` and the surface's component (`search_bar` for `autocomplete`, `search_page`, `ai_bar`): `dialog_component_open` on `open()`, `dialog_product_list_view` (`list_type: 'search_results'`, `query_id`, each product with its one-based rank) for the results half visible for one continuous second, and `dialog_product_click` on `selectHit`, at once and without counting the result as seen. A result without hits reports `items: []` once the element given to the new `observeEmptyState(element)` (`connectHits(...).observeEmpty(element)`) meets the same rule. The legacy `trackOpenedSearch`, `trackViewSearchResults` and `trackSelectSearchResult` callbacks keep their behaviour and gain `catalogue_tracked: true`, so that a bridge translating them skips what the catalogue already has. The retired `smart_discovery` surface sends no catalogue event. React's `DialogSearch` controller forwards `observeEmptyState`.

## 3.14.0

### Minor Changes

- 3fe7724: Dialog event catalogue. `@askdialog/dialog-sdk/events` declares the 18 Dialog events, each with its name constant and properties type (`FLOW_STEP_VIEW` and `FlowStepViewProperties`...), the value lists as constants with a type of the same name (`DialogEventFeature`, `DialogEventComponent`, `DialogEventLinkType`, `DialogEventInputMethod`, `DialogEventAttachmentType`, `DialogEventListType`, `DialogEventStepType`, `DialogEventHandoffType`, `DialogEventFailReason`), and the shared property groups (`FlowProperties`, `FlowStepProperties`, `ProductQuestionProperties`, `ProductListProperties`, `NoProductListProperties`, `HandoffProperties`, `DialogEventItem`, `DialogEventLocation`). `trackDialogEvent` now checks a catalogue event's properties at compile time: a missing property or a value outside its list does not compile, nor does an unknown property in an object literal passed directly (a structurally compatible variable may carry extra keys), and a name outside the catalogue is refused. Every event takes `feature` and `component`; the widget adds `locale`, `country_code` and `page_product_id`. Nothing is sent differently. `PRODUCT_QUESTION_VIEWED` and `PRODUCT_QUESTION_CLICKED` are deprecated and still accepted with any properties.

## 3.13.0

### Minor Changes

- 9baddb0: The React and Vue product blocks show as many questions as the organization chose for its product pages (DEC-4794). `Suggestion` gains an optional `shownCount` (1 to 5), returned by `GET /public/product-page-questions`; the block shows the first `shownCount` questions it received, and 2 when the response carries none (an older API, or an organization on the legacy reader). The "Ask something else" panel still gets every question received, up to 5. No SDK upgrade is needed: with an older SDK, the blocks read the field from the response all the same.
- 68610fd: Search texts answer in Czech and Danish too: `getSearchTexts` and the controller's `context.texts` add `cs` and `da`, the two widget languages they lacked, so `DialogSearchResults` and `DialogSearchPagination` in React and Vue speak them as well. Czech counts follow its plural forms.

## 3.12.0

### Minor Changes

- ba14c2c: `AddToCartInput` accepts an optional `sellingPlanId`: the selling plan (subscription or pre-order) the shopper chose (DEC-4572). `dialog.addToCart` forwards it to `callbacks.addToCart` and to the `TRACK_ADD_TO_CART` event payload. It is absent for a one-time purchase, so an integration that ignores the field keeps working unchanged.
- d87f0e2: `SearchProductHit` carries its default purchase option (DEC-4573): `default_purchase_option?` (`SearchDefaultPurchaseOption`), the option `_display.price` is for and the one to add to cart, as `{ selling_plan_id?, category?, requires_selling_plan }`. `selling_plan_id` (the plan's GID) and `category` (`SearchSellingPlanCategory`) are absent for a one-time purchase; `requires_selling_plan` is true when the product can only be bought with a selling plan. `SearchProductHitDisplay` gains `price_note?`, what the price is or what else the product offers (e.g. "Subscription"). All are optional. `default_purchase_option` is absent when the product offers no selling plan, the store does not sell with them, or they could not be read: add the hit to cart without a plan and display it as before.

## 3.11.0

### Minor Changes

- dd3e3ea: `connectInfiniteHits` adds `showPrevious()`, `isFirstPage`, `loadingPrevious`, `nbHitsBefore` and `nbHitsAfter`: a list restored on a later page (a URL's `page`) can load the pages above it, and its counts no longer assume it starts on page 0. On the `ai` mode, whose hits carry no `_display`, each hit gets a `display` built from its record (title, image, price range, `url` or `products/<handle>` link). `SearchAiProductHit` types those records. New `seePrevious` search text in every language.

### Patch Changes

- 5cdc785: Ship a CommonJS build for `require`: Node and Jest projects can now load the SDK and its `/search`, `/events` and `/impressions` subpaths, and with them the React package's CommonJS bundle.

## 3.10.0

### Minor Changes

- 7ac47f3: `connectRefinementList` orders the values by product count, highest first, when the last search's counts hold the attribute; a tie keeps the search config's order, and the fold shows the values with the most products. Without counts, the values keep the config's order, as before.

### Patch Changes

- 133cb1f: Keep pagination and infinite hits blocked while a new query is debouncing, including when old facet counts arrive or infinite hits connects after typing.

## 3.9.0

### Minor Changes

- 99c8078: The search appearance's discount badge style (DEC-4231). `SearchAppearance` gains `badges.discount`, with optional `background` and `text` hex colours and `radius` in whole pixels (0 to 999); a loaded or session-restored config keeps it, a malformed key being dropped on its own. `resolveSearchAppearanceVariables` returns `--dialog-search-discount-badge-background`, `--dialog-search-discount-badge-text` and `--dialog-search-discount-badge-radius` (`<n>px`) for each key set, and nothing for an absent one: the surface holds the default.

### Patch Changes

- 2a21084: Internal simplification of the impression tracker and the search impression tracker (DAT-2307). No behaviour change: same views, same batches.

## 3.8.0

### Minor Changes

- c02e66d: Product question views and clicks (DAT-2305). New subpath `@askdialog/dialog-sdk/events`, also exported by the SDK root, which declares each Dialog event once and loads nothing else: its name constant and its properties type, `PRODUCT_QUESTION_VIEWED` / `ProductQuestionViewedProperties` and `PRODUCT_QUESTION_CLICKED` / `ProductQuestionClickedProperties`. `trackDialogEvent(event, properties)` is the one call for every event: it pushes `{ ...properties, event }` onto `window.dialogLayer`, which the Dialog widget sends on; nothing is checked in the browser. `Suggestion["questions"]` items carry the question's `id` (null while the organization is on the legacy reader) and `Suggestion` carries the response's `recommendationId`. The React and Vue product blocks show the first 2 questions in the order the route returns them (the route draws them at random), push `dialog_product_question_viewed` (at least 50 % visible for 1 continuous second, once per position and per page display, measured with `@askdialog/dialog-sdk/impressions`) and `dialog_product_question_clicked`, with `product_question_id` (null without an id), `product_id` (the block's `productId`, the store's product id, the GA4 `item_id`), `locale`, `position` (1-based), `entry_point: 'pdp_block'`, `surface: 'sdk_block'` and `recommendation_id` (null when the response has none). A click still opens the assistant with the question.

### Patch Changes

- 73cd78c: The loaded merchant config reaches the controller's context as soon as the shared load answers, as in 3.7.0 (DEC-4130). In 3.7.1 it arrived a few microtasks later, so code that awaited the same load (`loadMerchantConfig`) and then read `getSnapshot().context` once, such as a filters UI built at that moment, found no filterable attributes. A config that fails to load still keeps the initial context and lets the counts go out for `price` alone.

## 3.7.1

### Patch Changes

- d5cb5c6: Facet counts wait for the merchant config (DEC-4130). A search sent while the merchant config loads (no `config` passed and none kept for the session) sends its hits at once, as before, and its counts once the config settles, with the config's attributes and `price`, for the search then current. It used to send a counts request for `price` alone with the hits, then a second one with the config's attributes when it loaded. A config that fails to load still sends the counts, for `price` alone. The hits request, a passed config, a config kept for the session and the `ai` mode are unchanged.

## 3.7.0

### Minor Changes

- ccedbab: Facet counts, opt-in per controller (DEC-4129). `createSearchController` takes `facets` (default `false`; off, the requests and the behaviour are unchanged). On, in `lexical` mode, each products search sends a second request, at the same time as the hits', to `POST /public/search/lexical/facets` with the same query and filters, counting the attributes `connectDynamicWidgets` lists and `price`. The hits request is the same with the option on or off and renders without waiting for the counts; counts are asked once per query, filters and counted attributes, so a search changing any of them aborts both requests on their way while a page change sends the hits alone; a failed counts request leaves the hits and the uncounted values. The `ai` mode sends no counts. `facetsTransport` replaces the counts transport, otherwise bound to `apiKey` (`searchLexicalFacets`).

  `results.facets` and `results.facetsStats` hold the last counts answered. `connectRefinementList` items carry `count` when they hold the attribute: a value with no result is no longer offered, a checked one stays with its count or 0, and the fold applies to the offered values; without counts every config value is offered without `count`, as before. `connectRange` exposes `bounds` (`{ min, max }`) on `price`. A draft shows its parent's counts and sends nothing.

  New exports: `searchLexicalFacets` and the `SearchFacetCounts`, `SearchFacetsFunction`, `SearchFacetsOptions`, `SearchFacetsRequest`, `SearchFacetsResponse` and `SearchFacetStats` types. Requires dialog-ecom's facets route (DEC-4127) on the server it calls.

- ccedbab: The shopper's sort (DEC-4185). A products entry of the search state takes `sort`: `relevance` (default, also when absent), `price_asc` or `price_desc`, by the product's lowest price in the market, the price its card shows. In `lexical` mode the products request carries `sort` when it is not relevance, so a controller that never sets one sends the same body as before; the `ai` mode never sends it, and the facet counts request neither carries it nor is sent again on a sort change. A sort change searches from page 1 with the query and filters kept, and a draft carries it until committed.

  `connectSortBy(controller)` lists the three sorts with their labels in the shopper's language, the current one, the control's label (`sortLabel`) and `refine(sort)`. `SearchTexts` gain `sortLabel` and `sortOptions` in every language. With `routing`, the default URL format writes `sort=price_asc|price_desc`, leaves relevance out, and reads an unknown value as relevance; `SearchRouteState` gains `sort`.

  New exports: `connectSortBy`, `SEARCH_SORTS` and the `SearchSort`, `SortByConnector`, `SortByItem` and `SortByRenderState` types. Requires dialog-ecom's `sort` on `POST /public/search/lexical` (DEC-4184) on the server it calls: before it, a price sort answers 400.

- ccedbab: Impression tracker. `createImpressionTracker({ onImpressions })` reports each observed item once it is at least 50 % visible for 1 continuous second, once per item and per context (`reset()`), in batches of item ids sent on idle, at 100 items, on `flush()`, `reset()`, `disconnect()` and on pagehide; `record(itemId)` counts an item without waiting for visibility. The rule takes no option: only the sending is tunable (`idleFlushMs`, `maxItemsPerBatch`). It is exported by the SDK root and by `@askdialog/dialog-sdk/impressions`, which loads nothing else. New exports: `createImpressionTracker` and the `ImpressionTracker` and `ImpressionTrackerOptions` types. The search tracks its result views with it: a result now counts after 1 s visible instead of 500 ms, and `createSearchImpressionTracker` no longer accepts the `visibilityThreshold` and `dwellMs` options; the `view_search_results` events are otherwise unchanged.

## 3.6.0

### Minor Changes

- 0097a69: Query suggestions (DAT-2245). A `sections` entry `{ index: 'query_suggestions' }` requests `query_suggestions_<lang>_<country>` with 5 hits unless its `hitsPerPage` says otherwise, on the empty query too, where it is the only section sent beside products. `results.sections.query_suggestions` carries its hits as `SearchQuerySuggestionHit` (`objectID`, `query`, `popularity`), in the order returned. `connectQuerySuggestions(controller)` lists them as `suggestions: { hit, parts }[]`, `parts` being the query in runs with the leading part matching the typed text `highlighted`, ignoring case and accents (none on the empty query), and `applySuggestion(query)` sets the query and searches it at once, without the debounce. `SearchResult`'s default hit type now includes `SearchQuerySuggestionHit`. New exports: `connectQuerySuggestions` and the `QuerySuggestion`, `QuerySuggestionsConnector`, `QuerySuggestionsRenderState` and `SearchQuerySuggestionHit` types.

## 3.5.0

### Minor Changes

- 4de01e1: Filter rules for a filters UI (DEC-3969), following InstantSearch:
  - `connectRefinementList(controller, { attribute, limit })` folds the values past `limit`: it renders the first `limit` values in the search config's order and every checked one further down, in its place, and all of them when the fold would hide fewer than 2. The render state gains `isShowingMore`, `canToggleShowMore` and `foldedCount` (the values the fold hides, for "See more (n)"), and the connector gains `toggleShowMore()`. Without `limit`, every value shows, as before.
  - `connectDynamicWidgets(controller)` renders `attributesToRender`: the keyword attributes with values, in the config's order, then `price` when declared as a number. Boolean, date and valueless attributes are left out, and so is one whose config entry carries `showInSearch: false`, a new optional field of `FilterableAttribute` (absent means shown).
  - `connectClearRefinements(controller)` renders `canRefine`, true when the products request sends a value or a bound the visitor picked; `refine()` removes every refinement list and range in one search state change, keeping the query.
  - A loaded search config gains the `price` number attribute, last, labelled with `texts.filterFields.price`, so a range on price is sent without the surface adding it. A `price` the config publishes gives way to it, its `showInSearch: false` kept; a config passed in with `config` is left as it is.
  - `getSearchTexts` gains `seeMore(count)`, `seeLess`, `clearAll`, `clearFilters`, `filteredEmptyTitle`, `filteredEmptyBody`, `priceMin`, `priceMax`, `priceMinAboveMax`, `removeFilter(text)`, `filtersLabel` and `appliedFiltersLabel`, in every language it ships.

- bb05332: Add the `routing` option of `createSearchController` (DEC-3970). `routing: true` starts the products entry from the URL and keeps it there: `q`, `page` (1-indexed, absent on page 1), `f.<attribute>=<value>` per value and `price=<min>:<max>`, the other params kept. A filter or page change pushes a history entry, a query change replaces it, and back and forward restore the query, the filters and the page without pushing one. Attributes the search config does not declare and a malformed `price` are ignored. `routing: { createURL, parseURL }` writes another URL format.
- 03fac82: The merchant's search appearance from the public search config (DEC-3974). The controller's `context.appearance` is the merchant's `SearchAppearance` (colours, radii, card options, filters style), `{}` until loaded or without one; a malformed key, or a malformed filterable attribute, is dropped on its own rather than with the whole config. `resolveSearchAppearanceVariables(appearance, theme?)` returns its `--dialog-search-*` CSS variables, one per key set; an absent accent or button text colour takes the assistant theme's primary or CTA text colour when `theme` is given, any other absent key writes nothing. New exports: `loadMerchantConfig(apiKey, language)`, the checked dialog and search configs, the `price` attribute included, that a surface can load before creating its controller and pass as `config`, and `storedMerchantConfig(apiKey, language)`. The loaded config is kept in the session storage: the next page's controller starts with it, and a part whose loading fails keeps the session's copy. `ProductHitDisplay.vendor` carries the hit's vendor when the appearance's `card.showVendor` is on (empty when the hit has none).

## 3.4.0

### Minor Changes

- 1a65b6b: Search texts answer in the widget's languages (DEC-3793): `getSearchTexts` and the controller's `context.texts` add Arabic, Japanese, Korean, Dutch, Polish and Portuguese to English, French, German, Spanish and Italian, so `DialogSearchResults` and `DialogSearchPagination` in React and Vue speak them too. Counts follow each language's plural forms (Arabic and Polish included). Any other language still falls back to English, and `texts` overrides still replace only the keys they name.
- 7726c3c: AI search in the search controller (DEC-3794). `createSearchController({ mode: "ai" })` searches `/public/search/ai`: products only, no request for a query under 2 characters, and `results.filters` (one block per source) and `results.attributeLabels` from the response. `transport` is now optional: without it, the mode's transport is bound to `apiKey`. New exports: the `searchAi` and `searchAiOverview` transports (API key header, abort signal, `DialogSearchError` on HTTP errors; past 30 s they abort and reject with a `TimeoutError` `DOMException`, not a `DialogSearchError`) and the `SearchMode`, `SearchFilterBlock` (a `SearchFilters` with its `source`), `SearchAttributeLabels`, `AiOverviewRequest`, `AiOverviewResponse` and `AiOverviewSuggestion` types. `SearchResult` gains the AI search's optional `filters` and `attributeLabels`.
- ea8a080: The products entry of the search state takes `refinementList`, `range` and `filters` (DEC-3795), sent as the products request's `facetFilters` and `numericFilters`: OR within an attribute, AND across attributes, `range` bounds inclusive, `filters` as they are. Changing any of them resets the page to 0; a `refinementList` or `range` attribute the search config does not declare with the matching type is dropped; sections are never filtered. `SearchQuery` gains optional `facetFilters` and `numericFilters`; `SearchFacetFilter`, `SearchNumericFilter` and `SearchFilters` are exported.
- d17e81d: `connectInfiniteHits(controller)` stacks every page of products fetched so far (DEC-3796), for an infinite scroll: `hits` in page order, `nbHits` (the engine's total, kept while the next page loads), `isLastPage`, `loadingMore` and `failedMore`; `showMore()` requests the next page (ignored while loading, on the last page or with a query pending) and `retryMore()` replays the page that failed. A search starting over at page 0 (new query, other refinements, retry) drops the fetched pages from its first frame. On the `ai` mode, hits come raw as `{ hit }`, with no `display`, since AI hits carry no `_display`. The controller's `context` gains `mode`.
- f2eb1fe: Add `connectRefinementList` and `connectRange` (DEC-3797). `connectRefinementList(controller, { attribute })` lists the search config's values of the attribute with their checked state: the visitor's values in `refinementList`, else, on the `ai` mode, the ones the engine detected in the query (`results.filters`, source `query_constructor`); `refine(value)` toggles a value. `connectRange(controller, { attribute })` exposes the floor and ceiling as free text fields with a `minAboveMax` error; `refine(min, max)` writes `range`, an empty field removing its bound.
- 0904771: `controller.createDraft()` returns a `SearchDraft` (DEC-3798): a controller over a copy of the search state, sharing the parent's results and context, that sends no request. Connectors work on it as on a controller. `commit()` applies its search state to the parent in one search, `discard()` drops it; either ends the draft. `createSearchDraft(controller)` builds one over any `SearchController`, e.g. a wrapper.
- b5c3b5f: Add `connectCurrentRefinements` (DEC-3799): one chip per filter group the products search sent, labelled with the attribute's published label else its default one, its values and the whole group written in the controller's language, prices in the new `currency` option (also in the context). On the `ai` mode the groups the engine detected come first, read-only; an exclusion or a group mixing attributes is read-only too. `remove(chip)` takes any other chip's filter off the search state. The search texts gain the filter labels and phrasings in every language (`filterFields`, `filterComparison`, `filterBetween`, `filterExclusion`, `filterValueRange`); `SearchNumericOperator` and `SearchFilterField` are exported.
- 6c05481: Add `connectAiOverview` (DEC-3800). `connectAiOverview(controller, { apiKey } | { transport })` requests the AI Overview once page 0 of an AI search answers, with its query, filters, hit count and first 3 object IDs, keeps it while later pages load, and exposes `status`, `text`, `suggestions` and `attributeLabels`; a failed page 0 fails it. A request is sent once per page and transport. `applySuggestion(suggestion)` replaces every filter of the search state with the suggestion's in one search, as `refinementList`, `range` and `filters`. New exports: the `AiOverviewConnector`, `AiOverviewParams`, `AiOverviewRenderState`, `AiOverviewStatus` and `AiOverviewTransport` types.
- 68ad3f5: AI search connectors (DEC-3802): the AI mode, the AI Overview transport, refinements, the draft controller and their connectors. The lexical search behaves as in 3.3.0.

  Upgrading from `@askdialog/dialog-sdk` 3.3.0 (`@askdialog/dialog-react` 3.3.0, `@askdialog/dialog-vue` 4.3.0):
  - Upgrade the SDK with React or Vue: the peer `@askdialog/dialog-sdk` of React 3.4.0 and Vue 4.3.1 is `^3.4.0`, so their search speaks the SDK's new languages.
  - An object of your own typed `SearchController`, e.g. a wrapper, implements `createDraft()`: `createDraft: () => createSearchDraft(wrapper)`.
  - A `SearchSnapshot` or `SearchContext` built by hand, e.g. a test fixture, sets `context.mode`: `"lexical"` for the search you had.
  - A complete `SearchTexts` built by hand adds `filterFields`, `filterComparison`, `filterBetween`, `filterExclusion` and `filterValueRange`. The controller's `texts` option takes some of the texts and needs no change.
  - Nothing else: `transport` is still accepted, now optional, and the lexical mode stays the default.

## 3.3.0

### Minor Changes

- 39e3eda: Search titles bold what the engine matched (DAT-2092). Product, collection, article and page hits carry Algolia's optional `_highlightResult.title` (`SearchHighlightResult`: `value`, `matchLevel`, `matchedWords`, `fullyHighlighted`). `ProductHitDisplay.titleParts` and `SectionHitDisplay.titleParts` are now `readonly TitlePart[]`, runs of `{ text, highlighted }` split on the `<em>` of `value`, text unescaped; a hit without `_highlightResult` or with `matchLevel: none` gives one plain run. `highlightedTitleParts(title, highlightResult)` is exported.

  Removed: `splitTitleMatch` and the `TitleParts` type; `productHitDisplay(controller, hit)` no longer takes a `query` or the deprecated `locale`. `DialogSearchProductCard` and `DialogSearchCollections` show the matched parts in bold and the rest in the normal text colour (no more muted parts); `DialogSearchProductCard` loses its `query` and deprecated `locale` props. Requires a server that sends `_highlightResult` (dialog-ecom DAT-2089); without it titles show plain.

## 3.2.0

### Minor Changes

- 21dcfb6: Draw a search hit's image in the merchant's shape (DAT-2078). `_display.image` is now `SearchDisplayImage`, `{ url, shape }` with `shape: SearchImageShape` (`'theme' | 'square' | 'rounded' | 'round'`), on product, collection, article and page hits; `hitImage`, `ProductHitDisplay.image` and `SectionHitDisplay.image` carry it whole. `DialogSearchProductCard` and `DialogSearchCollections` draw `image.url` with the theme's corners for `theme`, straight corners for `square`, 8px rounded corners for `rounded` and as a circle for `round`.

  Requires a server that sends `_display.image` as `{ url, shape }` (DAT-2075): a string `_display.image` is no longer read. A custom card reads `display.image.url` instead of `display.image`.

## 3.1.0

### Minor Changes

- 5c21d32: Display a search hit's image from `_display` (DAT-2017). Product, collection, article and page hits carry `_display: SearchHitDisplay` (`{ image?: string }`), what to display computed by the server on top of the raw record; `hitImage` and the sections connector's `display.image` are `_display.image`, none when absent from it. `DialogSearchProductCard` and `DialogSearchCollections` render a hit with no image to display with no thumbnail slot: the title (and the price, for a product) alone.

  Requires a server that sends `_display` (DAT-2016): use this version only once the monolith sending it is in production.

- 927516d: Export `productHitDisplay(controller, hit, query, locale?)`: the display `connectHits` gives a product hit, for a card rendered outside the hits connector.
- 3bc02ae: Search connectors draw what they display from the server's `_display` alone (DEC-3675): title, link, image, prices and display lines. `SearchHitDisplay` gains `title` and `url`; product hits carry `SearchProductHitDisplay`, which adds `price`, `compare_at_price?` (formatted in the shopper's market currency) and `lines` (`SearchDisplayLine`). `ProductHitDisplay` reads `price` and `compareAtPrice` from it and adds `lineAboveTitle` and `lineBelowTitle`; `productHitDisplay` ignores its now deprecated `locale` parameter. `connectSections` leaves out a collection, article or page whose link does not resolve, so `SectionHitDisplay.href` is always set.

  A new controller option, `storefrontRoot` (default `/`, e.g. Shopify's `window.Shopify.routes.root`), is the path a relative `_display.url` resolves under, exposed as `context.storefrontRoot`; a relative link that leaves the storefront's origin, or a non-HTTP(S) one, is dropped. `useDialogSearch` passes it through in React and Vue. `buildProductUrl` is deprecated and ignored, and so is the `locale` prop of `DialogSearchProductCard`: prices are formatted by the server.

  Upgrading from `@askdialog/dialog-sdk` 3.0.0 (`@askdialog/dialog-react` 3.0.0, `@askdialog/dialog-vue` 4.0.0):
  - Search against a server that sends `_display.title`, `url` and the product prices. A hit without `_display` makes the connectors and the display helpers (`hitTitle`, `hitImage`, `hitHref`) throw, so a custom `transport`, and any hit built by hand, must return it.
  - Pass `storefrontRoot` when the storefront runs under a path, e.g. `/fr-fr/`: relative links resolve under `/` otherwise.
  - Remove `buildProductUrl`: links are `_display.url` alone, and a product hit whose link is dropped has no `href`.
  - Remove the `locale` argument of `productHitDisplay` and the `locale` prop of `DialogSearchProductCard`: prices no longer follow them.
  - Upgrade the SDK with React or Vue: their peer `@askdialog/dialog-sdk` is now `^3.1.0`, as Vue imports `productHitDisplay` from it.
  - Check any custom CSS on the search cards: a hit with no image to display no longer renders a thumbnail slot, and its title and price take the slot's place.

## 3.0.0

### Major Changes

- eb91622: The root of `@askdialog/dialog-sdk` exports the new search API: `createSearchController`, the `connectSearchBox`, `connectHits`, `connectStats`, `connectPagination` and `connectSections` connectors, their types, and the search texts, display, highlight, price and theme helpers. `@askdialog/dialog-sdk/search` stays as an alias of the same exports. The legacy search controller is removed.

  Breaking changes:
  - `createSearchController` is the new controller. Its options keep `language`, `country`, `analytics`, `navigate`, `buildProductUrl`, `debounceMs`, `hitsPerPage` and `sections`; `search` is renamed `transport`. New optional options: `apiKey` (loads the business ranking and filterable attributes once per page), `config` (the merchant config when you already have it), `texts` (overrides of the default texts) and `initialSearchState`.
  - The `SearchControllerState` type is removed, and `SearchController` and `SearchControllerOptions` now describe the new controller.

  Migrating from the legacy controller, where `indexName` is the products index, e.g. `products_fr_be` (`searchIndexName('products', language, country)`):

  | Legacy                                                              | New                                                                                                                                                                                                  |
  | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `createSearchController({ search, ... })`                           | `createSearchController({ transport: search, ... })`                                                                                                                                                 |
  | `getState()` → `{ status, query, page, response, sections, error }` | `getSnapshot()` → `{ searchState, results, context }`: `results.status`, `searchState[indexName].query`, `searchState[indexName].page ?? 0`, `results.products`, `results.sections`, `results.error` |
  | `subscribe((state) => …)`                                           | `subscribe((snapshot) => …)`, called with each new snapshot                                                                                                                                          |
  | `setQuery(query)` (debounced)                                       | `setSearchState((state) => ({ ...state, [indexName]: { query } }))`, or `connectSearchBox(controller).refine(query)`                                                                                 |
  | `submit(query)` (immediate)                                         | `setSearchState(…)` then `search()`, or `connectSearchBox(controller).submit(query)`                                                                                                                 |
  | `setPage(page)`                                                     | `setSearchState((state) => ({ ...state, [indexName]: { ...state[indexName], page } }))`, or `connectPagination(controller).refine(page)`                                                             |
  | `observeResult(element, index)`                                     | `observeHit(element, index)`, or `connectHits(controller).observe(element, index)`                                                                                                                   |
  | `selectResult(index, options)`                                      | `selectHit(index, options)`, or `connectHits(controller).select(index, options)`                                                                                                                     |
  | `open()`, `close()`, `retry()`, `productUrl(hit)`, `dispose()`      | Unchanged                                                                                                                                                                                            |

  Any search state change other than the page resets the page to 0; a query change is sent after the debounce, any other change at once. The connectors also return ready-to-render hits (`display`: title, highlighted title parts, link, image, prices) and the default texts in the shopper's language; see the SDK README.

### Minor Changes

- 2738bc4: Publish the new search API on `@askdialog/dialog-sdk/search`: `createSearchController`, the `connectSearchBox`, `connectHits`, `connectStats`, `connectPagination` and `connectSections` connectors, their types, and the search texts, display, highlight, price and theme helpers. The root export, legacy `createSearchController` included, is unchanged.

## 2.20.1

### Patch Changes

- e5d0888: Mount the assistant with `data-locale` set to the language iso code (`fr` for `fr-FR`), as the Shopify theme extension does, so every widget version reads the same locale (DEC-3458).

## 2.20.0

### Minor Changes

- d0ab19d: Search controllers expose `close()`, the counterpart of `open()`: it cancels the pending debounced query and the in-flight request (a late response is ignored), emits impressions already qualified as `view_search_results`, stops observing result elements and resets the state to idle with an empty query, without sending a request. Call it when the shopper dismisses search instead of `setQuery('')`, which runs the empty-query search. The next `open()` runs the empty-query search again (DAT-1938).

## 2.19.0

### Minor Changes

- 4fb36cc: feat(sdk): search opened signal (DAT-1558)

  The search controller gets `open()`, which emits a new `DialogEvents.TRACK_OPENED_SEARCH` Dialog event carrying `userId`, `surface` and `search_type`, like the other search events. Call it when the search input gets focus; it fires on every focus, deduplication happens downstream.

  New: `Dialog.trackOpenedSearch(params)`, the optional `trackOpenedSearch` callback on `SearchControllerAnalytics` (existing custom adapters keep compiling), and the `OpenedSearchParams` / `OpenedSearchEventPayload` types. The React and Vue `DialogSearchBar` and the raw JavaScript demo (`packages/search-example`) call `open()` on input focus.

- ed29ef8: feat(sdk): empty-query search on open (DAT-1922)

  `open()` on the search controller now runs a products-only search with `query: ""` when no query was typed yet; its results land in the state with `query: ""`, which tells them apart from typed-query results. Queries no longer need two characters: one character searches after the usual debounce, and clearing the input runs the empty-query search again instead of resetting to `idle`. Impressions and clicks of the empty-query results are tracked like typed results, with `query_length: 0`. The React and Vue search bars therefore show the empty-query products as soon as the input gets focus.

- d282957: feat: title the empty-query products after the business ranking (DAT-1932)

  The SDK gets `client.getDialogConfig()`, which reads the widget dialog config; its `searchBusinessRanking` is the merchant's business ranking criterion (`best_sellers`, `newest`, `price_asc`, `price_desc`, absent when none). `useDialogSearch` in React and Vue reads it once per search bar and adds it to the state it returns, as `businessRanking` (typed `DialogSearchState`: the controller state plus that field); `DialogSearchResults` then titles the products shown before any query is typed "Best sellers", "New arrivals", "Low prices", "High prices", or "Our products" without a criterion, in every locale the bars support, with no change to the integration. Typed-query results keep the "Products" title.

- cb56853: New optional merchant callback `callbacks.getCart()`, through which the assistant reads the shopper's cart on storefronts it cannot read itself (e.g. headless). It resolves a `CartSnapshot` (exported) — `{ lines: { productId, variantId, quantity, unitPrice }[], totalAmount, currency }`, amounts in currency units, `totalAmount` after cart discounts and excluding shipping, ISO 4217 `currency` — or `null` when there is no cart. `Dialog.getCart()` forwards to it and `Dialog.canReadCart()` tells whether the callback was provided; without it existing integrations are unchanged. Being a read, it is not affected by `disableAddToCart`.

  ```ts
  new Dialog({
    apiKey,
    locale,
    currency,
    callbacks: {
      addToCart,
      getProduct,
      getCart: async () => ({
        lines: [
          { productId: "42", variantId: "4242", quantity: 2, unitPrice: 12.5 },
        ],
        totalAmount: 25,
        currency: "EUR",
      }),
    },
  });
  ```

### Patch Changes

- 4946a82: `createSearchController()` and `useDialogSearch` debounce keystrokes for 100 ms by default instead of 250 ms. Pass `debounceMs` to keep the previous delay.

## 2.18.1

### Patch Changes

- 038deb5: `createSearchController()` and `useDialogSearch` debounce keystrokes for 100 ms by default instead of 250 ms. Pass `debounceMs` to keep the previous delay.

## 2.18.0

### Minor Changes

- 06b954a: Article and page hits are the exported `SearchArticleHit` and `SearchPageHit`, Algolia's article and page records plus `url` (DAT-1465): `SearchControllerState.sections.articles` and `.pages` carry them. An article hit has `title`, `handle`, `tags`, `blog: { title, handle }`, `author: { name }`, `image`, `published_at`, `updated_at`, `body_html_safe` and `url`; a page hit has `title`, `handle`, `author`, `updated_at`, `body_html_safe` and `url`. Link them through `url`, as collections. `SearchHit` is deprecated: no index answers it any more.

## 2.17.0

### Minor Changes

- e297e91: The SDK exports `formatSearchPrice` and `formatSearchCompareAtPrice` (DAT-1285), the search card price and compare-at rule the React and Vue cards now share.
- 86ab252: Search takes an optional `buildProductUrl(hit)` (DAT-1332): React and Vue cards link to the hit's `url`, else to the builder's result, and have no link with neither. `controller.productUrl(hit)` gives that link, and `navigate` receives it.
- da430c9: Collection hits are the exported `SearchCollectionHit`, Algolia's collection record plus `url` (DAT-1404): `SearchControllerState.sections.collections` carries it, and the React and Vue search panels show the collection's `image` as its thumbnail again. Article and page hits keep `SearchHit`.

## 2.16.0

### Minor Changes

- a69388e: Search follows the lexical search contract (DAT-1212). Index names carry the shopper's ISO 3166-1 alpha-2 country instead of the currency (`searchIndexName('products', 'fr', 'BE')` gives `products_fr_be`), and `createSearchController` and the React/Vue `useDialogSearch` take `country` in place of `currency`. Product hits are the exported `SearchProductHit`, Algolia's Shopify record plus `url` and `currency`, with `objectID` the variant id and `id` the product id; collection, article and page hits keep `SearchHit`. View and select events send the hit's `id` as `product_id`, and impressions are deduplicated on it.
- 7f61dd5: Remove the search types left from the old contract (DAT-1216): `SearchPrice`, `SearchPriceRange` and `SearchHit.priceRange`. No index returns them; product prices are on `SearchProductHit`.

## 2.15.1

### Patch Changes

- 1a4b27b: The product passed to `openAssistantWithSuggestions` no longer requires a `handle`.

## 2.15.0

### Minor Changes

- 8e19f7b: Open the assistant on a list of suggested questions, optionally about a product, with `openAssistantWithSuggestions`. `getSuggestions` accepts an optional `limit` (1 to 5) to fetch more than the default 2 product questions:

  ```ts
  const { questions } = await client.getSuggestions(productId, { limit: 5 });
  client.openAssistantWithSuggestions({
    questions,
    product: { id: productId, title, handle, selectedVariantId },
  });
  ```

## 2.14.0

### Minor Changes

- 2d9052a: New optional constructor option `analyticsConsent` (type `'granted'`, omitted by default). When set, the SDK declares the analytics consent to the injected assistant (via `data-analytics-consent` on the mounted `#dialog-shopify-ai` div), which then sends analytics events from the first page view instead of waiting for a consent signal.

  Context: the assistant only sends analytics once it detects a consent signal (Google Consent Mode, TCF v2, OneTrust). A site with no cookie banner emits none, so add-to-cart and checkout events were never collected there. The option works like a Google Consent Mode `default` state: a refusal coming from a consent platform present on the page still turns analytics off for that visitor. Default behavior is unchanged: omit the option and analytics stays gated on detection.

  ```ts
  new Dialog({
    apiKey,
    locale,
    currency,
    analyticsConsent: "granted", // no cookie banner on this site
  });
  ```

### Patch Changes

- 680d462: fix(sdk): call the monolith directly for product questions (DEC-2698)

  `getSuggestions()` fetched `/ai/product-questions` on the core API Gateway, which has only relayed to the monolith since the route moved. It now calls `GET /public/product-page-questions` on `monolithApiUrl` — the same base as `dialog.search()` — with the `x-dialog-api-key` header, and `pagePath` is URL-encoded. `baseApiUrl` is removed from the config flavors: nothing in the SDK reaches the gateway anymore. The development flavor's `monolithApiUrl` is the staging custom domain (`https://api-staging.askdialog.ai`) instead of the raw execute-api URL.

## 2.13.0

### Minor Changes

- d9d4d8c: New optional merchant callback `callbacks.changeCartQuantity({ productId, variantId, quantity })`, called by the assistant when the shopper adjusts the quantity of a line it just added (`quantity` is the new absolute quantity of that line, never a delta). `Dialog.changeCartQuantity(input)` forwards to it and `Dialog.canChangeCartQuantity()` tells whether the callback was provided; without it the assistant keeps hiding its quantity stepper, so existing integrations are unchanged. Both respect `disableAddToCart`.

  ```ts
  new Dialog({
    apiKey,
    locale,
    currency,
    callbacks: {
      addToCart: async ({ productId, variantId, quantity }) => {
        /* add the line */
      },
      changeCartQuantity: async ({ productId, variantId, quantity }) => {
        /* set the line to `quantity` */
      },
      getProduct,
    },
  });
  ```

## 2.12.0

### Minor Changes

- 306f7ca: Include currency in search index names, e.g. `products_fr_usd`.

  Add required `currency` to Dialog and expose `client.currency`. The client retains its BCP-47 locale for assistant localization.

  Search controllers take `search`, `language` (ISO 639-1) and `currency` (ISO 4217). React/Vue `useDialogSearch` takes `client`, `language` and `currency`. Language and currency are required independently of the client locale. Apply them to product and additional-index queries and response matching.

  Separate request construction and result parsing from the controller. Invalidate previous responses as soon as new input arrives, including during the debounce delay.

## 2.11.0

### Minor Changes

- a4d2fb7: Add the optional `sections` option to `createSearchController`: extra indices (`collections`, …) searched in the same request as the products, on their first page, exposed under `state.sections` keyed by index. Pass a function to resolve the sections per request.

## 2.10.0

### Minor Changes

- ce9b5c7: feat!: Algolia-shaped public search — the index name carries the locale (DAT-412)

  The public search wire now mirrors Algolia's "search multiple indices" contract on `POST /public/search/lexical`. One breaking change across the SDK and both bindings:
  - **Request**: `{ requests: [{ indexName, query, page?, hitsPerPage? }] }`. The locale travels in the index name (`products_fr`, built with the new `searchIndexName(index, locale)` export) — `locale`, `countryCode` and the `queryId` resend leave the wire. Every entry is validated strictly server-side (unknown field → 400 `Unknown parameter`; unknown index or unserved locale → 404 `Index … does not exist`).
  - **Response**: `{ results: [{ index, hits, nbHits, page, nbPages, hitsPerPage, processingTimeMS, query, queryID }] }`. Hits are flat records — `objectID` (the Shopify GID) plus the card attributes (`title`, `url`, `handle`, `imageUrl`, `priceRange` with an optional `currencyCode`); the `SearchHit.product` wrapper, `id`, `score`, `compareAtPriceRange`, `inStock` and the `SearchProduct` type are gone. `queryID` is always returned, one per entry (`clickAnalytics` gating deferred).
  - **Transport**: `searchProducts` is renamed `searchLexical` (the route is `search/lexical`, our one deliberate divergence from Algolia, keeping room for a future AI search); `dialog.search()` passes the request through untouched (the `Dialog` instance keeps `countryCode` for its own price formatting only).
  - **Search controller**: requires `locale` (React/Vue `useDialogSearch` default it to the client's), searches `products_<locale>`, and exposes the products result entry as `state.response`. Each request — pagination included — is its own query: no `queryId` resend, the analytics `query_id` comes from the result's `queryID` and the DEC-2448 envelope gains the `index` it was served from (the Algolia Insights click tuple `(index, queryID, objectID, position)`).
  - **React/Vue DialogSearch**: results and product cards read the flat hits; `useDialogSearch` drops `countryCode`.

- d2935c9: New optional constructor option `product` (`{ id: string; variantId?: string }`) and instance methods `setCurrentProduct(productId, variantId?)` / `clearCurrentProduct()` to declare the product of the current page. The SDK writes it as `data-product-id` / `data-variant-id` on the mounted `#dialog-shopify-ai` div; the assistant runtime uses it as the conversation's product context for entry points that carry no product of their own (floating bookmark, resume surface, free-text questions), so answers stay grounded on the PDP under the shopper's eyes after page-to-page navigation (DEC-2618).

  Default behavior is unchanged: without the option the mount node carries no product keys and the assistant behaves as before.

  ```ts
  new Dialog({
    apiKey,
    locale,
    product: { id: "6980" }, // the PDP's product id, per the Dialog feed
  });
  // SPA navigation:
  client.setCurrentProduct("7001");
  client.clearCurrentProduct();
  ```

## 2.9.1

### Patch Changes

- 0296ecd: Search requests now send the locale as its bare ISO 639-1 language (`fr-FR` -> `fr`), whatever tag the caller holds. The search backend keys its indexes on the bare language, so a region-tagged locale no longer reaches the wire. Applies to every search path: `dialog.search()`, the search controller, and the standalone `searchProducts` transport. An unparsable locale is sent as-is.

## 2.9.0

### Minor Changes

- 33c44d3: feat(search): carry the storefront market on search requests and render market pricing

  `SearchRequest` gains optional `locale` (BCP 47) and `countryCode` (ISO 3166-1 alpha-2): the backend answers with localized product titles and the Shopify Market's prices. `createSearchController` accepts the same options and stamps them on every request; `dialog.search()` defaults them from the instance's `locale`/`countryCode`. `SearchProduct` gains an optional `compareAtPriceRange` (always in `priceRange`'s currency).

  React/Vue: `DialogSearchResults` (and the product card) accept an optional `locale` prop so prices format with the storefront's conventions instead of the browser's, and render the compare-at price struck through when it beats the displayed price. `useDialogSearch` accepts `locale`/`countryCode` and forwards them to the controller.

### Patch Changes

- 42c67c6: Add the optional `handle` field to `SearchProduct`, so Shopify storefronts can build `/products/{handle}` links when the indexed document carries no `url` (DEC-2543).

## 2.8.1

### Patch Changes

- bbf8642: Set `data-ot-ignore` on the assistant script BEFORE assigning `src`, so the `ignoreOneTrustAutoBlock` flag actually works.

  OneTrust's `OtAutoBlock.js` patches `document.createElement` and traps the `src` property setter of dynamically created scripts: the `hasAttribute("data-ot-ignore")` check runs synchronously at the moment `src` is assigned, and a blocked script is rewritten to `type="text/plain"` on the spot — never re-evaluated. The attribute was previously set one line after `src`, so it landed too late: the script ended up carrying `data-ot-ignore` in the DOM while already neutralized for visitors who declined cookies.

## 2.8.0

### Minor Changes

- 1bff0fd: New optional constructor flag `disableAddToCart` (type `boolean`, default `false`). When set, the SDK flags the injected assistant (via `data-disable-add-to-cart` on the mounted `#dialog-shopify-ai` div) so it hides the add-to-cart CTA on both product recommendation and conversational product cards, and `addToCart()` becomes a no-op — it never invokes the merchant `callbacks.addToCart` and emits no `TRACK_ADD_TO_CART` event, so a stale UI cannot add to the cart or pollute analytics. Product links and recommendation browsing are unaffected.

  Context: merchants with a B2B flow that hides purchasing actions for logged-in B2B shoppers (e.g. Tikamoon) needed a per-session way to disable Dialog add-to-cart. Default behavior is unchanged for existing clients: omit the flag (or set it to `false`) and the add-to-cart CTA and analytics behave exactly as before.

  ```ts
  new Dialog({
    apiKey,
    locale,
    disableAddToCart: true, // hide add-to-cart for this widget instance/session
  });
  ```

- 9e56f79: Add RTL support to the DialogProductBlock (PDP "Ask a question" widget). The block now resolves the text direction from the client locale (Arabic, Hebrew, Persian, Urdu) and sets `dir="rtl"` on its root, and its directional styles use logical properties (`text-align: start`, `padding-inline-end`, `inset-inline-end`) so the header, suggestion chips and input mirror correctly.

  The direction helpers (`isRtlLanguageCode`, `resolveTextDirection`) live in the SDK alongside the other localization utilities and are shared by the React and Vue packages.

### Patch Changes

- 3715e6d: Fix two issues in the DialogSearch storefront components (DEC-2455):
  - **Double navigation.** When `useDialogSearch` is given a `navigate` router adapter, selecting a result card ran both the adapter's client-side transition and the anchor's native navigation, causing a duplicate transition / full-page reload. `SearchController.selectResult` now takes an optional `{ navigate }` and returns `true` when the adapter handled navigation; the React card `preventDefault()`s in that case. Modified clicks (cmd/ctrl/shift/alt) and middle-clicks pass `{ navigate: false }` so they still open a new tab natively — attribution is recorded but the in-app adapter (which can't open a tab) is skipped. Without an adapter, `selectResult` returns `false` and native `<a href>` navigation proceeds unchanged.
  - **Price formatting crash.** A malformed `currencyCode` in untrusted catalog data made `Intl.NumberFormat` throw during render, which could take down the whole search results panel instead of dropping one price. `formatSearchPrice` now degrades to an empty string (no price shown) on a formatting error.

## 2.7.0

### Minor Changes

- 3bc99c2: Export the `searchProducts` transport so search-only integrations (Shopify theme-embed autocomplete) can call `POST /public/search` without instantiating `Dialog`, whose constructor loads the assistant runtime.

## 2.6.1

### Patch Changes

- e7eca26: fix(sdk): point the production flavor at the real prod monolith (DEC-2453)

  `monolithApiUrl` was baked to a raw execute-api gateway URL that answers 500 on every route; the production monolith is served on its custom domain `https://api.askdialog.ai` (the dashboard's `VITE_MONOLITH_API_URL`). `dialog.search()` in production was failing with a generic Internal Server Error.

## 2.6.0

### Minor Changes

- 4167926: feat(sdk): add the framework-agnostic search controller `createSearchController()` (DEC-2459)

  Stateful search behavior around the stateless `dialog.search()` transport, shared by all integrations (raw JavaScript, React, Vue, Shopify): debounce with immediate explicit submission (`setQuery`/`submit`), cancellation of the in-flight request, stale-response protection via a request generation id (a late response never replaces newer results, even when transport cancellation is ignored), pagination that resets on a new query (`setPage`), subscribable `idle`/`loading`/`success`/`empty`/`error` states (`subscribe`/`getState`), `retry` and `dispose`.

  The controller also owns the DEC-2448 attribution: viewport impressions through `observeResult(element, index)`, click attribution through `selectResult(index)` (forced impression + `select_search_result`) recorded before handing navigation to the optional `navigate` adapter, the zero-items `view_search_results` on a no-results state, and a `query_id` that stays stable while the query text is unchanged.

  New exports: `createSearchController`, `SearchStatus` and the `SearchController*` types. The raw JavaScript demo (`packages/search-example`) now runs entirely on the shared controller.

## 2.5.0

### Minor Changes

- d7b40cb: New optional constructor flag `ignoreOneTrustAutoBlock` (default `false`). When set, the SDK adds `data-ot-ignore` on the assistant script it injects, so OneTrust auto-blocking does not neutralize it for visitors who declined cookies.

  Context: a `data-ot-ignore` placed by the merchant on their own SDK `<script>` tag only covers that tag — OneTrust auto-blocking also intercepts dynamically injected scripts by domain, which left the assistant unavailable to visitors who refused consent. The assistant gates analytics on consent internally (nothing is sent without an explicit opt-in), so loading it is safe; exempting it from the CMP nonetheless remains the merchant's compliance decision, hence opt-in.

  ```ts
  new Dialog({
    apiKey,
    locale,
    ignoreOneTrustAutoBlock: true, // only for OneTrust auto-blocking setups
  });
  ```

## 2.4.0

### Minor Changes

- 98f000d: feat(sdk): expose enriched added-product data in add-to-cart surfaces (DEC-2336)

  `Dialog.addToCart` / `registerAddToCartEvent` now accept optional enriched fields describing the product actually added to cart — `productTitle`, `variantTitle`, `productUrl` — plus the PDP-context product under `pageProductId` / `pageVariantId`. The full input is forwarded to the merchant `callbacks.addToCart` and to the `TRACK_ADD_TO_CART` event, and the `userAddedToCart` assistant event payload type declares the same fields.

  This lets merchant analytics integrations (e.g. GA forwarding) track a Dialog-suggested product added from another product's PDP without resolving product data from the page context (which describes the visited PDP product, not the added one).

  All new fields are optional: existing integrations and older assistant versions keep working unchanged.

- 79f86f9: feat(sdk): add typed `dialog.search()` and make commerce callbacks optional (DEC-2447)

  New `dialog.search(request, options?)` method: a typed product search through the Nest public endpoint (`POST /public/search`). Stateless one-POST-per-call — no debounce, cache or retry; the caller owns cancellation through `options.signal`. Returns the Algolia-shaped envelope (`queryId`, `hits[].product` cards with title/image/priceRange/inStock, pagination) and throws a `DialogSearchError` carrying `status` and `code` on failure. New exports: `DialogSearchError` and the `SearchRequest`/`SearchResponse`/`SearchOptions` types.

  Commerce callbacks (`addToCart`, …) are now optional at construction, so search-only integrations can do `new Dialog({ apiKey, locale })` without wiring cart handlers; commerce entry points throw a descriptive error if invoked without them.

## 2.3.0

### Minor Changes

- 0a4f438: feat(sdk): merge `window.dialog` defensively and register installation audit metadata (DEC-2368)

  The constructor no longer overwrites `window.dialog` wholesale: fields owned by other installation paths (e.g. GTM's `setVariant`/`getVariant` and its pre-init `_queue`) are now preserved. `window.dialog.instance` and `window.dialog.version` keep working unchanged.

  The SDK also registers itself on the new shared audit surface `window.dialog.audit` (`methods` entry `{ method: 'sdk', version }`), so support can identify the installation path and version from the browser console. New exports: `registerDialogInstallation`, `addAuditCapability`, `exposeSdkOnWindowDialog` and the `DialogAudit*` types — the React/Vue wrappers use them to register their own entries.

## 2.2.0

### Minor Changes

- 78a5b40: `registerSubmitCheckoutEvent` now accepts an order-level payload: the order total (`orderValue`) plus optional `currency`, `transactionId` and `items[]`, sent once per completed order. This is what the dashboard's "Revenue generated" reads.

  The previous per-line signature (`{ productId, quantity, price }`) carried no order total, so revenue resolved to 0 for SDK-based integrations. It is now **deprecated but still accepted** — existing installs keep working after upgrading; migrate at your own pace.

  ```ts
  // preferred — once per order, with the total
  client.registerSubmitCheckoutEvent({
    orderValue: 59.98,
    currency: "EUR",
    transactionId: "ORDER-123",
    items: [{ productId, quantity, price, variantId }], // optional, attribution only
  });

  // still works (deprecated) — per line, no order total
  client.registerSubmitCheckoutEvent({
    productId,
    quantity,
    price,
    currency,
    variantId,
  });
  ```

  `registerAddToCartEvent` is unchanged.

## 2.1.0

### Minor Changes

- 597ad48: feat(sdk): add optional `countryCode` constructor parameter

  `Dialog` now accepts an optional `countryCode` (ISO 3166 alpha-2, e.g. `'FR'`, `'US'`). When provided it becomes the **effective region** and takes precedence over the region embedded in `locale`.

  Region resolution precedence:
  1. the explicit `countryCode` parameter (when a valid 2-letter code);
  2. the region embedded in `locale` (e.g. `en-US` → `US`);
  3. the region guessed from the language via `Intl.Locale.maximize()`.

  The effective region drives:
  - `data-country-code` — the price-formatting region;
  - `data-language` — the language display name, so `locale: 'en'` + `countryCode: 'GB'` resolves to `"British English"` (previously the variant only followed the locale).

  `data-shop-iso-code` is now always the **bare language subtag** (`fr`, `en`), never region-qualified. This keeps the assistant's `${language}-${countryCode}` price composition valid on every assistant version (fixing the `fr-FR-FR` class of crash) and preserves the backend's product-name translation lookup, which is keyed by a bare 2-letter locale.

  A bare language code with no explicit region keeps a generic language name (`'fr'` → `"French"`). The parameter is optional, so integrations that only pass `locale` keep their current behavior.

## 2.0.1

### Patch Changes

- fix(localization): derive language name from full locale so region variants are preserved. `getDetailedLocaleInfo` now names the language from `localeObj.baseName` (e.g. `en-GB` → "British English") instead of the bare language subtag.

## 2.0.0

### Major Changes

- ba085c0: feat(sdk)!: remove the SDK's own PostHog instance

  BREAKING CHANGE: the SDK no longer instantiates PostHog. It now only emits
  `TRACK_ADD_TO_CART` / `TRACK_SUBMIT_CHECKOUT` external events; the host app is
  responsible for capturing them (e.g. shopify-assistant's tracking bridge
  forwarding into its single PostHog instance). This removes the second PostHog
  instance that previously ran alongside the host app.

  Removed: the `Tracking` class export, the `TrackingEvents` enum, the `posthog-js`
  dependency, and the `posthogApiKey` config field.

  Migration: any consumer relying on the SDK to send add-to-cart / checkout events
  to PostHog on its own must now listen for the emitted events and forward them.
  Consumers without such a bridge will stop reporting these events.

## 2.0.0-beta.1

### Major Changes

- ba085c0: feat(sdk)!: remove the SDK's own PostHog instance

  BREAKING CHANGE: the SDK no longer instantiates PostHog. It now only emits
  `TRACK_ADD_TO_CART` / `TRACK_SUBMIT_CHECKOUT` external events; the host app is
  responsible for capturing them (e.g. shopify-assistant's tracking bridge
  forwarding into its single PostHog instance). This removes the second PostHog
  instance that previously ran alongside the host app.

  Removed: the `Tracking` class export, the `TrackingEvents` enum, the `posthog-js`
  dependency, and the `posthogApiKey` config field.

  Migration: any consumer relying on the SDK to send add-to-cart / checkout events
  to PostHog on its own must now listen for the emitted events and forward them.
  Consumers without such a bridge will stop reporting these events.

## 1.2.0-beta.0

### Minor Changes

- 8b8c1a9: feat(sdk): forward add-to-cart & checkout tracking to the host app

  `registerAddToCartEvent` and `registerSubmitCheckoutEvent` now also emit
  `TRACK_ADD_TO_CART` / `TRACK_SUBMIT_CHECKOUT` external events (via the
  `enableDialogAssistantEvent` CustomEvent) so a host app can capture them through
  its own PostHog instance, avoiding a second PostHog instance on the page. The
  SDK still tracks to its own PostHog for now — this is the additive first step;
  removing the SDK's PostHog instance is a follow-up breaking change.

  `EventsHandler` gains `notifyConsumerReady()` / `notifyConsumerGone()` and
  buffers tracking events until a consumer is ready, so events fired before the
  host listener attaches are flushed rather than lost. `Dialog.eventsHandler` is
  now exposed publicly so hosts can signal readiness.

## 1.1.0

### Minor Changes

- 354db6b: Add price field in the tracking (Add-to-cart & Checkout)

### Patch Changes

- 9200579: Setup changeset and monorepo

## 1.1.0-beta.3

### Minor Changes

- 354db6b: Add price field in the tracking (Add-to-cart & Checkout)

## 1.0.26-beta.2

### Patch Changes

- 9200579: Setup changeset and monorepo
