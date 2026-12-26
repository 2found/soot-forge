#!/usr/bin/env node
// Writes the one plugin storage client into each plugin that keeps tables (--check: only says what differs).
// An installed plugin has no sibling to import, so it carries the file; it is never edited there.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
export const SOURCE = 'scripts/support/plugin_storage.mjs';
export const COPIES = ['plugins/crm', 'plugins/marketing', 'plugins/product-loop', 'plugins/small-business', 'plugins/voc', 'examples/lohi-marketing/plugins/lohi-ops']
  .map(dir => `${dir}/tools/lib/plugin-storage.mjs`);

/** The copies that are not the source, byte for byte. */
export function drift() {
  const source = readFileSync(join(root, SOURCE), 'utf8');
  return COPIES.filter(file => { try { return readFileSync(join(root, file), 'utf8') !== source; } catch { return true; } });
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  const stale = drift();
  if (process.argv.includes('--check')) {
    if (stale.length) { console.error(`not the current ${SOURCE}: ${stale.join(', ')}\nrun node scripts/sync-plugin-storage.mjs`); process.exitCode = 1; }
  } else {
    const source = readFileSync(join(root, SOURCE), 'utf8');
    for (const file of stale) { writeFileSync(join(root, file), source); console.log(`wrote ${file}`); }
  }
}
