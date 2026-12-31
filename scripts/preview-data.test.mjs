// Every mini app comes with sample data (tests/preview.mjs), so it can be looked at and checked without Soot:
// `soot miniapps preview plugins/<id>` and `soot miniapps check plugins/<id>`. Here each case answers each read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const plugins = join(import.meta.dirname, '..', 'plugins');
for (const id of readdirSync(plugins)) {
  const file = join(plugins, id, 'soot-plugin.json');
  const miniapps = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).interface?.miniapps ?? [] : [];
  if (!miniapps.length) continue;
  test(`${id}: each case of its sample data answers each read`, async () => {
    const { cases } = await import(pathToFileURL(join(plugins, id, 'tests', 'preview.mjs')).href);
    assert.ok(cases.empty && cases.full, 'a mini app is looked at with nothing in it and with a full day');
    for (const [name, make] of Object.entries(cases)) {
      const answer = await make();
      for (const m of miniapps) for (const [query, { source, tool }] of Object.entries(m.data.queries ?? {})) {
        const call = { miniapp: m.id, mode: 'view', name: query, source, tool, input: {}, context: { miniapp: { soot: 'lead', miniapp: m.id, mode: 'view' }, viewer: { kind: 'operator', id: 'operator' } } };
        // A refusal that names its code is an answer too: this read had no input.
        const out = await Promise.resolve().then(() => answer(call)).catch(e => { if (e.code) return {}; throw e; });
        assert.ok(out === undefined || typeof out === 'object', `${name}: ${m.id}.${query}`);
      }
    }
  });
}
