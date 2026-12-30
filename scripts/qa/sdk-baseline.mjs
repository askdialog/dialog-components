/* global process, console, window, document */
import { createRequire } from "node:module";
import { fixture } from "./sdk-fixture.mjs";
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
