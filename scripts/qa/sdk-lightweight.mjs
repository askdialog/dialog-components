/* global window, setTimeout, clearTimeout */
import assert from "node:assert/strict";
import { waitForCollection } from "./sdk-fixture.mjs";

async function search({ global, options }) {
  const sdk = window[global];
  const client = sdk.createDialog(options);
  window.client = client;
  const query = "boot";
  const controller = await client.createSearchController({
    language: "fr",
    country: "FR",
    analytics: { surface: "search_page" },
    initialVisitor: sdk.prepareSearchVisitor(query),
    initialSearchState: { products_fr_fr: { query } },
  });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error("No Search results")),
      5000,
    );
    const stop = controller.subscribe(({ results }) => {
      if (!results.products) return;
      clearTimeout(timeout);
      stop();
      resolve();
    });
    controller.search();
  });
  client.consent(true);
  controller.selectHit(0, { navigate: false });
  controller.dispose();
}

export async function lightweight(
  page,
  report,
  { first, second, options, theme },
) {
  await page.addScriptTag({ content: first.content });
  await Promise.all([
    waitForCollection(page),
    page.evaluate(search, { global: first.global, options }),
  ]);
  assert.deepEqual(report.scripts, []);
  assert.equal(await page.locator("#dialog-shopify-ai").count(), 0);
  assert.deepEqual(report.requests, [["P1", "-", "-", "-"]]);
  assert.deepEqual(report.events, [
    ["page_view", "P1", "V2", "S3", "W4", "-"],
    ["dialog_product_click", "P1", "V2", "S3", "W4", "Q1"],
  ]);

  await page.addScriptTag({ content: second.content });
  let attempts = 0;
  await page.route(/\/assets\/index\.js/, (route) => {
    attempts++;
    if (attempts === 1) return route.abort();
    return route.fulfill({
      contentType: "text/javascript",
      body: 'window.dialogAssistant={isReady:true};window.dispatchEvent(new Event("dialogAssistant:ready"));',
    });
  });
  const result = await page.evaluate(
    async ({ global, options, theme }) => {
      const other = window[global].createDialog(options);
      const failed = await Promise.allSettled([
        window.client.loadAssistant({ theme }),
        other.loadAssistant(),
      ]);
      await Promise.all([other.loadAssistant(), window.client.loadAssistant()]);
      return {
        statuses: failed.map((x) => x.status),
        font: window.dialog.instance.theme.fontFamily,
      };
    },
    { global: second.global, options, theme },
  );
  assert.deepEqual(result, {
    statuses: ["rejected", "rejected"],
    font: theme.fontFamily,
  });
  assert.equal(attempts, 2);
  assert.equal(await page.locator("#dialog-shopify-ai").count(), 1);
}
