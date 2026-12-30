/* global process, console, window, document */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { lightweight } from "./sdk-lightweight.mjs";
import { fixture, waitForCollection } from "./sdk-fixture.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const { buildSync } = createRequire(
  join(process.cwd(), "packages/sdk/package.json"),
)("esbuild");
const options = { apiKey: "fixture", locale: "fr-FR", currency: "EUR" };
const theme = { fontFamily: "Arial" };

function entries(root, bundle, candidate = false) {
  const { version } = JSON.parse(
    readFileSync(join(root, "package.json"), "utf8"),
  );
  const npm = buildSync({
    entryPoints: [join(root, "dist/index.js")],
    bundle: true,
    minify: true,
    globalName: "SDK",
    write: false,
  }).outputFiles[0].text;
  const cdn = readFileSync(
    join(bundle, `dialog-sdk.${version}.min.js`),
    "utf8",
  );
  return [
    { content: npm, global: "SDK" },
    { content: cdn, global: "DialogSDK" },
  ].map((entry) => {
    const label = `${candidate ? "candidate" : version}:${entry.global}`;
    console.log(
      JSON.stringify({ label, gzip: gzipSync(entry.content).length }),
    );
    return { ...entry, label };
  });
}

async function replay(run) {
  const page = await browser.newPage({
    serviceWorkers: "block",
    viewport: { width: 1366, height: 900 },
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
  });
  const report = { scripts: [], requests: [], events: [], unexpected: [] };
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  page.setDefaultTimeout(5000);
  try {
    await page.route("**/*", fixture(null, report));
    await page.goto("https://shop.test/?q=boot");
    await run(page, report);
    assert.deepEqual(errors, []);
    assert.deepEqual(report.unexpected, []);
  } finally {
    await page.close();
  }
}

async function constructPair(page, first, second) {
  await page.evaluate(() => {
    window.dialog = (...args) => window.dialog._queue.push(args);
    window.dialog._queue = [];
    window.dialog("setVariant", { variantId: "old" });
    window.dialogLayer = [["config", "fixture"]];
    window.dialogDataLayer = [{ event: "merchant" }];
    window.opened = [];
    window.addEventListener("enableDialogAssistantEvent", ({ detail }) =>
      window.opened.push(detail.payload.surface),
    );
  });
  await page.addScriptTag({ content: first.content });
  await page.evaluate(
    ({ global, options, theme }) => {
      window.first = new window[global].Dialog({ ...options, theme });
      window.first.trackOpenedSearch({
        surface: "autocomplete",
        search_type: "lexical",
      });
    },
    { global: first.global, options, theme },
  );
  await page.addScriptTag({ content: second.content });
  const state = await page.evaluate(
    ({ global, options }) => {
      const sdk = window[global];
      const client = new sdk.Dialog(options);
      window.dialog("setVariant", { variantId: "new" });
      client.consent(true);
      sdk.getDialogEventBridge(options.apiKey).attachPostHog(() => {});
      client.trackOpenedSearch({
        surface: "search_page",
        search_type: "lexical",
      });
      return {
        owner: window.dialog.instance === window.first,
        font: window.dialog.instance.theme.fontFamily,
        roots: document.querySelectorAll("#dialog-shopify-ai").length,
        queue: window.dialog._queue,
        layer: window.dialogLayer,
        merchant: window.dialogDataLayer[0],
        opened: window.opened,
      };
    },
    { global: second.global, options },
  );
  assert.deepEqual(state, {
    owner: true,
    font: theme.fontFamily,
    roots: 1,
    queue: [
      ["setVariant", { variantId: "old" }],
      ["setVariant", { variantId: "new" }],
    ],
    layer: [["config", "fixture"]],
    merchant: { event: "merchant" },
    opened: ["autocomplete", "search_page"],
  });
}

async function constructors(page, report, first, second) {
  await Promise.all([
    page.waitForResponse("**/assets/index.js"),
    waitForCollection(page),
    constructPair(page, first, second),
  ]);
  assert.equal(
    await page.locator('script[src*="/assets/index.js"]').count(),
    1,
  );
  assert.deepEqual(report.scripts, ["/assets/index.js"]);
  assert.deepEqual(
    report.events.map(([name]) => name),
    ["page_view"],
  );
  console.log(first.label, second.label, "Search, retry and constructors OK");
}

const [, , versionRoot] = process.argv;
assert.ok(
  versionRoot,
  "Pass the directory containing the published SDK and its CDN bundle",
);
const published = entries(
  join(versionRoot, "node_modules/@askdialog/dialog-sdk"),
  versionRoot,
);
const candidate = entries("packages/sdk", "packages/sdk/bundle", true);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  for (const a of published)
    for (const b of candidate) {
      for (const [first, second] of [
        [a, b],
        [b, a],
      ]) {
        await replay((page, report) =>
          lightweight(page, report, { first, second, options, theme }),
        );
        await replay((page, report) =>
          constructors(page, report, first, second),
        );
      }
    }
} finally {
  await browser.close();
}
