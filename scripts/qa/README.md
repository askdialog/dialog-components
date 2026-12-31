# SDK and headless Search baseline · DEC-5923

This is a manual comparison for [the storefront SDK project](https://linear.app/dialog/issue/DEC-5923). It records current behavior, including gaps. Use the same browser and settings for the candidate. Keep every run, even if a grant misses its deadline.

For mixed npm and CDN installations, see the [JavaScript compatibility replay](sdk-compatibility.md).

## Replay

Run from a clean checkout with Node 22+, pnpm 10, Chrome and Playwright available to Node. Use a disposable directory for Playwright if needed. No package or CI dependency changes are required.

```sh
# Start from the checkout containing these scripts.
probe="$PWD/scripts/qa/sdk-baseline.mjs"
scratch=$(mktemp -d)
npm install --prefix "$scratch" playwright@1.62.1
export NODE_PATH="$scratch/node_modules"

# For a candidate, replace the tag with the commit to compare.
mkdir "$scratch/source"
revision=$(git rev-parse '@askdialog/dialog-sdk@3.23.0^{commit}')
echo "$revision" > "$scratch/commit.txt"
git archive "$revision" | tar -xf - -C "$scratch/source"
cd "$scratch/source"
pnpm install --frozen-lockfile
NX_DAEMON=false pnpm exec nx run-many --skip-nx-cache --target=build \
  --projects=@askdialog/dialog-sdk,@askdialog/tracker,@askdialog/dialog-react,@askdialog/dialog-vue
VITE_DIALOG_API_KEY=fixture pnpm --filter '*-example' exec vite build
node -e '
  for (const name of ["sdk", "tracker", "react", "vue"]) {
    const pkg = require("./packages/" + name + "/package.json")
    console.log(pkg.name, pkg.version)
  }
' > "$scratch/versions.txt"
for n in 1 2 3; do node "$probe" > "$scratch/run-$n.jsonl" || break; done
```

Each run prints the Chrome version and nine observations. Check `unexpected` before comparing. The [capture](sdk-baseline.mjs) intercepts browser requests before navigation, serves synthetic responses and aborts unknown requests. It replaces the assistant module with an empty module to isolate what the SDK itself sends. There is no live API, pixel, checkout, PostHog receiver or downstream ingestion in this measurement.

## What loads

The 2026-12-27 run built the archive of [`@askdialog/dialog-sdk@3.23.0`](https://github.com/askdialog/dialog-components/tree/ba50c954a77c7aed78b270285cf68660c89056e9). Only the QA scripts came from this branch. The archive manifests report SDK 3.23.0, tracker 0.5.0, React adapter 3.9.1 and Vue adapter 4.8.1. All 27 observations also reported SDK 3.23.0 through `window.dialog.version`. Save the candidate's commit and versions alongside its runs and compare both version sources.

Node 26.0.0, Chrome 159.0.8154.113 headless, fresh contexts, 1366 × 900, fr-FR, Europe/Paris, no throttling, cache disabled by routing.

| Built example | Initial JS | Vite raw / gzip kB | Observed before granting consent |
| --- | --- | ---: | --- |
| JavaScript Search | index-CjSJ7tyH.js | 79.49 / 27.94 | One result, no product block |
| React | index-CAXoCCEk.js | 294.14 / 95.24 | One result and a product question |
| Vue | index-D7yUgNHT.js | 196.61 / 67.06 | One result and a product question |

Each example also inserted one `#dialog-shopify-ai` and requested the assistant module `/assets/index.js`, including standalone JavaScript Search. The framework examples bundle the product block. No separate tracker or product block script was requested. Sizes include the host example, exclude the assistant and describe built assets. Focusing and typing triggered one or two lexical requests per run. After granting consent each example sent one SDK page view to the intercepted storefront collector.

## First lexical query

The [headless journey](search-journey.mjs) bundles the built SDK in memory. It isolates the first non-empty query from the examples' optional empty request on focus. Direct links use `prepareSearchVisitor` and `initialVisitor`. Typing uses one `refine` and the default 100 ms debounce. The delayed profile schedules consent 12 ms after starting. The pending profile has no consent during the query.

| Mode | Consent | Ready | Fetch | Response | Frame | Visitor on request |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Direct | Immediate | 2.3 | 2.8 | 5.1 | 29.5 | 3/3 |
| Direct | Delayed | 15.3 | 16.1 | 19.4 | 27.9 | 3/3 |
| Direct | Pending | 33.4 | 34.2 | 41.1 | 41.6 | 0/3 |
| Typed | Immediate | — | 104.6 | 109.5 | 118.0 | 3/3 |
| Typed | Delayed | — | 104.8 | 116.8 | 118.1 | 3/3 |
| Typed | Pending | — | 103.0 | 116.6 | 117.3 | 0/3 |

Timing columns show independent medians over three runs, in milliseconds from the same start, just before preparing the visitor and controller, excluding bundle load. Ready measures settlement of the direct visitor promise. Fetch measures lexical dispatch, response measures arrival of the intercepted response headers, and frame is the first animation callback after writing the result title. The 32 ms identity budget bounds eligibility on direct links. Timer scheduling can settle later. Compare the request headers separately from elapsed time. These measurements include browser automation overhead and exclude network latency to a real merchant.

## Consent after results and SPA navigation

The direct pending run grants consent only after the result frame. Aliases refer to equal values within one context. A dash means absent.

Compare the cumulative `dialogDataLayer` snapshots. `firstSelection` follows the regular click, `selections` includes the cart selection, and `beforeDispose` includes the explicit add. Compare `beforeDispose` with `layer` after the 1.5 s wait to spot late events.

| Action | Observed destination | Page | Visitor / session / window | Query |
| --- | --- | --- | --- | --- |
| Initial lexical request | Search API | P1 | – / – / – | Response assigns Q1 |
| Pending page view released on grant | Storefront collector | P1 | V2 / S3 / W4 | – |
| Select result 0 | Dialog data layer, `dialog_product_click` | – | – / – / – | Q1 |
| Select with `addToCart: true` | No second catalogue click or automatic Dialog add | – | – / – / – | – |
| Explicit `dialog_product_add` after simulated success | Dialog data layer | – | – / – / – | Q1 supplied by caller |
| Explicit `add_to_cart` | Storefront collector | P1 | V2 / S3 / W4 | – |
| Push /p1, replace /p1, replace /p2, back | Three more collector page views | P5, P6, P7 | V2 / S3 / W4 | – |

The click and Dialog add were queued in `dialogDataLayer`. Neither reached the storefront collector or PostHog with the assistant held. The SDK sent the store add separately. Granting consent did not rerun Search. Refining and selecting after connector and controller disposal produced no further query or click during the 1.5 s observation window.

A second client with the same key became `window.dialog.instance`. Its default font was Inter, while the first client retained Arial. Two roots and two module tags remained, with one observed module request. This measures attempted mounts and the exposed theme. It cannot establish how many panels would render or which font the real widget would apply.

## SDK and GTM coexistence · DEC-6076

After `pnpm install --frozen-lockfile`, run from the repository root.

```sh
pnpm --filter @askdialog/tracker build
pnpm --filter @askdialog/dialog-sdk build
node --test scripts/qa/gtm-coexistence.mjs scripts/qa/gtm-lifecycle.mjs
```

The replay loads two independently bundled copies of the tracker in one JSDOM window. It feeds the commands emitted by [the GTM template](https://github.com/askdialog/dialog-gtm-template/blob/main/template.tpl) in full mode (including `config`) and Tracking only. The concurrent case queues GTM commands before the SDK starts and lets the standalone script run afterward. These checks stop at the collector request and the SDK's PostHog callback. They do not execute `dialog.js`, mount the widget or verify downstream ingestion.

- The first explicit page view owner wins. The two bundles share a tracker, visitor, session and window across navigation. Declaring commerce ownership before the first action keeps competing sends out of the consent queue. Each real add keeps its own ID.
- With no commerce profile, both producers can still send the same add. An SDK profile declared after the GTM tag fires cannot retract an earlier send. If the chosen owner never reports a purchase, neither a page view nor a Dialog interaction supplies that fact. There is no automatic failover.
- The unmarked legacy question click in this replay reaches the PostHog callback under its original name and the collector under the catalogue name. A legacy copy marked `catalogue_tracked: true` goes only to the PostHog callback. Refusal and withdrawal discard pending actions. Reattach the receiver after a fresh grant. Collector retries are driven by page hide and retain the original IDs.
