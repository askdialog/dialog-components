// Checks built package entries for CommonJS consumers and classic scripts.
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
  const window = { dialogLayer: [] };
  const originalPush = window.dialogLayer.push;
  try {
    const script = readFileSync(join(dir, 'dist/tracker.js'), 'utf8');
    runInNewContext(script, { window });
    const wrappedPush = window.dialogLayer.push;
    runInNewContext(script, { window });
    if (wrappedPush === originalPush || window.dialogLayer.push !== wrappedPush) {
      failures.push('dist/tracker.js: expected one dialogLayer listener');
    } else {
      console.log('ok dist/tracker.js (classic script)');
    }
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
