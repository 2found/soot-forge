// A host shows a screen when the page says `ready`, and sends nothing before. A page that never says it loads
// without an error and stays blank, so every screen the forge ships is
// checked here: it loads the app's kit first (_kit/miniapp.js says it by itself),
// and carries no copy of the bridge the kit already speaks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const plugins = join(import.meta.dirname, '..', 'plugins');
const screens = readdirSync(plugins).flatMap(id => {
  const file = join(plugins, id, 'soot-plugin.json');
  const miniapps = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).interface?.miniapps ?? [] : [];
  return miniapps.map(p => ({ name: `${id}:${p.id}`, folder: join(plugins, id, p.bundle) }));
});

test('every screen tells the app it is ready', () => {
  assert.ok(screens.length >= 5, `found ${screens.length} screens`);
  for (const { name, folder } of screens) {
    const html = readFileSync(join(folder, 'index.html'), 'utf8');
    const scripts = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(m => m[1]);
    assert.equal(scripts[0], '_kit/miniapp.js', `${name} never says it is ready`);
    for (const src of scripts.slice(1)) assert.doesNotMatch(readFileSync(join(folder, src), 'utf8'), /\bpostMessage\(/, `${name} speaks to the app past the kit (${src})`);
  }
});
