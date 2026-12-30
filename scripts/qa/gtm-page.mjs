import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { setImmediate } from "node:timers/promises";
import { URL } from "node:url";
import { TextEncoder } from "node:util";
import { Script } from "node:vm";
import { JSDOM } from "jsdom";

const { buildSync } = createRequire(
  new URL("../../packages/tracker/package.json", import.meta.url),
)("esbuild");
const sdk = new Script(
  buildSync({
    entryPoints: ["packages/sdk/dist/index.js"],
    bundle: true,
    globalName: "SDK",
    write: false,
  }).outputFiles[0].text,
);
const tracker = new Script(
  readFileSync("packages/tracker/dist/tracker.js", "utf8"),
);
const apiKey = "demo";

export function storefront(t, mode) {
  const page = new JSDOM("", {
    url: "https://shop.test/",
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const w = page.window;
  t.after(() => w.close());
  const context = page.getInternalVMContext();
  const layer = (w.dialogDataLayer = []);
  const events = [];
  const destinations = new Set();
  const legacy = [];
  let status = 202;
  w.TextEncoder = TextEncoder;
  w.fetch = async (url, { body }) => {
    destinations.add(new URL(url).pathname);
    events.push(...JSON.parse(body));
    return { status };
  };

  function init() {
    layer.push(["init", { apiKey, source: "gtm" }]);
  }
  function configure() {
    if (mode === "full") layer.push(["config", { apiKey, productId: "SKU" }]);
  }

  return {
    w,
    events,
    legacy,
    sources: () => events.map((e) => e.source + "/" + e.type.split(".").at(-1)),
    respond(code) {
      status = code;
    },
    attachPostHog() {
      w.SDK.getDialogEventBridge(apiKey).attachPostHog((event, properties) =>
        legacy.push([event, properties.product_question_id]),
      );
    },
    consent(granted) {
      layer.push(["consent", granted]);
    },
    sdk(tracking) {
      sdk.runInContext(context);
      return w.SDK.createDialog({ apiKey, tracking });
    },
    gtm(granted) {
      init();
      layer.push(["consent", granted]);
      configure();
    },
    commerce(event, ecommerce) {
      init();
      layer.push([
        "event",
        event,
        { ...ecommerce, raw: { event, ecommerce } },
        "gtm",
      ]);
      configure();
    },
    loadTracker: () => tracker.runInContext(context),
    async flush() {
      // Let the tracker finish its serialized cookie reads before pagehide.
      await setImmediate();
      w.dispatchEvent(new w.Event("pagehide"));
      await setImmediate();
      for (const path of destinations)
        assert.equal(path, "/storefront-events/collect");
    },
  };
}

export function assertIdentity(events) {
  for (const key of ["dialog_visitor_id", "dialog_session_id", "window_id"]) {
    const ids = events.map((e) => e.data.context[key]);
    assert.ok(ids[0], key);
    assert.equal(new Set(ids).size, 1, key);
  }
  assert.equal(new Set(events.map((e) => e.id)).size, events.length);
}
