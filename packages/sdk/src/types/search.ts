/* eslint-disable max-lines */
import type { AiSearchResultFields } from "./aiSearch";
import type {
  SearchHitDisplay,
  SearchProductHitDisplay,
} from "./searchDisplay";
import type { SearchFilters } from "./searchFilters";

/** Supported indices before adding language and country. */
export const SEARCH_INDICES = [
  "products",
  "collections",
  "articles",
  "pages",
  "query_suggestions",
] as const;

export type SearchIndex = (typeof SEARCH_INDICES)[number];

/** The shopper's order of the products, by the price the card shows; absent means relevance. Lexical mode only. */
export const SEARCH_SORTS = ["relevance", "price_asc", "price_desc"] as const;

export type SearchSort = (typeof SEARCH_SORTS)[number];

export interface SearchQuery extends Partial<SearchFilters> {
  /**
   * `<index>_<lang>_<country>`, e.g. `products_fr_be`.
   * Use the same language and lowercase ISO 3166-1 alpha-2 country for every entry.
   * Unsupported index names return 404.
   */
  indexName: string;
  /** At least two code points after server-side trimming. */
  query: string;
  /** Zero-based page; server default: 0. */
  page?: number;
  /** Page size from 1 to 100; server default: 20. */
  hitsPerPage?: number;
  /** On a products entry of the lexical route only; server default: `relevance`. */
  sort?: SearchSort;
}

export interface SearchRequest {
  requests: SearchQuery[];
}

export interface SearchOptions {
  /** Lexical results and counts only. A null or mismatched visitor omits the visitor header. */
  requestContext?: { readonly visitorId: string | null };
  /** Passed to fetch; cancellation rejects with `AbortError`. */
  signal?: AbortSignal;
}

/** Algolia's `_highlightResult` on a lexical hit. */
export interface SearchHighlightResult {
  title: {
    /** The title with each matched part wrapped in `<em>…</em>`, the rest HTML-escaped. */
    value: string;
    matchLevel: "none" | "partial" | "full";
    matchedWords: string[];
    fullyHighlighted: boolean;
  };
}

/** Algolia's collection record, plus `url`. */
export interface SearchCollectionHit {
  /** Collection id, the last segment of the Shopify GID. */
  objectID: string;
  title?: string;
  handle?: string;
  url?: string;
  body_html?: string;
  body_html_safe?: string;
  image?: string;
  products_count?: number;
  template_suffix?: string;
  updated_at?: string;
  /** The title's parts the query matched; absent on hits without a lexical match. */
  _highlightResult?: SearchHighlightResult;
  /** What to display, computed by the server; the SDK displays nothing from the raw record. */
  _display: SearchHitDisplay;
}

/** Algolia's article record, plus `url`. */
export interface SearchArticleHit {
  /** Article id, the last segment of the Shopify GID. */
  objectID: string;
  title?: string;
  handle?: string;
  tags: string[];
  blog?: {
    title?: string;
    handle?: string;
  };
  author?: {
    name: string;
  };
  image?: string;
  published_at?: string;
  updated_at?: string;
  body_html_safe?: string;
  url?: string;
  /** The title's parts the query matched; absent on hits without a lexical match. */
  _highlightResult?: SearchHighlightResult;
  /** What to display, computed by the server; the SDK displays nothing from the raw record. */
  _display: SearchHitDisplay;
}

/** Algolia's page record, plus `url`. */
export interface SearchPageHit {
  /** Page id, the last segment of the Shopify GID. */
  objectID: string;
  title?: string;
  handle?: string;
  author?: string;
  updated_at?: string;
  body_html_safe?: string;
  url?: string;
  /** The title's parts the query matched; absent on hits without a lexical match. */
  _highlightResult?: SearchHighlightResult;
  /** What to display, computed by the server; the SDK displays nothing from the raw record. */
  _display: SearchHitDisplay;
}

/** @deprecated No index answers it: article hits are `SearchArticleHit`, page hits `SearchPageHit`. */
export interface SearchHit {
  objectID: string;
  title?: string;
  url?: string;
  handle?: string;
  imageUrl?: string;
}

/**
 * A product hit: Algolia's Shopify record, plus `url` and `currency`.
 * Prices are numbers in the base currency of the shopper's market (`currency`);
 * a price the market lacks is absent.
 */
/** An amount and its ISO 4217 currency, as AI search records give prices. */
export interface SearchAiMoney {
  amount?: string | number;
  currencyCode?: string;
}

/**
 * A hit of the AI search route: a product record with no `_display`. The
 * results type its hits as `SearchProductHit`; read them as this type.
 */
export interface SearchAiProductHit {
  objectID: string;
  title?: string;
  handle?: string;
  url?: string;
  imageUrl?: string;
  priceRange?: { min?: SearchAiMoney; max?: SearchAiMoney };
}

/** Shopify's selling plan categories. */
export type SearchSellingPlanCategory =
  | "SUBSCRIPTION"
  | "PRE_ORDER"
  | "TRY_BEFORE_YOU_BUY"
  | "OTHER";

/**
 * How a product is bought by default. `selling_plan_id` and `category` are
 * absent for a one-time purchase.
 */
export interface SearchDefaultPurchaseOption {
  /** The selling plan's GID, the one the cart is sent. */
  selling_plan_id?: string;
  category?: SearchSellingPlanCategory;
  /** True when Shopify takes the product only with a selling plan. */
  requires_selling_plan: boolean;
}

export interface SearchProductHit {
  /** Variant id, the last segment of the Shopify GID. */
  objectID: string;
  /** Product id, a number when numeric. */
  id: number | string;
  title?: string;
  handle?: string;
  url?: string;
  variant_title?: string;
  position?: number;
  image?: string;
  product_image?: string;
  body_html_safe?: string;
  vendor?: string;
  product_type?: string;
  tags: string[];
  sku?: string;
  barcode?: string;
  option1?: string;
  option2?: string;
  option3?: string;
  /** Lowercase option name to selected value. */
  options: Record<string, string>;
  option_names: string[];
  price?: number;
  compare_at_price?: number;
  variants_min_price?: number;
  variants_max_price?: number;
  variants_compare_at_price_min?: number;
  variants_compare_at_price_max?: number;
  /** ISO 4217 base currency of the shopper's market. */
  currency?: string;
  variants_count?: number;
  inventory_quantity?: number;
  inventory_available: boolean;
  created_at?: string;
  updated_at?: string;
  published_at?: string;
  /**
   * The option `_display.price` is the price of, and the one to add to cart.
   * Absent when the product offers no selling plan, the store does not sell
   * with them, or they could not be read: add to cart without a plan.
   */
  default_purchase_option?: SearchDefaultPurchaseOption;
  /** The title's parts the query matched; absent on hits without a lexical match. */
  _highlightResult?: SearchHighlightResult;
  /** What to display, computed by the server; the SDK displays nothing from the raw record. */
  _display: SearchProductHitDisplay;
}

/** A popular query of the merchant's shoppers starting with the typed text. */
export interface SearchQuerySuggestionHit {
  objectID: string;
  /** The query to display and search. */
  query: string;
  /** How many shoppers searched it lately; hits come most popular first. */
  popularity: number;
}

/** The hit each index answers. */
export interface SearchHitByIndex {
  products: SearchProductHit;
  collections: SearchCollectionHit;
  articles: SearchArticleHit;
  pages: SearchPageHit;
  query_suggestions: SearchQuerySuggestionHit;
}

export interface SearchResult<THit = SearchHitByIndex[SearchIndex]>
  extends AiSearchResultFields {
  index: string;
  hits: THit[];
  nbHits: number;
  page: number;
  nbPages: number;
  hitsPerPage: number;
  processingTimeMS: number;
  query: string;
  queryID: string;
}

/** Results of the sections searched next to products, keyed by index. */
export type SearchSections = {
  [Index in Exclude<SearchIndex, "products">]?: SearchResult<
    SearchHitByIndex[Index]
  >;
};

/** Results in request order. */
export interface SearchResponse {
  results: SearchResult[];
}

/**
 * The products search `POST /public/search/lexical/facets` counts: the lexical
 * route's `products_*` entry, without its page, and the attributes to count.
 */
export interface SearchFacetsRequest extends Partial<SearchFilters> {
  /** `products_<lang>_<country>`; another index answers 400. */
  indexName: string;
  query: string;
  /** Attribute keys to count, and `price` for `facets_stats`; 1 to 100. */
  facets: string[];
  /** Values counted per attribute, 1 to 100; server default: 100. */
  maxValuesPerFacet?: number;
}

/** Lowest and highest value among the results. */
export interface SearchFacetStats {
  min: number;
  max: number;
}

/**
 * Algolia-shaped counts: products per value, most frequent first, a value group
 * once under its label. An attribute's counts set its own filters aside.
 */
export interface SearchFacetsResponse {
  /** A requested attribute the search page does not show answers no entry. */
  facets: Record<string, Record<string, number>>;
  /** The results' price bounds; absent when `price` was not asked or no result has a price. */
  facets_stats?: { price: SearchFacetStats };
  nbHits: number;
}

/** A products search's counts, as a search controller keeps them. */
export interface SearchFacetCounts {
  /** Products per value of each counted attribute; an attribute not counted has no entry. */
  readonly facets: Readonly<
    Partial<Record<string, Readonly<Partial<Record<string, number>>>>>
  >;
  /** The results' bounds, `price` only; absent when not answered. */
  readonly facetsStats?: Readonly<Record<string, SearchFacetStats>>;
}
