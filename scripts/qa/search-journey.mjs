/* global window, document, location, history, addEventListener, URLSearchParams, performance, setTimeout, clearTimeout, requestAnimationFrame */
export async function searchJourney({ direct, grantMs }) {
  const {
    Dialog,
    createSearchController,
    prepareSearchVisitor,
    connectSearchBox,
  } = window.SDK;
  const options = { apiKey: "fixture", locale: "fr-FR", currency: "EUR" };
  const first = new Dialog({ ...options, theme: { fontFamily: "Arial" } });
  if (grantMs === 0) first.consent(true);

  const query = new URLSearchParams(location.search).get("q");
  const times = {};
  const start = performance.now();
  function mark(key) {
    times[key] = Math.round((performance.now() - start) * 10) / 10;
  }
  if (grantMs > 0)
    setTimeout(() => {
      mark("grant");
      first.consent(true);
    }, grantMs);

  const send = window.fetch;
  window.fetch = (url, init) => {
    if (!String(url).endsWith("/public/search/lexical")) return send(url, init);
    if (times.fetch === undefined) mark("fetch");
    return send(url, init).then((response) => {
      if (times.response === undefined) mark("response");
      return response;
    });
  };

  const initialVisitor = direct ? prepareSearchVisitor(query) : undefined;
  initialVisitor?.ready.then(() => mark("ready"));
  const controller = createSearchController({
    transport: (...args) => first.search(...args),
    language: "fr",
    country: "FR",
    initialVisitor,
    initialSearchState: direct ? { products_fr_fr: { query } } : {},
    analytics: {
      surface: "search_page",
      trackSelectSearchResult: (data) => first.trackSelectSearchResult(data),
      trackViewSearchResults: (data) => first.trackViewSearchResults(data),
    },
  });
  const box = connectSearchBox(controller);
  const products = await new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error("No result frame")),
      5000,
    );
    const stop = controller.subscribe(({ results }) => {
      if (!results.products) return;
      stop();
      document.querySelector("span").textContent =
        results.products.hits[0]._display.title;
      requestAnimationFrame(() => {
        mark("frame");
        clearTimeout(timeout);
        resolve(results.products);
      });
    });
    if (direct) controller.search();
    else box.refine(query);
  });
  if (!direct || grantMs !== null) return { times };

  const layer = () =>
    window.dialogDataLayer?.map((e) => [e.event, e.query_id]) ?? [];
  first.consent(true);
  controller.selectHit(0, { navigate: false });
  const firstSelection = layer();
  controller.selectHit(0, { addToCart: true });
  const selections = layer();

  // A merchant reporting a successful cart update supplies both facts explicitly.
  const itemId = String(products.hits[0].id);
  first.track("dialog_product_add", {
    feature: "search",
    component: "search_page",
    list_type: "search_results",
    query_id: products.queryID,
    items: [{ item_id: itemId, index: 1 }],
  });
  first.track("add_to_cart", { items: [{ item_id: itemId, quantity: 1 }] });
  const beforeDispose = layer();
  box.dispose();
  controller.dispose();
  box.refine("ignored");
  controller.selectHit(0);

  const second = new Dialog(options);
  history.pushState({}, "", "/p1");
  history.replaceState({}, "", "/p1");
  history.replaceState({}, "", "/p2");
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("No popstate")), 5000);
    addEventListener(
      "popstate",
      () => {
        clearTimeout(timeout);
        resolve();
      },
      { once: true },
    );
    history.back();
  });
  return {
    times,
    firstSelection,
    selections,
    beforeDispose,
    firstFont: first.theme.fontFamily,
    secondIsGlobal: window.dialog.instance === second,
  };
}
