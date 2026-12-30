// The weekly review grades what the daily triage kept: score 0–3 and action on the signal row (storage 10), read back by
// signals_list per product. A grade that would make a piece from a weak signal is refused, all or nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../tools/marketing.mjs';
import { fakeStore } from './fake-store.mjs';

const world = () => {
  const store = fakeStore();
  const add = (ref, product, state = 'kept') => store.data.signals.push({ ref, source: 'feed-a', product, title: `t ${ref}`, url: `https://a.example/${ref}`, summary: 's', state, score: 7, note: 'angle', found_at: `2026-12-1${store.data.signals.length}T00:00:00Z` });
  store.data.signals ??= [];
  return { store, add, call: (name, input) => run(name, { input }, { store, env: {} }) };
};

test('signals_mark grades kept signals and signals_list shows the grade, per product', async () => {
  const w = world();
  w.add('RS-0000000A', 'acme');
  w.add('RS-0000000B', 'acme');
  w.add('RS-0000000C', 'beta');
  const out = await w.call('signals_mark', { items: [
    { ref: 'RS-0000000A', state: 'kept', note: 'readers ask how to compare', score: 3, action: 'blog' },
    { ref: 'RS-0000000B', state: 'kept', note: 'weak but rising', score: 1, action: 'watch' },
  ] });
  assert.deepEqual(out, { marked: 2, graded: 2 });
  const acme = await w.call('signals_list', { state: 'kept', product: 'acme' });
  assert.deepEqual(acme.signals.map(s => [s.ref, s.score, s.action, s.product]).sort(), [['RS-0000000A', 3, 'blog', 'acme'], ['RS-0000000B', 1, 'watch', 'acme']]);
  const all = await w.call('signals_list', { state: 'kept' });
  assert.equal(all.signals.length, 3);
  // An ungraded kept signal shows no grade (its stored score is the radar's relevance, not a grade).
  assert.equal(all.signals.find(s => s.ref === 'RS-0000000C').score, undefined);
  // A daily triage without a grade keeps the old shape.
  assert.deepEqual(await w.call('signals_mark', { items: [{ ref: 'RS-0000000C', state: 'dismissed' }] }), { marked: 1 });
});

test('signals_mark non-happy: a piece from a weak signal, a half grade or a bad score changes no row', async () => {
  const w = world();
  w.add('RS-0000000A', 'acme');
  w.add('RS-0000000B', 'acme');
  const before = JSON.stringify(w.store.data.signals);
  for (const [bad, code] of [
    [{ score: 1, action: 'video' }, /needs score 2 or 3/],
    [{ score: 2 }, /go together/],
    [{ action: 'blog' }, /go together/],
    [{ score: 4, action: 'blog' }, /go together/],
    [{ score: 2, action: 'podcast' }, /go together/],
  ]) {
    await assert.rejects(w.call('signals_mark', { items: [
      { ref: 'RS-0000000A', state: 'kept', note: 'ok', score: 3, action: 'blog' },
      { ref: 'RS-0000000B', state: 'kept', note: 'ok', ...bad },
    ] }), e => e.code === 'invalid_request' && code.test(e.message), JSON.stringify(bad));
  }
  assert.equal(JSON.stringify(w.store.data.signals), before, 'all or nothing');
});

test('the manifest: signals has an action column (storage 10), and both tools declare the grade', () => {
  const plugin = JSON.parse(readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8'));
  assert.ok(plugin.storage.version >= 10);
  const cols = plugin.storage.tables.find(t => t.name === 'signals').columns.map(c => c.name);
  assert.ok(cols.includes('score') && cols.includes('action'));
  const mark = plugin.tools.find(t => t.name === 'signals_mark').parameters.properties.items.items.properties;
  assert.deepEqual([mark.score.minimum, mark.score.maximum], [0, 3]);
  assert.deepEqual(mark.action.enum, ['blog', 'video', 'social', 'seo', 'watch', 'none']);
  assert.ok(plugin.tools.find(t => t.name === 'signals_list').parameters.properties.product);
});

test('signals_list in a run about one product: that product and the signals of no product; an asked product wins', async () => {
  const w = world();
  w.add('RS-0000000A', 'acme');
  w.add('RS-0000000B', 'beta');
  w.add('RS-0000000C', undefined);
  const inRun = (input, project) => run('signals_list', { input }, { store: w.store, env: { SOOT_TEAM: project } });
  const acme = await inRun({ state: 'kept' }, 'acme');
  assert.equal(acme.product, 'acme');
  assert.deepEqual(acme.signals.map(s => s.ref).sort(), ['RS-0000000A', 'RS-0000000C']);
  assert.equal(acme.more, 0);
  // An explicit product beats the run's, and keeps only that product's rows.
  assert.deepEqual((await inRun({ state: 'kept', product: 'beta' }, 'acme')).signals.map(s => s.ref), ['RS-0000000B']);
  // A run with no product sees everything; a malformed project is ignored, not a filter.
  assert.equal((await inRun({ state: 'kept' }, null)).signals.length, 3);
  assert.equal((await inRun({ state: 'kept' }, '../x')).signals.length, 3);
});
