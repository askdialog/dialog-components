/* global URL */
function result({ indexName: index, query, page, hitsPerPage }, id) {
  const product = {
    id: 101,
    objectID: "v101",
    tags: [],
    options: {},
    option_names: [],
    inventory_available: true,
    _display: { title: "Test boot", url: "/p1", price: "12 EUR", lines: [] },
  };
  return {
    index,
    query,
    page,
    hitsPerPage,
    hits: query ? [product] : [],
    nbHits: query ? 1 : 0,
    nbPages: 1,
    processingTimeMS: 1,
    queryID: "Q" + id,
  };
}

export function fixture(name, report) {
  const ids = new Map();
  function alias(id, prefix) {
    if (!id) return "-";
    if (!ids.has(id)) ids.set(id, prefix + (ids.size + 1));
    return ids.get(id);
  }
  function identity(page, visitor, session, tab) {
    return [
      alias(page, "P"),
      alias(visitor, "V"),
      alias(session, "S"),
      alias(tab, "W"),
    ];
  }
  return async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    if (req.resourceType() === "script") report.scripts.push(path);
    if (url.origin === "https://shop.test") {
      if (!name && path === "/")
        return route.fulfill({
          contentType: "text/html",
          body: "<!doctype html><body><span></span></body>",
        });
      if (path === "/vite.svg") return route.fulfill({ status: 204 });
      if (path === "/" || /^\/assets\/[\w.-]+$/.test(path))
        return route.fulfill({
          path: `packages/${name}-example/dist${path === "/" ? "/index.html" : path}`,
        });
    }
    if (req.method() === "OPTIONS")
      return route.fulfill({
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "*",
          "access-control-allow-methods": "*",
        },
      });
    if (path === "/assets/index.js")
      return route.fulfill({ contentType: "text/javascript", body: "" });
    if (path === "/public/product-page-questions")
      return route.fulfill({
        json: { questions: [{ question: "Test question?" }] },
      });
    if (path === "/widget/dialog-config" || path === "/public/search/config")
      return route.fulfill({ json: {} });
    if (path === "/public/search/lexical") {
      const headers = req.headers();
      const columns = identity(
        headers["dialog-page-view-id"],
        headers["dialog-visitor-id"],
        headers["dialog-session-id"],
        headers["dialog-window-id"],
      );
      const id = report.requests.push(columns);
      return route.fulfill({
        json: {
          results: req.postDataJSON().requests.map((q) => result(q, id)),
        },
      });
    }
    if (path === "/storefront-events/collect") {
      for (const item of [req.postDataJSON()].flat()) {
        const c = item.data.context;
        report.events.push([
          item.type.split(".").at(-1),
          ...identity(
            c.page_view_id,
            c.dialog_visitor_id,
            c.dialog_session_id,
            c.window_id,
          ),
          item.data.properties.query_id ?? "-",
        ]);
      }
      return route.fulfill({ status: 202 });
    }
    report.unexpected.push(req.resourceType());
    return route.abort();
  };
}

export function waitForCollection(page) {
  return page.waitForResponse(
    (response) =>
      response.url().endsWith("/storefront-events/collect") &&
      response.status() === 202,
  );
}
