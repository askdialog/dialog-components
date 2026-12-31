# Dialog SDK

## Dialog

Dialog is an AI assistant designed to boost e-commerce sales by providing intelligent product recommendations and seamless customer interactions.

Visit our website: [Dialog AI Assistant](https://www.askdialog.com/)

## Description

Dialog SDK is a powerful TypeScript library that seamlessly integrates the Dialog AI assistant into your applications. It provides a comprehensive set of tools for managing assistant interactions, handling e-commerce operations like product fetching and cart management, and customizing the assistant's appearance to match your brand.

## Get started

### Prerequisites

Before using the Dialog SDK, you need:

- An active API Key, you can retrieve your api key in your [organization settings](https://app.askdialog.com/settings)

### Installation

```bash
npm install @askdialog/dialog-sdk
# or
pnpm add @askdialog/dialog-sdk
# or
yarn add @askdialog/dialog-sdk
```

You can also use our CDN link if you’re not using a package manager.

- Add the script to your project (replace X, Y, Z by versions)

```html
<script src="https://d2m6yt8rnm4dos.cloudfront.net/dialog-sdk.X.Y.Z.min.js"></script>
```
- The `DialogSDK` object will be available on the `window`. You can access all features as shown below:
```typescript

const client = new window.DialogSDK.Dialog({
    apiKey: 'YOUR_API_KEY',
    // ........
})
```

### Instantiate the client

```typescript
import { Dialog } from '@askdialog/dialog-sdk';

const client = new Dialog({
  apiKey: 'YOUR_API_KEY', // required
  locale: 'fr-FR', currency: 'EUR', // ISO 639-1 language
  currency: 'EUR', // required ISO 4217 currency
  countryCode: 'FR', // optional, ISO 3166 alpha-2
  callbacks: {
    addToCart: async ({
    productId,
    quantity,
    currency,
    variantId,
    price,
  }: {
    productId: string;
    quantity: number;
    currency?: string;
    variantId?: string;
    price?: string;
  }) => Promise<void>, // required
    getProduct: async (
        productId: string,
        variantId?: string
    ) => Promise<SimplifiedProduct>, // required
  },
});
```

The apiKey is required to authenticate with our API and interact with our assistant.
The locale specifies the language you want to use.

The optional `countryCode` (ISO 3166 alpha-2, e.g. `'FR'`, `'US'`) sets the region used to format prices (separators, symbol placement) and the language variant. It does not change the currency itself, which comes from each product. The effective region is resolved in this order:

1. the `countryCode` parameter, when provided;
2. the region embedded in `locale` (e.g. `'en-US'` → `US`);
3. the region guessed from the language (e.g. `'fr'` → `FR`).

The addToCart function is triggered when a user clicks the AddToCart button.
The getProduct function is used to display product information in the assistant.

`callbacks` is **optional**: a search-only integration can construct the client with just `apiKey` and `locale`. Only `getProduct()`, `addToCart()`, `changeCartQuantity()` and `getCart()` require their callback — they throw an explicit configuration error when it is absent; every other feature works without callbacks.

When the client is instantiated, it will automatically insert into the DOM the Dialog Assistant script, so you can interact with the assistant using `sendProductMessage` or `sendGenericMessage`. The heavy assistant UI loads on demand. Native Dialog event delivery starts in the SDK and can run without the assistant.

### Declaring the current product page

The assistant answers product questions with the product context of the page the shopper is on. Entry points that carry a product id (like `sendProductMessage`) set it themselves, but entry points that don't — the floating bookmark, the resume-conversation surface, free-text questions — need the SDK to know what PDP the shopper is looking at, especially after navigating from one product page to another.

Declare it at construction on product pages:

```ts
new Dialog({
  apiKey: 'YOUR_API_KEY',
  locale: 'fr-FR', currency: 'EUR',
  product: { id: 'PRODUCT_ID', variantId: 'VARIANT_ID' }, // variantId optional
});
```

On single-page storefronts, update it on client-side navigation:

```ts
client.setCurrentProduct('PRODUCT_ID');   // arrived on a PDP
client.clearCurrentProduct();             // left for a non-product page
```

Ids must match the product ids of your Dialog product feed. Without a declared product, questions asked from the bookmark after a page change reach the assistant without product context and are answered generically.

### Changing the language without a reload

The assistant uses the `locale` and `countryCode` given to the constructor until the next page load. On a headless storefront that switches language on the client side, call `setLocale` on the existing client once the language has changed:

```ts
client.setLocale('de', 'DE'); // countryCode is optional
```

- The assistant follows, along with the next `getSuggestions()` and `getDialogConfig()` calls and the `locale` of the assistant events. You can call it before the assistant script has loaded.
- The region is resolved again with the rules of [Instantiate the client](#instantiate-the-client). Without `countryCode`, the previous country is not kept: after `fr` / `FR`, `setLocale('de')` gives `DE`.
- An invalid locale is ignored with a console error, and the current language stays.
- Messages already in the conversation are not translated, and the assistant may go on in their language until the shopper writes in the new one.
- The React and Vue components do not re-render on this call. Remount them so that they load their questions and texts in the new language, for instance with the locale as key: `<DialogProductBlock key={locale} client={client} … />` (Vue: `:key="locale"`), changing the key after calling `setLocale`.
- Search controllers and hooks take their own `language` and `country`: update them separately.

### OneTrust auto-blocking

If your site uses OneTrust auto-blocking, it may neutralize the assistant script injected by the SDK (`type` rewritten to `text/plain`) for visitors who declined cookies — a `data-ot-ignore` on your own SDK `<script>` tag does not cover dynamically injected scripts. Two remedies, both merchant-side decisions:

- categorize the assistant CDN domain as strictly necessary in your OneTrust console, or
- pass the optional `ignoreOneTrustAutoBlock: true` constructor flag so the SDK adds `data-ot-ignore` on the script it injects.

Either is compliance-safe with regard to analytics: the assistant gates all analytics on consent internally and sends nothing without an explicit opt-in, unless you declared the consent yourself with `analyticsConsent` (inspect `window.dialog.audit.consent`).

### Disabling add-to-cart

Some sessions must hide purchasing actions — for example a B2B storefront that hides its own add-to-cart when a B2B customer is logged in. Pass the optional `disableAddToCart: true` constructor flag (type `boolean`, default `false`) to suppress Dialog add-to-cart for that widget instance/session:

```ts
new Dialog({
  apiKey: 'YOUR_API_KEY',
  locale: 'fr-FR', currency: 'EUR',
  disableAddToCart: true, // hide the add-to-cart CTA for this session
});
```

When set:

- the assistant hides/disables the add-to-cart CTA on both product recommendation cards and conversational product cards;
- `client.addToCart(...)` becomes a no-op — it never invokes your `callbacks.addToCart` and emits no `TRACK_ADD_TO_CART` event, so a stale UI cannot add to the cart or pollute analytics;
- product links and recommendation browsing are unaffected.

Omit the flag (or set it to `false`) to keep the default behavior — the add-to-cart CTA and analytics are unchanged.

### Reading the cart

The assistant reads the shopper's cart (lines, total, currency) to suggest products that go with it. On storefronts where it cannot read the cart itself — for example a headless storefront — pass the optional `callbacks.getCart`:

```ts
new Dialog({
  apiKey: 'YOUR_API_KEY',
  locale: 'fr-FR', currency: 'EUR',
  callbacks: {
    addToCart, getProduct,
    getCart: async (): Promise<CartSnapshot | null> => ({
      lines: [
        { productId: 'gid://shopify/Product/42', variantId: 'gid://shopify/ProductVariant/4242', quantity: 2, unitPrice: 12.5 },
      ],
      totalAmount: 25, // line items after cart discounts, excluding shipping
      currency: 'EUR', // ISO 4217
    }),
  },
});
```

- Amounts are in currency units (`12.5`, not cents); ids may be Shopify GIDs or raw ids, matching your product feed. Resolve `null` when the shopper has no cart.
- `client.canReadCart()` tells whether the callback was provided; `client.getCart()` resolves your snapshot, and rejects with a configuration error when the callback is absent.
- `getCart` is a read: `disableAddToCart` does not affect it.

Omit it to keep the default behavior.

### Getters

- apiKey
- theme
- userId
- locale

### Features

- Send a message with context

```typescript
 client.sendProductMessage({
    question: 'YOUR_QUESTION', // required
    productId: 'PRODUCT_ID', // required
    productTitle: 'PRODUCT_TITLE', // required
    answer: '', // Optional
    selectedVariantId?: 'CURRENT_VARIANT_ID', // Optional
 })
```

- Send message without context

```typescript
client.sendGenericMessage({
  question: 'YOUR_QUESTION', // required
});
```

- Open the assistant with suggested questions

The assistant opens on a list of questions the shopper can click. With a `product`, a clicked question is asked about that product.

```typescript
client.openAssistantWithSuggestions({
  questions: [{ question: 'YOUR_QUESTION' }], // required, e.g. suggestions.questions
  product: { // Optional
    id: 'PRODUCT_ID',
    title: 'PRODUCT_TITLE',
    handle: 'PRODUCT_HANDLE', // Optional
    selectedVariantId: 'CURRENT_VARIANT_ID', // Optional
  },
});
```

- Get locale information

```typescript 
const localizationInfos = await client.getLocalizationInformations();

/*
Example of expected result when locale: 'en'
{
  countryCode: "US",
  formatted: "en-US",
  language: "English",
  locale: "en"
}
*/
```

- Get suggestion questions

You can use this query to make your own integration and trigger `sendProductMessage` or `sendGenericMessage` on user click.

```typescript
const suggestions = await client.getSuggestions(productId);
// Up to 5 questions (default 2):
const moreSuggestions = await client.getSuggestions(productId, { limit: 5 });

/*
Example of expected result:
{
    "questions": [
        {
            "question": "What is the formula used in this repairing gel to soothe the skin after sun exposure?"
        },
        {
            "question": "How does this gel relieve sunburn and reduce pain?"
        },
        {
            "question": "What are the benefits for the skin after using this product following excessive exposure to UV rays?"
        }
    ],
    "assistantName": "Your expert",
    "inputPlaceholder": "Ask any question...",
    "description": "Ask any question about this product"
}
*/
```


- Search products

`client.search()` sends a multi-index request to the public search API. Build names with `searchIndexName(index, language, country)`: `<index>_<lang>_<country>`, e.g. `products_fr_be`. Supported indices: `products`, `collections`, `articles`, `pages`. Language must be a lowercase ISO 639-1 code (`fr`, `en`). Regional locales such as `fr-FR` are rejected. The country is the shopper's ISO 3166-1 alpha-2 code, lowercased in the index name.

The country is required and independent of language: `fr` with `CA` produces `products_fr_ca`. Product prices are in the base currency of the market that sells to that country. Names without a country suffix return 404.

```typescript
import { Dialog, DialogSearchError, searchIndexName } from '@askdialog/dialog-sdk';
import type { SearchResponse } from '@askdialog/dialog-sdk';

const client = new Dialog({ apiKey: 'YOUR_API_KEY', locale: 'fr-FR', currency: 'EUR' });

const response: SearchResponse = await client.search({
  requests: [
    {
      indexName: searchIndexName('products', 'fr', 'BE'), // "products_fr_be"
      query: 'shampoo',
      page: 0, // optional, zero-indexed (default 0)
      hitsPerPage: 20, // optional, 1-100 (default 20)
    },
  ],
});
// response.results[n]: { index, hits, nbHits, page, nbPages, hitsPerPage,
//                        processingTimeMS, query, queryID }
// A products hit is Algolia's Shopify record (`SearchProductHit`), plus `url`
// and `currency`: { objectID (variant id), id (product id), title?, handle?,
// url?, image?, variants_min_price?, price?, compare_at_price?, ...,
// default_purchase_option?, _display }
// `default_purchase_option` (`SearchDefaultPurchaseOption`) is the option the
// display price is for and the one to add to cart: `{ selling_plan_id?,
// category?, requires_selling_plan }`, `selling_plan_id` being the selling
// plan's GID and `category` one of `'SUBSCRIPTION' | 'PRE_ORDER' |
// 'TRY_BEFORE_YOU_BUY' | 'OTHER'`, both absent for a one-time purchase;
// `requires_selling_plan` is true when the product can only be bought with a
// plan. It is absent when the product offers no plan, the store does not sell with
// them, or they could not be read: add to cart without a plan, as before.
// Collection hits are `SearchCollectionHit`, Algolia's collection record:
// { objectID, title?, handle?, url?, body_html_safe?, image?, products_count?, ..., _display }
// Article hits are `SearchArticleHit`, Algolia's article record:
// { objectID, title?, handle?, tags, blog?: { title?, handle? }, author?: { name },
//   image?, published_at?, updated_at?, body_html_safe?, url?, _display }
// Page hits are `SearchPageHit`, Algolia's page record:
// { objectID, title?, handle?, author?, updated_at?, body_html_safe?, url?, _display }
// Every hit carries `_display` (`SearchHitDisplay`), what to display computed by
// the server: `{ image?, title, url }`, `image` being `{ url, shape }` with
// `shape` one of `'theme' | 'square' | 'rounded' | 'round'`; a product's (`SearchProductHitDisplay`)
// adds `price`, `compare_at_price?` (formatted in the market currency),
// `price_note?` (e.g. "Subscription" or "or 15,00 € by subscription") and
// `lines` (`{ position: 'above_title' | 'below_title', text }[]`). `url` is
// absolute, or relative to the storefront's locale root, e.g. `products/creme-lift`.
// The SDK and its components display what `_display` says only.
```

With the IIFE bundle the results are plain runtime JSON (same shape, no types):

```html
<script src="https://d2m6yt8rnm4dos.cloudfront.net/dialog-sdk.X.Y.Z.min.js"></script>
<script>
  const client = new window.DialogSDK.Dialog({ apiKey: 'YOUR_API_KEY', locale: 'fr-FR', currency: 'EUR' });
  client
    .search({ requests: [{ indexName: 'products_fr_be', query: 'shampoo' }] })
    .then((response) => console.log(response.results[0].hits));
</script>
```

A non-2xx answer rejects with `DialogSearchError` — stable `name`, HTTP `status` and `message` (e.g. `404 Index products_xx does not exist`, `400 Unknown parameter: foo`). Aborting rejects with the native `AbortError`, and network failures keep their native errors.

`client.search()` sends requests unchanged, without debounce, caching or automatic cancellation. Use the search controller below for interactive search.

- Search controller and connectors

The search API is built like InstantSearch: a search controller holds the state, and headless connectors read and change it and apply the display rules. A surface only binds DOM events to connector actions and renders. It is exported by the SDK root and by its `@askdialog/dialog-sdk/search` alias.

```typescript
import {
  connectHits,
  connectPagination,
  connectSearchBox,
  connectStats,
  createSearchController,
  Dialog,
} from '@askdialog/dialog-sdk';

const client = new Dialog({ apiKey: 'YOUR_API_KEY', locale: 'fr-FR', currency: 'EUR' });

const controller = createSearchController({
  transport: (request, options) => client.search(request, options),
  language: 'fr',
  country: 'BE', // shopper's country
  analytics: {
    surface: 'search_page',
    trackViewSearchResults: (params) => client.trackViewSearchResults(params),
    trackSelectSearchResult: (params) => client.trackSelectSearchResult(params),
    trackOpenedSearch: (params) => client.trackOpenedSearch(params),
  },
  apiKey: 'YOUR_API_KEY', // optional: loads the merchant config (business ranking, filterable attributes)
  storefrontRoot: window.Shopify?.routes?.root ?? '/', // optional: where relative `_display.url`s resolve
});

const searchBox = connectSearchBox(controller);
const hits = connectHits(controller);
const stats = connectStats(controller);
const pagination = connectPagination(controller);

input.onfocus = () => searchBox.open(); // search opened, empty-query search
input.oninput = () => searchBox.refine(input.value); // debounced
form.onsubmit = (event) => {
  event.preventDefault();
  searchBox.submit(input.value); // immediate
};

hits.subscribe(({ hits: productHits }) => {
  renderCards(productHits.map(({ display }) => display)).forEach((element, index) => {
    hits.observe(element, index); // viewport impression
    element.onclick = (event) => {
      if (hits.select(index)) event.preventDefault(); // attribution, then `navigate`
    };
  });
});
hits.observeEmpty(noResultsElement); // the no-results state, once rendered
stats.subscribe(({ text }) => (count.textContent = text)); // "12 résultats"
pagination.subscribe(({ visible, pages, currentPage }) => renderPages(visible, pages, currentPage));
nextButton.onclick = () => pagination.refine(pagination.getRenderState().currentPage + 1);

// On unmount.
[searchBox, hits, stats, pagination].forEach((connector) => connector.dispose());
controller.dispose();
```

**Controller.** `createSearchController(options)` takes:

| Option | Description |
|--------|-------------|
| `language`, `country` | The shopper's ISO 639-1 language and ISO 3166-1 alpha-2 country, e.g. `fr` and `BE` |
| `currency` | The ISO 4217 currency of the shopper's market, e.g. `EUR` (Shopify's `window.Shopify.currency.active`), which filter prices are written in; without it they show as bare amounts |
| `analytics` | `surface` and the `trackViewSearchResults`, `trackSelectSearchResult` and `trackOpenedSearch` callbacks; the controller batches and deduplicates impressions |
| `navigate` | Called with a product's URL after its selection is recorded; omit it to keep native link navigation |
| `storefrontRoot` | The path a relative `_display.url` resolves under, e.g. `/` or `/fr-fr/` (Shopify's `window.Shopify.routes.root`); default `/` |
| `buildProductUrl` | Deprecated and ignored: every hit's `_display.url` is its link |
| `debounceMs`, `hitsPerPage` | Delay before a query change is sent (default 100) and products per page (default 12) |
| `sections` | Indexes searched next to products (`[{ index: 'collections', hitsPerPage: 5 }]`, or a function resolved per request): `collections`, `articles`, `pages` and `query_suggestions` (5 hits unless `hitsPerPage` says otherwise). The empty query searches only `query_suggestions` |
| `mode` | `lexical` (default) or `ai`, fixed at creation. `ai` searches `/public/search/ai`: products only, no section, and no request for a query under 2 characters (the results stay idle) |
| `transport` | Replaces the mode's transport: a search function bound to its client (`client.search`), or a custom one |
| `facets` | `true` to count each filter value (default `false`). In `lexical` mode each products search then sends, next to its hits request and at the same time, a counts request to `/public/search/lexical/facets` with the same query and filters, for the attributes `connectDynamicWidgets` lists and `price`. The hits request is the same with the option on or off and renders without waiting for the counts, which fill `results.facets` and `results.facetsStats` when they answer. Counts are asked once per query, filters and counted attributes: a search that changes any of them aborts the hits and the counts on their way; one that changes none of them (a page change, a retry) sends the hits alone and lets counts on their way answer. A failed counts request leaves the hits and the uncounted values, and is not asked again until the query, filters or counted attributes change. While the merchant config loads (no `config` passed and none kept for the session), the first search sends its hits alone and its counts once the config settles: one counts request, not one for `price` then another. It counts the search config's attributes and `price`; when the search config fails to load, `price` alone. A failed dialog config does not change the counted attributes. The `ai` mode sends no counts |
| `facetsTransport` | Replaces the counts transport of `facets` (`SearchFacetsFunction`); without it, `apiKey` binds `searchLexicalFacets` |
| `apiKey` | Binds the mode's transport when `transport` is absent (one of the two is required), and loads the merchant config at the first `open()` or search, once per API key and language for all the page's controllers |
| `config` | The merchant config (`{ businessRanking?, searchConfig? }`) when the surface already has it; nothing is then loaded |
| `texts` | Overrides of the default texts |
| `initialSearchState` | The search state to start from |
| `initialVisitor` | Optional result of `prepareSearchVisitor(query)` for a direct link to lexical search results |
| `routing` | Keep the products entry's query, page and refinements in the URL (see **Routing**) |

**Direct links.** For a non-empty URL query, call `prepareSearchVisitor(query)` once before starting `loadMerchantConfig`. Pass the result as `initialVisitor` when creating the controller, even if URL filters require awaiting the config first. Call `controller.search()` as usual. A custom transport must forward the request options to the SDK. If you abandon the link before creating the controller, call `initialVisitor.cancel()`.

The 32 ms budget starts at preparation and covers only tracker startup and the initial identity check. Merchant config loading and network responses have independent timing. Empty queries skip the wait. A ready tracker needs no timer delay. Products and facet counts share the decision, including after a slow config. Missing the deadline keeps this query anonymous. Typing, paging, refinements and retries never start another wait. Replacing the query or disposing the controller cancels the pending search.

The client uses a BCP-47 `locale` such as `fr-FR` for assistant localization. Search controllers and React/Vue hooks require explicit `language` (ISO 639-1) and `country` (the shopper's ISO 3166-1 alpha-2 country), independently of the client locale.

For Shopify, use `window.Shopify.country` as the country. Controller options are fixed at creation; recreate the controller to change language or country.

Analytics send each product hit's `id` (the product id) as `product_id`; `navigate` receives `controller.productUrl(hit)`: the hit's `_display.url`, a relative one resolved under `storefrontRoot`.

**Dialog event catalogue.** Next to these callbacks, the controller pushes search's catalogue events onto `window.dialogDataLayer` (see `@askdialog/dialog-sdk/events`), with `feature: 'search'` and the component of its surface: `search_bar` for `autocomplete`, `search_page`, `ai_bar`. `open()` sends `dialog_component_open`. `dialog_product_list_view` reports, with `list_type: 'search_results'` and the result's `query_id`, the products whose element was half visible for one continuous second, each with its one-based rank as `index`; a result without hits reports `items: []` only once the element given to `observeEmptyState` (`hits.observeEmpty`) meets the same rule. By default, `selectHit` sends `dialog_product_click` with the product and its rank, at once, without counting it as seen. The legacy callbacks keep their payloads and behaviour (a selection still forces its impression, an empty result reports at once), with `catalogue_tracked: true` added so that a bridge translating them into catalogue events skips them. The retired `smart_discovery` surface sends no catalogue event and no `catalogue_tracked`.

For an add to cart, call `hits.select(index, { addToCart: true })` or `controller.selectHit(index, { addToCart: true })` to record the legacy selection without sending `dialog_product_click` or calling the configured `navigate` callback.

`controller.getSnapshot()` returns `{ searchState, results, context }`, the same object until the next change. `subscribe(listener)` calls the listener with each new snapshot and returns an unsubscribe function.

- `searchState`: what the shopper asks for, the only writable part. It has InstantSearch's `uiState` shape, keyed by index name:

  ```typescript
  { products_fr_be: { query: 'shampoo', page: 2 } } // zero-based page, absent means 0
  ```

  The products entry also takes InstantSearch's `refinementList` (`{ color: ['red', 'blue'] }`: OR within an attribute, AND across) and `range` (`{ price: '10:50' }`, bounds inclusive, either side empty), plus `filters`: raw `facetFilters` and `numericFilters` (`SearchFilters`) for what the other two cannot express, an exclusion, a mix of attributes in one OR group, a strict or exact bound. All three are sent as the products request's `facetFilters` and `numericFilters`, `filters` as they are; sections are never filtered. A `refinementList` attribute the search config does not declare as `keyword` or `boolean`, or a `range` one it does not declare as `number`, is dropped when the request is built.

  Change it with `setSearchState(updater)`, an object or a function of the previous state. Any change other than `page` resets the page to 0. A query change is sent after the debounce, any other change at once; `search()` sends a pending query now.
- `results`: read-only. `status` (`idle`, `loading`, `success`, `empty` or `error`), `products` (the products `SearchResult`, kept while the next one loads, cleared on error and on `close()`), `sections` and `error`. With `facets`, also `facets` (products per value of each counted attribute, `{ color: { Bleu: 12 } }`, an attribute's own filters set aside) and `facetsStats` (`{ price: { min, max } }`, the results' price bounds), from the last counts answered: kept while the next ones load, absent until then and when they fail. On the `ai` mode, also `filters` (the filters the products result applied, one block per `source`: `query_constructor` for those the engine read from the query, `user` for the shopper's) and `attributeLabels` (each filtered attribute's label).
- `context`: read-only. `mode`, `language`, `country`, `currency`, `businessRanking`, `filterableAttributes` (empty until the config loads, or when its loading fails; a loaded search config gains `price` as a `number` attribute, last, labelled `texts.filterFields.price`, so a range on price is sent; an attribute may carry `showInSearch: false`, the merchant hiding it from the search page) and `texts`: the default texts of the language (ar, cs, da, de, en, es, fr, it, ja, ko, nl, pl, pt; English otherwise) with the `texts` overrides applied.

`open()` emits the search opened signal on each focus and, with no query, runs the empty-query search. `close()` cancels requests, flushes the impressions already qualified and returns to idle with no query; the next `open()` runs the empty-query search again. `retry()` replays a failed request; `dispose()` cancels requests and removes subscribers and observers. `observeHit`, `observeEmptyState`, `selectHit` and `productUrl` are what connectors call. Create one controller per search surface.

**Routing.** With `routing: true`, the controller starts its products entry from the URL and writes it back with each request: `q`, `page` (1-indexed, absent on page 1), `f.<attribute>=<value>` once per `refinementList` value and `price=<min>:<max>` for the `price` range, keeping the other params and the hash. A query change replaces the history entry; any other change (filters, page) pushes one. Back and forward search the state they lead to, pushing nothing. A refinement on an attribute the search config does not declare with its type, and a malformed or reversed `price`, are ignored; with the config loaded rather than passed, the URL's refinements are kept until it arrives. Call `search()` to run the search the URL describes.

```typescript
const controller = createSearchController({ ...options, apiKey, routing: true });
controller.search(); // /search?q=chemise&f.color=Bleu&price=:50&page=2

// Another URL format, e.g. /search/chemise?colors=Bleu,Rouge
createSearchController({
  ...options,
  routing: {
    createURL: ({ routeState, location }) =>
      `/search/${encodeURIComponent(routeState.query)}?colors=${(routeState.refinementList?.color ?? []).join(',')}`,
    parseURL: ({ location }) => ({
      query: decodeURIComponent(location.pathname.split('/')[2] ?? ''),
      page: 0,
      refinementList: { color: new URLSearchParams(location.search).get('colors')?.split(',') ?? [] },
    }),
  },
});
```

`routeState` is `{ query, page, refinementList?, range? }` (`SearchRouteState`, zero-based `page`); `createURL` returns a URL absolute or relative to `location`. Outside a browser, `routing` does nothing.

**Draft.** `controller.createDraft()` returns a controller over a copy of the search state that shows the parent's results and context and sends no request, e.g. for a filters sheet: connectors work on it as on the controller, with the counts of the parent's last search. `commit()` applies its search state to the parent in one search; `discard()` drops it. Either ends the draft.

**Connectors.** `connectX(controller)`, plus `{ attribute }` for the refinement list (and an optional `limit`) and the range and `{ apiKey }` or `{ transport }` for the AI Overview, returns `getRenderState()`, `subscribe(listener)`, `dispose()` and its actions. The render state stays the same object while nothing it reads changes, so it fits React's `useSyncExternalStore` or a Vue `shallowRef`. Actions do nothing once disposed.

| Connector | Render state | Actions |
|-----------|--------------|---------|
| `connectSearchBox` | `query` (the input's value, pending input included), `status` | `refine(query)` (debounced), `submit(query?)` (now), `clear()`, `open()` (on focus), `close()` |
| `connectHits` | `hits` (`{ hit, display }[]`), `query` (the one the hits answer), `title` (the business ranking's on the empty query, else the products label) | `observe(element, index)`, `select(index, { navigate?, addToCart? })`: returns true when `navigate` ran; call `preventDefault()` then |
| `connectInfiniteHits` | `hits` (`{ hit, display }[]`, every page fetched so far in page order; on the `ai` mode, whose hits carry no `_display`, `display` is built from the record, typed `SearchAiProductHit`: title, image, price range, and its `url`, else `products/<handle>` under `storefrontRoot`), `nbHits` (the engine's total, kept while the next page loads), `isLastPage`, `isFirstPage` (false when the list starts on a later page, e.g. restored from a URL's `page`), `nbHitsBefore` / `nbHitsAfter` (the hits above the first and below the last fetched page), `loadingMore`, `loadingPrevious`, `failedMore` (the fetched pages stay). A search starting over at page 0 (new query, other refinements, retry of page 0) drops the fetched pages from its first frame; a page 0 loaded by `showPrevious` keeps them | `showMore()`: requests the next page, ignored while loading, on the last page or with a query pending; `showPrevious()`: requests the page above the first fetched one, ignored as `showMore()` is and on the first page; `retryMore()`: replays the page that failed |
| `connectStats` | `nbHits`, `text` (the count in the shopper's language) | — |
| `connectPagination` | `visible` (false while loading, with a query pending or with a single page), `currentPage` (zero-based), `nbPages`, `isFirstPage`, `isLastPage`, `pages`: the first, the last and the current ±2 as `{ type: 'page', page }`, with an `{ type: 'ellipsis' }` for each gap | `refine(page)`: ignored while hidden or out of range |
| `connectSections` | `collections`, `articles`, `pages` (only hits with a link): `{ hit, display }[]`, empty on the empty query | — |
| `connectQuerySuggestions` | `suggestions`: the `query_suggestions` section's hits (`{ objectID, query, popularity }`) as `{ hit, parts }[]`, in the order returned. `parts` is `hit.query` in runs `{ text, highlighted }`, the leading part matching the typed text `highlighted`, ignoring case and accents; nothing highlighted on the empty query, where the search returns the most popular when the merchant chose them | `applySuggestion(query)`: sets the query and searches it at once, without the debounce |
| `connectRefinementList(controller, { attribute, limit? })` | `attribute`, `label` (the search config's), `items`: the search config's values as `{ value, isRefined, count? }`. When `results.facets` holds the attribute (`facets` option), only the values with a result and the checked ones are offered, each with its `count` (0 for a checked value with none); otherwise every value, without `count`. Checked are the visitor's values in `refinementList`, else, on an AI result, the ones the engine detected in the query. With `limit`, folded: the first `limit` values offered and every checked one further down, in its place; all of them when the fold would hide fewer than 2. `isShowingMore`, `canToggleShowMore` (the fold hides values), `foldedCount` (how many, for `texts.seeMore(count)`) | `refine(value)`: checks or unchecks it in `refinementList`, starting from the values shown checked; unchecking the last detected value keeps the attribute as `[]`. `toggleShowMore()`: unfolds or folds again |
| `connectRange(controller, { attribute })` | `attribute`, `min` and `max` (the fields as typed, else the search state's bounds; empty for none), `minAboveMax`, `bounds` (`{ min, max }`, the results' bounds from `results.facetsStats`, e.g. as placeholders: `price` only, absent until answered) | `refine(min, max)`: writes the fields to `range`, an empty field removing its bound; a floor above the ceiling only shows the error |
| `connectCurrentRefinements` | `items`: one chip per filter group the products search sent, `{ attribute, label, value, text, detected, removable }`. `label` is the attribute's published label (`results.attributeLabels`, else the search config's), else the default one of the language; `value` the group's values alone (`≤ 30,00 €`, `Nike or Puma`); `text` the whole group in words (`Price up to €30.00`); prices are written in `currency`. On the `ai` mode, the groups the engine detected in the query come first, `detected` and read-only; then the shopper's from `filters`, `refinementList` and `range`, in the request's order. An exclusion or a group mixing attributes is read-only | `remove(chip)`: takes a removable chip of the current render state off the search state (its `filters` group, its `refinementList` attribute or its `range` bound); does nothing for any other chip |
| `connectClearRefinements` | `canRefine`: the products request sends a value or a bound the visitor picked | `refine()`: removes every `refinementList` and `range` in one change, keeping the query |
| `connectDynamicWidgets` | `attributesToRender`: the attributes to give a filter section, the `keyword` ones with values in the search config's order, then `price` when declared as a `number`; boolean, date and valueless ones, and any with `showInSearch: false`, are left out | — |

A hit's `display` is ready to render, from its `_display` and, for `titleParts`, its `_highlightResult`. A product's: `title`, `titleParts` (the title in runs `{ text, highlighted }`, `highlighted` on the parts the engine wrapped in `<em>` in `_highlightResult.title.value`, text unescaped; one plain run when the hit has no `_highlightResult` or its `matchLevel` is `none`; render each run as text, never `value` as HTML), `href` (`_display.url`, a relative one resolved under `storefrontRoot` and kept only on the storefront's origin; http(s) only), `image`, `price`, `compareAtPrice` (empty unless higher than the price), `lineAboveTitle` and `lineBelowTitle` (the first display line at each position). A section hit's: `title`, `titleParts`, `href` and `image`. `image` is `_display.image`, `{ url, shape }`: draw `url` in `shape`, `theme` with the surface's own corners, `square` with straight ones, `rounded` with rounded ones and `round` as a circle.

**Helpers.** The subpath also exports the shared UI helpers the connectors use, for a surface that formats in its own locale: `getSearchTexts(locale, overrides?)`, `formatSearchPrice(hit, locale)`, `formatSearchCompareAtPrice(hit, locale)`, `hitTitle`, `hitImage`, `hitHref(hit, root?)`, `resolveDisplayUrl(url, root?)`, `safeHref`, `navigableCollections`, `highlightedTitleParts(title, highlightResult)` and `resolveSearchPanelVariables(theme)`; plus `SearchStatus`, `DialogSearchError` and the types of the snapshot and the hits.

**AI transports.** `searchAi(apiKey, request, options?)` posts to `/public/search/ai` and `searchAiOverview(apiKey, request, options?)` to `/public/search/ai/overview` (the text and filter suggestions about an AI search's first page). Both send the request as is, extra fields included, with the API key header and `options.signal`; an HTTP error rejects with `DialogSearchError`, and past 30 s the request aborts and rejects with a `TimeoutError` `DOMException`.

**Conversational Search identity.** `searchAi` accepts an `AiSearchRequest` with an optional top-level `search_id` from the first call. The frontend supplies its `SearchTurn.id`: a UUID for a bar request or an opaque chat `messageId`. Every explicit request gets a new ID, even for repeated text. Reuse that same ID across pages, filters, sorts and retries. No initialization round trip is needed: the client already knows the ID used to correlate interactions. The SDK passes it unchanged; it never creates, remembers or infers one from the query text.

Each entry in `response.results` exposes `queryID` (the backend's fresh execution ID, used as `query_id` in catalogue events), optional `ranking_id` (the shared cached ranking) and an optional correlation echo of `search_id`. Only `ranking_id` may be shared across shoppers: `query_id` is fresh on every execution, including a cache hit. The backend preserves a supplied `search_id` for correlation, never generates one when absent, and never caches it or uses it as a cache key. The transport returns the response as received, without filling a missing ID. Older callers may omit `search_id`. Lexical search is unchanged.

Search result `PRODUCT_LIST_VIEW`, `PRODUCT_CLICK` and accepted `PRODUCT_ADD` events accept the client-owned `search_id` alongside `query_id` and optional `ranking_id`, including in product details and for an empty list (`items: []`). The caller keeps its original search ID with each result; it need not wait for a server-issued search ID. The search controller forwards optional ranking and echoed search IDs on its catalogue views and clicks; its legacy callbacks keep their existing payloads. These identifiers do not apply to recommendation, comparison, cross-sell or standalone product events. Widget and monolith adoption is handled separately in DEC-5776.

**AI Overview.** `connectAiOverview(controller, { apiKey })`, on an `ai` controller, requests the overview once page 0 answers, with its query, filters, hit count and first 3 object IDs, and keeps it while later pages load. Pass `{ transport }` instead of `apiKey` to send it your way, e.g. with the visitor's session added. A request is sent once per page and transport, whichever connector or search asks for it again; one no connector waits for any more is aborted. Render state: `status` (`idle` without an AI search, `loading` until page 0 and its overview answer, `success`, `error` when either fails), `text`, `suggestions` (`{ label, filters }[]`) and `attributeLabels`. `applySuggestion(suggestion)` replaces every filter of the search state with the suggestion's, in one search: a group picking values of one attribute goes to `refinementList` and inclusive bounds to `range` when the search config declares the attribute with that type, the rest to `filters`. It writes no URL; a surface syncing the search state to its URL decides whether to.

The raw JavaScript reference adapter, on this API, lives in [`packages/search-example`](../search-example).

- Handler for fetch product

The `getProduct` callback is called by the assistant to display product information. You must return an object matching the `SimplifiedProduct` interface.

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `productId` | `string` | Yes | The product identifier |
| `variantId` | `string` | No | The selected variant identifier |

**Return type: `SimplifiedProduct`**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | `string` | Yes | Product identifier |
| `title` | `string` | Yes | Product name |
| `handle` | `string` | Yes | URL-friendly product slug |
| `totalInventory` | `number` | Yes | Total available stock across all variants |
| `variants` | `SimplifiedProductVariant[]` | Yes | List of product variants (see below) |
| `descriptionHtml` | `string` | No | Product description in HTML |
| `url` | `string` | No | Product page URL |
| `featuredImage` | `{ url?: string } \| null` | No | Main product image |
| `options` | `SimplifiedProductOption[]` | No | Product options (size, color, etc.) |

**Variant: `SimplifiedProductVariant`**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | `string` | Yes | Variant identifier |
| `price` | `string` | Yes | Variant price (e.g. `"29.99"`) |
| `currencyCode` | `string` | Yes | ISO 4217 currency code (e.g. `"EUR"`, `"USD"`) |
| `displayName` | `string` | No | Variant display name |
| `inventoryQuantity` | `number` | No | Available stock for this variant |
| `compareAtPrice` | `string \| null` | No | Original price before discount |
| `url` | `string` | No | Variant-specific page URL |
| `selectedOptions` | `{ name: string; value: string }[]` | No | Option values for this variant (e.g. `[{ name: "Size", value: "M" }]`) |
| `image` | `{ url?: string } \| null` | No | Variant-specific image |

**Option: `SimplifiedProductOption`** *(optional)*

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | `string` | Yes | Option identifier |
| `name` | `string` | Yes | Option name (e.g. `"Size"`, `"Color"`) |
| `position` | `number` | Yes | Display order |
| `values` | `string[]` | Yes | Available values (e.g. `["S", "M", "L"]`) |

**Example:**

```typescript
const client = new Dialog({
    ...,
    callbacks: {
        getProduct: async (
            productId: string,
            variantId?: string,
        ): Promise<SimplifiedProduct> => {
            const response = await fetch(`https://your-api.com/products/${productId}`);
            const data = await response.json();

            return {
                id: data.id,
                title: data.name,
                handle: data.slug,
                totalInventory: data.stock,
                featuredImage: { url: data.imageUrl },
                variants: data.variants.map((v: any) => ({
                    id: v.id,
                    price: v.price.toString(),
                    currencyCode: 'EUR',
                    displayName: v.name,
                    inventoryQuantity: v.stock,
                    compareAtPrice: v.originalPrice?.toString() ?? null,
                    selectedOptions: v.options,
                    image: v.imageUrl ? { url: v.imageUrl } : null,
                })),
                options: data.options?.map((o: any) => ({
                    id: o.id,
                    name: o.name,
                    position: o.position,
                    values: o.values,
                })),
            };
        },
    },
});
```

- Handler for add to cart

```typescript
const client = new Dialog({
    ...,
    callbacks: {
        addToCart: ({
            productId,
            quantity,
            variantId,
            currency,
            sellingPlanId
        }: {
            productId: string;
            quantity: number;
            currency?: string;
            variantId?: string;
            // Selling plan (subscription or pre-order) the shopper chose;
            // absent for a one-time purchase.
            sellingPlanId?: string;
        }): Promise<void> => {
            // Call your api to trigger addToCart
            const response = await fetch('....');

            // Trigger other stuff like confirmation modal
            return;
        }
    },
});
```


### Theming (Still in construction)

We are currently working on the theming part so you may find some issues. Contact us if you need more customization.


⚠️ Title, description and content properties are used only to theme the Vue component for the moment.

```typescript
const client = new Dialog({
  ...,
  theme: {
    backgroundColor?: string;
    primaryColor?: string;
    ctaTextColor?: string;
    ctaBorderType?: 'straight' | 'rounded';
    capitalizeCtas?: boolean;
    fontFamily?: string;
    highlightProductName?: boolean;
    title?: { // Used in Vue component only
        fontSize?: string;
        color?: string;
    }
    description?: { // Used in Vue component only
        fontSize?: string;
        color?: string;
    }
    content?: { // Used in Vue component only
        fontSize?: string;
        color?: string;
    }
  }
});
```

### Tracking

The assistant tracks its own interactions. Use `client.track(name, params)` for storefront commerce events from your site.

```ts
import { Dialog } from '@askdialog/dialog-sdk';

const client = new Dialog({ apiKey: 'YOUR_API_KEY', locale: 'en-US', currency: 'USD' });

// Pass the shopper's choice when it becomes known and whenever it changes.
client.consent(true);

// Call when the shopper adds an item to the cart.
client.track('add_to_cart', {
  currency: 'USD',
  value: 29.99,
  items: [{ item_id: 'SKU-1', price: 29.99, quantity: 1 }],
});
```

`new Dialog(...)` starts the storefront tracker. Use `client.consent()` to update the consent shared with the npm and script APIs. For delayed decisions, pass the original observation time as `client.consent(granted, { observedAt })` in epoch milliseconds. The deprecated `analyticsConsent: 'granted'` option provides an initial default only. Keep it if the assistant relies on it for its own consent. Shopify storefronts exposing `window.Shopify` must also allow analytics through Customer Privacy. Pass `pageViews: false` to the constructor if another integration already sends page views.

When the Shopify app embed has rendered with the same API key, both `createDialog` and `new Dialog` leave automatic page views and commerce to the pixel by default, even before the app script starts. Explicit tracking choices still apply. If your script runs before the embed markup exists, use `createDialog({ apiKey, platform: 'shopify' })` from the first call. The SDK cannot infer a Dialog installation from `window.Shopify` alone or undo events already sent.

While consent is unknown, the native tracker and the legacy SDK callbacks for Search, cart and checkout each retain their first 50 eligible events in page memory. With a compatible tracker, callbacks require both consent and a ready widget. A refusal clears pending tracking callbacks and suppresses further tracking callbacks until a new grant. Assistant commands stay available. Detaching a widget after a grant only pauses callback delivery. An older tracker without consent notifications retains its original widget readiness behavior.

Replace `registerAddToCartEvent()` with `track('add_to_cart', params)` and `registerSubmitCheckoutEvent()` with `track('purchase', params)` once per completed order. For purchases, map `orderValue` to `value` and `transactionId` to `transaction_id`. In both events, map `productId` to `items[].item_id` and `variantId` to `items[].item_variant`.

See the [SDK tracking guide](https://docs.askdialog.com/tracking/sdk-custom/) for assistant tracking.

#### Impressions

`createImpressionTracker` measures views of any list of elements with the Dialog rule: an item counts once it is at least 50 % visible for 1 continuous second, once per item until `reset()`. The rule is the same for every Dialog view and takes no option; `idleFlushMs` and `maxItemsPerBatch` only tune the sending. Counted item ids go out in batches: after 1.5 s without a new impression, at 100 items, on `flush()`, `reset()`, `disconnect()` and on the `pagehide` event. A page restored from the back/forward cache counts its items again. Import it from `@askdialog/dialog-sdk/impressions` to load it alone, with no dependency.

```typescript
import { createImpressionTracker } from '@askdialog/dialog-sdk/impressions';

const impressions = createImpressionTracker({
    onImpressions: (itemIds) => send(itemIds), // {string[]} - in the order they qualified
});
impressions.observe(element, 'item-id'); // once per rendered element
impressions.record('item-id'); // count an item now, e.g. on click
impressions.reset(); // a new context: unwatches every element and counts every item again; observe the elements of the new context
impressions.disconnect(); // sends the pending batch and stops
```

The search controller tracks its result views with it.

#### Dialog events

`@askdialog/dialog-sdk/events` declares Dialog's own storefront events once, and loads nothing else. Each event has its own file under `src/events/definitions/`: its name constant (`FLOW_STEP_VIEW`) and its properties type (`FlowStepViewProperties`). `trackDialogEvent(event, properties)` is the one call for every UI event and checks the properties at compile time: a missing property or a value outside its list does not compile. An unknown property does not compile in an object literal passed directly; a variable whose type is structurally compatible may carry extra keys, which are sent as they are. It pushes `{ ...properties, event }` onto `window.dialogDataLayer`. The browser skips the reserved diagnostic name and leaves UI event properties unchanged.

The emitter passes `feature` and `component` on every UI event, plus the event's own properties. The SDK's `client.track()` also puts `dialog_*` events on this layer. The widget reads these event objects and adds `locale`, `country_code` and, on a product page, `page_product_id`. It hands the enriched event to the storefront tracker (`@askdialog/tracker`), which sends it to the storefront collector with `source: 'sdk'`. Each value list is a constant with a type of the same name (`DialogEventFeature.GuidedFlow`, of type `DialogEventFeature`).

```ts
import {
    DialogEventComponent,
    DialogEventFeature,
    FLOW_STEP_VIEW,
    DialogEventStepType,
    trackDialogEvent,
} from '@askdialog/dialog-sdk/events';

trackDialogEvent(FLOW_STEP_VIEW, {
    feature: DialogEventFeature.GuidedFlow,
    component: DialogEventComponent.Modal,
    flow_id: flow.id,
    flow_run_id: qualificationId, // the server's qualification_id
    step_type: DialogEventStepType.Photo,
    step_number: 2,               // 1-based
});
```

| Family | Constants | Own properties |
|---|---|---|
| Components | `COMPONENT_VIEW`¹ | |
| | `COMPONENT_OPEN` | `link_type`, `link_content` when opened by a Dialog link |
| Product questions | `PRODUCT_QUESTION_VIEW`¹, `PRODUCT_QUESTION_CLICK` | `product_question_id`, `position`, `question_list_id` |
| Message | `MESSAGE_SUBMIT` | `message_id`, `input_method`, `attachment_type`, `product_question_id` for a product question, optional pair `suggestion_type` and `suggestion_position` for `suggested_question` |
| Products | `PRODUCT_LIST_VIEW`¹, `PRODUCT_CLICK`, `PRODUCT_ADD` | `items` (`item_id`, `index`), and for a product from a list `list_type` with `message_id` (recommendation, comparison) or `query_id` with optional `ranking_id` and `search_id` (search results), `flow_id` |
| Flow | `FLOW_START`, `FLOW_COMPLETE` | `flow_id`, `flow_run_id` |
| | `FLOW_STEP_VIEW`¹, `FLOW_STEP_START`, `FLOW_STEP_SKIP` | `flow_id`, `flow_run_id`, `step_type`, `step_number` |
| | `FLOW_STEP_COMPLETE` | same, plus `message_id` when a message answers the step |
| Handoff | `HANDOFF_VIEW`¹, `HANDOFF_CLICK`, `HANDOFF_COMPLETE` | `handoff_type`, `provider`, `message_id` |
| | `HANDOFF_FAIL` | same, plus `fail_reason` |
| Tracker diagnostic | `CONSENT_QUEUE_FILL` | `dropped_count` |

The tracker reserves `dialog_consent_queue_fill` for one native report after grant when the pending queue reached 50 eligible events. Its occurrence time is the time of the 50th event. The count includes only subsequent drops from this queue and can be zero. The tracker sends the store origin and host without a visitor ID, session ID or shopper content. The collector adds the usual reception time, user agent, truncated IP address and, when supplied, the store API key and resolved organization slug. Refusal discards it. It bypasses `trackDialogEvent`, the UI layer and PostHog, so it cannot measure overflow in separate legacy queues.

¹ A view counts once the element is at least half visible for one continuous second: track it with `createImpressionTracker` from `@askdialog/dialog-sdk/impressions`.

For `dialog_message_submit` with `input_method=suggested_question`, send both fields together when the shopper picks a question from a list. Use `suggestion_type=starter` for a merchant-configured starter question or `suggestion_type=ai` for an assistant-generated suggestion. Count `suggestion_position` from 1 in the order shown to the shopper. Omit the question text.

Value lists: `DialogEventFeature`, `DialogEventComponent`, `DialogEventLinkType`, `DialogEventInputMethod`, `DialogEventSuggestionType`, `DialogEventAttachmentType`, `DialogEventListType`, `DialogEventStepType`, `DialogEventHandoffType`, `DialogEventFailReason`. Shared property groups: `FlowProperties`, `FlowStepProperties`, `ProductQuestionProperties`, `ProductListProperties`, `HandoffProperties`.

**Legacy.** `PRODUCT_QUESTION_VIEWED` (`dialog_product_question_viewed`) and `PRODUCT_QUESTION_CLICKED` (`dialog_product_question_clicked`) are deprecated, replaced by `PRODUCT_QUESTION_VIEW` and `PRODUCT_QUESTION_CLICK`: they are still accepted, with any properties. A surface that emits both for the same action sets `catalogue_tracked: true` on the legacy copy. The widget strips the marker before PostHog capture and skips translation of that copy. The catalogue event goes to the collector through the tracker.

#### Listen for Assistant Events

The SDK provides real-time event listening for user interactions with the Dialog assistant.

```typescript
// Basic event listener setup
const unsubscribe = client.onAssistantEvent((event) => {
  console.log('Event type:', event.type);
  console.log('Event payload:', event.payload);
});

// Clean up the event listener when needed
unsubscribe();
```

#### Event Structure

All events follow this structure:

```typescript
interface AssistantEvent {
  type: string;
  payload: {
    // Common fields (included in all events)
    date: string;        // ISO timestamp
    locale: string;      // BCP-47 locale
    currency: string;    // Current currency
    url: string;         // Current page URL
    userId?: string;     // User ID if available
    
    // Event-specific fields
    productId?: string;  // When interacting with products
    variantId?: string;  // When interacting with variants
  }
}
```

#### Available Event Types

- **userOpenedAssistant** - User opened the assistant interface
- **userClosedAssistant** - User closed the assistant interface  
- **userSentMessage** - User sent a message to the assistant
- **userClickedOnProductCard** - User clicked on a product card for more details
- **userOpenedRecommendation** - User clicked on a product recommendation
- **userAddedToCart** - User added a product to cart via the assistant
- **userSendPositiveFeedback** - User gave positive feedback on AI response
- **userSendNegativeFeedback** - User gave negative feedback on AI response

#### Example Usage

```typescript
client.onAssistantEvent((event) => {
  switch (event.type) {
    case 'userAddedToCart':
      // Track conversion in your analytics
      analytics.track('assistant_conversion', {
        productId: event.payload.productId,
        timestamp: event.payload.date
      });
      break;
      
    case 'userSendNegativeFeedback':
      // Log for improvement analysis
      console.log('Negative feedback at:', event.payload.url);
      break;
  }
});
```

### Dialog event bridge (internal rollout)

Both `createDialog(options)` and `new Dialog(options)` start native delivery
after tracker initialization. The first compatible client owns the page.
Subsequent clients with the same API key reuse the bridge. A different key,
an unsupported tracker or a widget with a legacy listener keeps its existing
path. Standalone `tracker.js` still processes tag commands independently.

The compatible storefront widget can start first. After tracker initialization,
before exposing `window.DialogTracking`, it calls the same idempotent entry point.
Pass the market reader at startup because existing layer entries are read
synchronously. Explicit locale, country and page product on each entry take
precedence. Attach the reader on every mount, including when another client
already owns the bridge.
Authorized callbacks wait for a PostHog receiver without a cap. Only an internal
loader guaranteed to have no such receiver may choose `"native-only"` at first
activation, before creating any SDK clients.

```ts
function connectReceiver(apiKey: string) {
  const bridge = startDialogEventBridge(apiKey, "with-posthog", readCurrentMarket);
  if (!bridge) return connectLegacyReceiver();

  const detachContext = bridge.attachContext(readCurrentMarket);
  // After the SDK CustomEvent listener and PostHog identity are both ready
  const detachReceiver = bridge.attachPostHog((name, properties, occurrence) => {
    const { catalogue_tracked, ...payload } = properties;
    capture(name, payload, occurrence);
  });
  return () => {
    detachReceiver();
    detachContext();
  };
}
```

Use `occurrence` on both the callback and the SDK event's `detail` for the
original epoch milliseconds (`time`), `url`, `locale`, `country_code` and
`page_product_id`. Detach before removing the listener, reattach on grant and
detach both on unmount. Refusal discards pending callbacks.

**Release order and rollback**

1. Publish the passive SDK and tracker from [#275](https://github.com/askdialog/dialog-components/pull/275) separately.
   Pin those stable versions and deploy the [compatible widget](https://github.com/askdialog/dialog-ecom/pull/10082)
   using `getDialogEventBridge(apiKey)` in production first. Calling `startDialogEventBridge` here would already activate delivery.
2. At activation, switch the widget's storefront lookup to the call above.
   Verify both load orders and simultaneous starts on staging before releasing
   the active SDK. A passive widget that mounted first keeps its own queue.
3. To roll back, restore the passive SDK and the compatible widget with its
   passive lookup. Verify on fresh pages. Existing tabs retain their owner,
   pinned SDK installs keep their version and previously sent events remain sent.
   Leave the compatible receiver available for clients still on the active SDK.
