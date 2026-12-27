/* global process, console, window, document, URL */
import { createRequire } from "node:module";
import { searchJourney } from "./search-journey.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const { buildSync } = createRequire(
  process.cwd() + "/packages/tracker/package.json",
)("esbuild");
const sdk = buildSync({
  entryPoints: ["packages/sdk/dist/index.js"],
  bundle: true,
  globalName: "SDK",
  write: false,
}).outputFiles[0].text;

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

function fixture(name, report) {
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

async function example(page, name) {
  const input = page
    .locator(name === "search" ? "#search-input" : ".search-demo input")
    .first();
  await input.fill("boot");
  await page.getByText("Test boot", { exact: true }).first().waitFor();
  if (name !== "search")
    await page.getByText("Test question?", { exact: true }).first().waitFor();
  await page.evaluate(() => window.dialog.instance.consent(true));
}

async function capture(browser, name, scenario) {
  const page = await browser.newPage({
    serviceWorkers: "block",
    viewport: { width: 1366, height: 900 },
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
  });
  page.setDefaultTimeout(5000);
  const report = {
    name,
    scenario,
    scripts: [],
    events: [],
    requests: [],
    unexpected: [],
  };
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  await page.context().route("**/*", fixture(name, report));
  await page.goto("https://shop.test/" + (name ? "" : "?q=boot"));
  if (name) await example(page, name);
  else {
    await page.addScriptTag({ content: sdk });
    Object.assign(report, await page.evaluate(searchJourney, scenario));
  }
  // Fixed observation window for the tracker's idle batch and delayed module tags.
  await page.waitForTimeout(1500);
  if (report.beforeDispose) {
    report.layer = await page.evaluate(
      () => window.dialogDataLayer?.map((e) => [e.event, e.query_id]) ?? [],
    );
  }
  const state = await page.evaluate(() => ({
    version: window.dialog.version,
    globalFont: window.dialog.instance.theme.fontFamily,
    roots: document.querySelectorAll("#dialog-shopify-ai").length,
    moduleTags: document.querySelectorAll('script[src$="/assets/index.js"]')
      .length,
  }));
  await page.close();
  if (errors.length) throw errors[0];
  console.log(JSON.stringify({ ...report, ...state }));
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  console.log(JSON.stringify({ chrome: browser.version() }));
  for (const name of ["search", "react", "vue"]) await capture(browser, name);
  for (const direct of [true, false])
    for (const grantMs of [0, 12, null])
      await capture(browser, null, { direct, grantMs });
} finally {
  await browser.close();
}
