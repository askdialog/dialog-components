# Mixed JavaScript installations · DEC-6062

Run in a clean checkout with Node 22+, pnpm 10 and Playwright's Chromium. The script intercepts all browser traffic, including the assistant module. Its readiness event and a late analytics listener are synthetic. It checks SDK delivery to the collector and listener boundary, without testing widget rendering, PostHog ingestion or live merchant traffic.

```sh
pnpm install --frozen-lockfile
pnpm --filter @askdialog/tracker build
pnpm --filter @askdialog/dialog-sdk build:bundle:iife
pnpm verify:entries --allow-unbuilt
scratch=$(mktemp -d)
npm install --prefix "$scratch" playwright@1.62.1
export NODE_PATH="$scratch/node_modules"
# Set CHROME_BIN to an existing Chromium executable or install the matching browser.
"$scratch/node_modules/.bin/playwright" install chromium
for v in 3.25.0 3.26.0; do
  npm install --prefix "$scratch/$v" "@askdialog/dialog-sdk@$v" @askdialog/tracker@0.6.2
  curl -fsS "https://d2m6yt8rnm4dos.cloudfront.net/dialog-sdk.$v.min.js" \
    -o "$scratch/$v/dialog-sdk.$v.min.js"
  node scripts/qa/sdk-compatibility.mjs "$scratch/$v"
done
```

The [replay](sdk-compatibility.mjs) covers both script orders for every pair of npm and CDN bundles. Each pair gets two fresh pages. The [package entry check](../verify-package-entries.mjs) separately exercises a named import. With esbuild 0.25.12, bundling only `import { Dialog }` from 3.25.0 or 3.26.0 produced an undefined constructor even though bundling the entire namespace worked.

## Observations

Candidate [0afc64e](https://github.com/askdialog/dialog-components/commit/0afc64ee3e06f64f60c29adf4832b80862b5d371) with the explicit constructor export, Node 24.23.0, Chromium headless shell 156.0.8078.4. The 32 mixed runs passed.

- Two constructors maintained one root, one assistant script and the first font. Existing queues survived. An autocomplete opening queued before consent and a live Search page opening reached the listener once each in order.
- Search alone sent one pending query without visitor identity and loaded no assistant. Granting consent and selecting the result sent one page view and one click with the original query ID. Concurrent assistant loads shared a failed attempt and one successful retry.
- The [baseline journey](search-journey.mjs) still sent a single store add and four page views through SPA navigation. The click and Dialog add reached the native collector with the original query ID on 3.26 and the candidate. On 3.23 they stayed on the data layer with the assistant held.

| Version | CDN gzip bytes | Full npm bundle gzip bytes | First direct request (ms) | First typed request (ms) |
| --- | ---: | ---: | --- | --- |
| 3.23.0 | 34,843 | 34,939 | 2.3 / 15.9 / 34.4 | 102.9 / 103.7 / 103.3 |
| 3.26.0 | 42,298 | 44,800 | 2.4 / 15.7 / 34.5 | 103.9 / 103.8 / 103.7 |
| Candidate | 43,061 | 45,633 | 2.2 / 14.9 / 33.6 | 103.6 / 103.1 / 103.0 |

Medians over three runs per condition using the [baseline protocol](README.md), measured from visitor preparation to fetch. Columns list immediate grant, grant scheduled at 12 ms and no grant during the request. The 32 ms identity deadline is unchanged. The timer may settle later. Twenty extra paired pending runs gave median result frames of 37.3 ms on 3.26 and 37.4 ms on the candidate.

The full npm numbers bundle the entire SDK as a minified browser global. Importing only `createDialog` with esbuild ESM splitting instead loaded 14,336 → 15,597 gzip bytes initially, summed per static chunk. The new block client, request helpers and shared startup account for most of the increase. Search and the constructor stayed in lazy chunks.

## Legacy limit

The separate 3.23.0 CDN probe used two constructors with the same key. With 3.23 first, refuse consent, call `trackOpenedSearch`, load the other SDK, grant and notify the global handler that a consumer is ready. The 3.23 private buffer can replay that refused opening to the listener. With 3.23 last, it can replace the global instance and create a second root. Both outcomes also occurred against published 3.26.0. A newer SDK cannot clear another bundle's private buffer or prevent its constructor from running. Avoid combining a pre-registry constructor with another installation.
