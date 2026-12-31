// Checks built package entries for CommonJS, ESM bundles and classic scripts.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

const PACKAGES = ['packages/tracker', 'packages/sdk', 'packages/react', 'packages/vue'];
// The pull request job builds only the affected packages; before publishing, all must be built.
const ALLOW_UNBUILT = process.argv.includes('--allow-unbuilt');

const targets = (value) =>
  typeof value === 'string' ? [value] : Object.values(value ?? {}).flatMap(targets);

const failures = [];
const verifyTrackerScript = (dir) => {
  const widgetEvent = { event: 'dialog_product_question_clicked' };
  const layer = [['event', 'unsupported_preloaded_event'], widgetEvent];
  const warnings = [];
  const dialog = { instance: {} };
  const context = {
    window: { dialogDataLayer: layer, dialog },
    console: { warn: (message) => warnings.push(message) },
  };
  const originalPush = layer.push;
  try {
    const script = readFileSync(join(dir, 'dist/tracker.js'), 'utf8');
    runInNewContext(script, context);
    const wrappedPush = layer.push;
    assert.notEqual(wrappedPush, originalPush, 'expected a dialogDataLayer listener');
    assert.equal(warnings.length, 1, 'expected the preloaded command to run');
    assert.match(warnings[0], /unsupported_preloaded_event/);

    runInNewContext(script, context);
    assert.equal(layer.push, wrappedPush, 'expected a single dialogDataLayer listener');
    runInNewContext(
      '(function () { window.dialogDataLayer.push(arguments); })("event", "unsupported_live_event")',
      context,
    );
    layer.push(widgetEvent);
    assert.equal(warnings.length, 2, 'expected each command to run once');
    assert.match(warnings[1], /unsupported_live_event/);
    assert.equal(context.window.dialogDataLayer, layer);
    assert.equal(context.window.dialog, dialog);
    assert.equal(layer[1], widgetEvent);
    assert.equal(layer[3], widgetEvent);
    console.log('ok dist/tracker.js (classic script)');
  } catch (error) {
    failures.push(`dist/tracker.js: ${error.message}`);
  }
};

for (const dir of PACKAGES) {
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  if (!existsSync(join(dir, 'dist'))) {
    if (ALLOW_UNBUILT) {
      console.log(`skip ${manifest.name}: not built`);
    } else {
      failures.push(`${manifest.name}: not built`);
    }
    continue;
  }
  if (manifest.name === '@askdialog/tracker') {
    verifyTrackerScript(dir);
  }
  const files = [manifest.main, manifest.module, manifest.types, ...targets(manifest.exports)].filter(Boolean);
  for (const file of new Set(files)) {
    if (!existsSync(join(dir, file))) {
      failures.push(`${manifest.name}: ${file} is declared but not built`);
    }
  }
  // Self-reference resolves the package's own exports map, its require condition included.
  const require = createRequire(join(process.cwd(), dir, 'package.json'));
  if (manifest.name === '@askdialog/dialog-sdk') {
    // Bundling the entire namespace masks a missing initializer under tree shaking.
    const { outputFiles } = require('esbuild').buildSync({
      stdin: {
        resolveDir: join(process.cwd(), dir),
        contents: 'import { Dialog } from "@askdialog/dialog-sdk"; globalThis.Dialog = Dialog;',
      },
      bundle: true,
      write: false,
    });
    const context = {};
    runInNewContext(outputFiles[0].text, context);
    assert.equal(typeof context.Dialog, 'function', 'Dialog must survive a named import');
  }
  for (const [subpath, value] of Object.entries(manifest.exports ?? {})) {
    if (typeof value === 'string' && !value.endsWith('.js') && !value.endsWith('.cjs')) {
      continue;
    }
    const specifier = subpath === '.' ? manifest.name : `${manifest.name}/${subpath.slice(2)}`;
    try {
      const loaded = require(specifier);
      if (Object.keys(loaded).length === 0) {
        failures.push(`${specifier}: required with no exports`);
      } else {
        console.log(`ok ${specifier} (${Object.keys(loaded).length} exports)`);
      }
    } catch (error) {
      failures.push(`${specifier}: ${error.code ?? ''} ${error.message.split('\n')[0]}`);
    }
  }
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}
