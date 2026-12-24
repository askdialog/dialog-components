/* eslint-disable max-lines */
import {
  init as initTracker,
  consent as setTrackerConsent,
  type TrackedEventName,
  track as trackStorefrontEvent,
} from "@askdialog/tracker";
import { uuidv7 } from "uuidv7";
import packageJson from "../package.json";
import { defaultTheme } from "./constants/theme";
import {
  AnalyticsConsent,
  CurrentProduct,
  DialogCallbacks,
  DialogConstructor,
} from "./types/constructor";
import { Theme } from "./types/theme";
import {
  DetailedLocaleInfo,
  getDetailedLocaleInfo,
} from "./utils/localization";
import { ANONYMOUS_CUSTOMER_ID, CUSTOMER_ID } from "./constants/user";
import { Suggestion } from "./types/suggestion";
import { DialogConfig } from "./types/dialogConfig";
import {
  AddToCartInput,
  CartSnapshot,
  ChangeCartQuantityInput,
  DialogEvents,
  GenericQuestionPayload,
  LegacyCheckoutParams,
  OpenAssistantPayload,
  OpenWithSuggestionsParams,
  ProductQuestionPayload,
  SubmitCheckoutParams,
} from "./types/events";
import { SimplifiedProduct } from "./types/product";
import {
  OpenedSearchParams,
  SelectSearchResultParams,
  ViewSearchResultsParams,
} from "./types/searchAnalytics";
import { EventsHandler } from "./EventsHandler";
import { loadDialogConfig } from "./services/dialogConfig";
import { loadSuggestions } from "./services/suggestions";
import { searchLexical } from "./services/search";
import { SearchOptions, SearchRequest, SearchResponse } from "./types/search";
import { config } from "./config";
import { pushDialogEvent } from "./events/dialogLayer";
import { AssistantEvent } from "./types/assistantEvent";
import { exposeSdkOnWindowDialog } from "./windowAudit";

const deprecationWarnings = Symbol.for(
  "@askdialog/dialog-sdk/deprecation-warnings",
);

const warnDeprecatedOnce = (name: string, guidance: string): void => {
  const page: Window & { [deprecationWarnings]?: Set<string> } = window;
  const warnings = (page[deprecationWarnings] ??= new Set());
  if (warnings.has(name)) {
    return;
  }

  warnings.add(name);
  console.warn(`Dialog: ${name} is deprecated. ${guidance}`);
};

export class Dialog {
  public static readonly VERSION = packageJson.version;

  private _apiKey: string;
  private _locale: string;
  private _currency: string;
  private _countryCode?: string;

  private _callbacks?: DialogCallbacks;
  private _theme: Theme;
  private _userId: string;
  private _eventsHandler: EventsHandler;
  private _ignoreOneTrustAutoBlock: boolean;
  private _disableAddToCart: boolean;
  private _analyticsConsent?: AnalyticsConsent;
  private _currentProduct?: CurrentProduct;

  constructor({
    apiKey,
    locale,
    currency,
    countryCode,
    callbacks,
    theme,
    userId,
    ignoreOneTrustAutoBlock,
    disableAddToCart,
    analyticsConsent,
    pageViews,
    product,
  }: DialogConstructor) {
    this._apiKey = apiKey;
    this._locale = locale;
    this._currency = currency;
    this._countryCode = countryCode;
    this._callbacks = callbacks;
    this._ignoreOneTrustAutoBlock = ignoreOneTrustAutoBlock ?? false;
    this._disableAddToCart = disableAddToCart ?? false;
    this._analyticsConsent = analyticsConsent;
    this._currentProduct =
      product !== undefined && Dialog._isValidProductId(product.id)
        ? product
        : undefined;
    if (product !== undefined && this._currentProduct === undefined) {
      console.error(
        "Dialog: `product.id` must be a non-empty string; ignoring the constructor option.",
      );
    }
    this._theme = { ...defaultTheme, ...theme };
    this._userId = this._createOrRetrieveUserId(userId);
    this._eventsHandler = new EventsHandler(locale, userId);
    initTracker({ apiKey, apiUrl: config.monolithApiUrl, pageViews });
    if (analyticsConsent === "granted") {
      warnDeprecatedOnce(
        "analyticsConsent",
        "Use consent() for storefront tracking. Keep analyticsConsent: 'granted' if the widget relies on it for consent.",
      );
      setTrackerConsent(true);
    }
    exposeSdkOnWindowDialog(this, Dialog.VERSION);
    this._loadAssistant();
  }

  public get apiKey(): string {
    return this._apiKey;
  }
  public get theme(): Theme {
    return this._theme;
  }
  public get userId(): string {
    return this._userId;
  }
  public get locale(): string {
    return this._locale;
  }
  public get currency(): string {
    return this._currency;
  }
  public get eventsHandler(): EventsHandler {
    return this._eventsHandler;
  }

  public getLocalizationInformations(): DetailedLocaleInfo | null {
    return getDetailedLocaleInfo(this._locale, this._countryCode);
  }

  /**
   * Change the language after construction, e.g. on a client-side language switch.
   * Without `countryCode`, the country is resolved from `locale`: the previous one is not kept.
   */
  public setLocale(locale: string, countryCode?: string): void {
    const localeInfo = getDetailedLocaleInfo(locale, countryCode);
    if (localeInfo === null) {
      console.error(
        `Dialog: setLocale expects a BCP-47 locale such as "de" or "de-DE"; ignoring "${locale}".`,
      );

      return;
    }

    this._locale = locale;
    this._countryCode = countryCode;
    this._eventsHandler.setLocale(locale);

    const mountNode = document.getElementById("dialog-shopify-ai");
    if (mountNode === null) {
      console.warn(
        "Dialog: assistant mount node not found; the new locale only applies to this client's own requests and events.",
      );

      return;
    }
    Dialog._writeLocaleDataset(mountNode, localeInfo);
  }

  private _createOrRetrieveUserId(userId?: string): string {
    if (userId !== undefined) {
      localStorage.setItem(CUSTOMER_ID, userId);

      return userId;
    }

    const existingAnonymousUserId = localStorage.getItem(ANONYMOUS_CUSTOMER_ID);
    if (existingAnonymousUserId !== null) {
      return existingAnonymousUserId;
    }

    const newUserId = uuidv7();
    localStorage.setItem(ANONYMOUS_CUSTOMER_ID, newUserId);

    return newUserId;
  }

  /** `limit` (1 to 5) defaults to 2 server-side. */
  public async getSuggestions(
    productId: string,
    options?: { limit?: number },
  ): Promise<Suggestion> {
    return loadSuggestions(
      this._apiKey,
      this._locale,
      productId,
      options?.limit,
    );
  }

  /** The widget dialog config for this client's locale. */
  public getDialogConfig(): Promise<DialogConfig> {
    return loadDialogConfig(this._apiKey, this._locale);
  }

  /**
   * Send one search request with names built by `searchIndexName`.
   * Cancel through `options.signal`. HTTP errors reject with `DialogSearchError`;
   * network and cancellation errors propagate unchanged.
   */
  public search(
    request: SearchRequest,
    options?: SearchOptions,
  ): Promise<SearchResponse> {
    return searchLexical(this._apiKey, request, options);
  }

  // TODO: Not yet implemented on assistant
  public openAssistant(params: OpenAssistantPayload): void {
    this._eventsHandler.emitExternalEvent(DialogEvents.OPEN_ASSISTANT, params);
  }

  public openAssistantWithSuggestions({
    questions,
    product,
  }: OpenWithSuggestionsParams): void {
    this._eventsHandler.emitExternalEvent(DialogEvents.OPEN_WITH_SUGGESTIONS, {
      suggestions: questions.map(({ question }) => ({ question })),
      ...(product !== undefined && {
        productId: product.id,
        productTitle: product.title,
        handle: product.handle,
        selectedVariantId: product.selectedVariantId,
      }),
    });
  }

  // TODO: Not yet implemented on assistant
  public closeAssistant(): void {
    this._eventsHandler.emitExternalEvent(DialogEvents.CLOSE_ASSISTANT);
  }

  /**
   * Set the default product context for assistant questions.
   * Call on each product-page navigation; IDs must match the Dialog product feed.
   */
  public setCurrentProduct(productId: string, variantId?: string): void {
    if (!Dialog._isValidProductId(productId)) {
      console.error(
        "Dialog: setCurrentProduct expects a non-empty string productId; ignoring the call. Use clearCurrentProduct() to declare a non-product page.",
      );

      return;
    }
    this._currentProduct = { id: productId, variantId };
    this._applyCurrentProductDataset();
  }

  private static _isValidProductId(productId: unknown): productId is string {
    return typeof productId === "string" && productId.trim() !== "";
  }

  /** Clear the product context on non-product pages. */
  public clearCurrentProduct(): void {
    this._currentProduct = undefined;
    this._applyCurrentProductDataset();
  }

  // The runtime reads product context from the mount node dataset.
  private _applyCurrentProductDataset(): void {
    // Match the runtime lookup: duplicate IDs must resolve to the same first node.
    const mountNode = document.getElementById("dialog-shopify-ai");
    if (mountNode === null) {
      // Keep the context until a mount node is available.
      console.warn(
        "Dialog: assistant mount node not found; the current product declaration has no effect.",
      );

      return;
    }

    if (this._currentProduct === undefined) {
      delete mountNode.dataset.productId;
      delete mountNode.dataset.variantId;

      return;
    }

    mountNode.dataset.productId = this._currentProduct.id;
    if (this._currentProduct.variantId === undefined) {
      delete mountNode.dataset.variantId;
    } else {
      mountNode.dataset.variantId = this._currentProduct.variantId;
    }
  }

  public sendProductMessage(params: ProductQuestionPayload): void {
    this._eventsHandler.emitExternalEvent(DialogEvents.SEND_MESSAGE, params);
  }

  public sendGenericMessage(params: GenericQuestionPayload): void {
    this._eventsHandler.emitExternalEvent(
      DialogEvents.SEND_GENERIC_QUESTION,
      params,
    );
  }

  public onAssistantEvent(listener: (event: AssistantEvent) => void): void {
    this._eventsHandler.onAssistantEvent(listener);
  }

  public dispatchAssistantEvent(event: AssistantEvent): void {
    this._eventsHandler.emitAssistantEvent(event.type, event.payload);
  }

  public getProduct(
    productId: string,
    variantId?: string,
  ): Promise<SimplifiedProduct> {
    return this._getCallbacksOrThrow("getProduct").getProduct(
      productId,
      variantId,
    );
  }

  // Forward all product fields to the commerce callback and analytics.
  public async addToCart(input: AddToCartInput): Promise<void> {
    // Disabled instances must neither modify the cart nor emit analytics.
    if (this._isCartWriteDisabled("addToCart")) return;

    await this._getCallbacksOrThrow("addToCart").addToCart(input);
    this._emitAddToCartEvent(input);

    return;
  }

  public canChangeCartQuantity(): boolean {
    return (
      !this._disableAddToCart &&
      this._callbacks?.changeCartQuantity !== undefined
    );
  }

  public async changeCartQuantity(
    input: ChangeCartQuantityInput,
  ): Promise<void> {
    if (this._isCartWriteDisabled("changeCartQuantity")) return;

    await this._getCallbacksOrThrow("changeCartQuantity").changeCartQuantity(
      input,
    );
  }

  // A read, not a write: `disableAddToCart` does not gate it.
  public canReadCart(): boolean {
    return this._callbacks?.getCart !== undefined;
  }

  public async getCart(): Promise<CartSnapshot | null> {
    return this._getCallbacksOrThrow("getCart").getCart();
  }

  private _isCartWriteDisabled(
    operation: "addToCart" | "changeCartQuantity",
  ): boolean {
    if (!this._disableAddToCart) return false;
    console.warn(
      `Dialog: ${operation} is disabled on this instance (disableAddToCart); ignoring the call.`,
    );

    return true;
  }

  // Validate optional commerce callbacks when invoked.
  private _getCallbacksOrThrow<K extends keyof DialogCallbacks>(
    name: K,
  ): DialogCallbacks & Required<Pick<DialogCallbacks, K>> {
    const callbacks = this._callbacks;
    if (callbacks?.[name] === undefined) {
      throw new Error(
        `Dialog: \`callbacks.${name}\` was not provided to the constructor; ${name}() is unavailable on this instance.`,
      );
    }

    return callbacks as DialogCallbacks & Required<Pick<DialogCallbacks, K>>;
  }

  public consent(granted: boolean): void {
    setTrackerConsent(granted);
  }

  public track(name: TrackedEventName, params?: Record<string, unknown>): void {
    if (typeof name === "string" && name.startsWith("dialog_")) {
      pushDialogEvent(name, params);

      return;
    }

    trackStorefrontEvent(name, params, "sdk");
  }

  /** @deprecated Use `track('add_to_cart')` instead. */
  public registerAddToCartEvent(input: AddToCartInput): void {
    warnDeprecatedOnce(
      "registerAddToCartEvent",
      "Use track('add_to_cart') instead.",
    );
    this._emitAddToCartEvent(input);

    const priceText = String(input.price ?? "").trim();
    const price = priceText === "" ? NaN : Number(priceText);
    this.track("add_to_cart", {
      currency: input.currency,
      items: [
        {
          item_id: input.productId,
          item_variant: input.variantId,
          item_name: input.productTitle,
          quantity: input.quantity,
          price: Number.isFinite(price) ? price : undefined,
        },
      ],
    });
  }

  private _emitAddToCartEvent(input: AddToCartInput): void {
    this._eventsHandler.emitExternalEvent(DialogEvents.TRACK_ADD_TO_CART, {
      userId: this._userId,
      ...input,
    });
  }

  /**
   * Call once per completed order with its `orderValue`.
   * @deprecated Use `track('purchase')` instead.
   */
  public registerSubmitCheckoutEvent(
    params: SubmitCheckoutParams | LegacyCheckoutParams,
  ): void {
    warnDeprecatedOnce(
      "registerSubmitCheckoutEvent",
      "Use track('purchase') instead.",
    );
    if ("orderValue" in params) {
      this._eventsHandler.emitExternalEvent(
        DialogEvents.TRACK_SUBMIT_CHECKOUT,
        {
          userId: this._userId,
          orderValue: params.orderValue,
          currency: params.currency,
          transactionId: params.transactionId,
          items: params.items,
        },
      );
      this.track("purchase", {
        transaction_id: params.transactionId,
        value: params.orderValue,
        currency: params.currency,
        items: params.items?.map((item) => ({
          item_id: item.productId,
          item_variant: item.variantId,
          quantity: item.quantity,
          price: item.price,
        })),
      });

      return;
    }

    this._eventsHandler.emitExternalEvent(DialogEvents.TRACK_SUBMIT_CHECKOUT, {
      userId: this._userId,
      productId: params.productId,
      variantId: params.variantId,
      quantity: params.quantity,
      price: params.price,
      currency: params.currency,
    });
  }

  /** Emit when the shopper opens search, e.g. focuses the search input. */
  public trackOpenedSearch(params: OpenedSearchParams): void {
    this._eventsHandler.emitExternalEvent(DialogEvents.TRACK_OPENED_SEARCH, {
      userId: this._userId,
      ...params,
    });
  }

  /**
   * Emit impressions batched by `createSearchImpressionTracker`.
   * Use `items: []` for an empty result set.
   */
  public trackViewSearchResults(params: ViewSearchResultsParams): void {
    this._eventsHandler.emitExternalEvent(
      DialogEvents.TRACK_VIEW_SEARCH_RESULTS,
      {
        userId: this._userId,
        ...params,
      },
    );
  }

  /** Emit a selection after its impression, including middle-clicks and modified clicks. */
  public trackSelectSearchResult(params: SelectSearchResultParams): void {
    this._eventsHandler.emitExternalEvent(
      DialogEvents.TRACK_SELECT_SEARCH_RESULT,
      {
        userId: this._userId,
        ...params,
      },
    );
  }

  private static _writeLocaleDataset(
    mountNode: HTMLElement,
    localeInfo: DetailedLocaleInfo,
  ): void {
    mountNode.dataset.shopIsoCode = localeInfo.languageCode;
    mountNode.dataset.countryCode = localeInfo.countryCode;
    mountNode.dataset.language = localeInfo.language;
    // The Shopify theme extension sets data-locale to the language iso code.
    mountNode.dataset.locale = localeInfo.languageCode;
  }

  private _loadAssistant(): void {
    const localeInfo = getDetailedLocaleInfo(this._locale, this._countryCode);

    if (localeInfo === null) {
      console.error("Missing locale information");

      return;
    }

    const div = document.createElement("div");
    div.id = "dialog-shopify-ai";
    div.dataset.apiKey = this._apiKey;
    div.dataset.userId = this._userId;
    Dialog._writeLocaleDataset(div, localeInfo);
    if (this._disableAddToCart) {
      // Hide the add-to-cart button in the assistant.
      div.dataset.disableAddToCart = "true";
    }
    if (this._analyticsConsent === "granted") {
      div.dataset.analyticsConsent = this._analyticsConsent;
    }
    document.body.appendChild(div);
    if (this._currentProduct !== undefined) {
      this._applyCurrentProductDataset();
    }

    setTimeout(() => {
      const script = document.createElement("script");
      if (this._ignoreOneTrustAutoBlock) {
        // Set the bypass attribute before src: OneTrust intercepts the src setter.
        script.setAttribute("data-ot-ignore", "");
      }
      script.defer = true;
      script.async = true;
      script.type = "module";
      script.src = config.assistantUrl;
      document.head.insertBefore(script, document.head.firstChild);
    }, 50);
  }
}
