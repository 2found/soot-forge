// Radar sources per product from <product>/radar.json in the library, read on every run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../tools/marketing.mjs';
import { productRadar, parseRadar } from '../tools/lib/radar-products.mjs';
import { fakeStore } from './fake-store.mjs';

const T0 = Date.parse('2026-12-14T00:00:00Z');
const H = 3_600_000;
const feed = items => `<rss version="2.0"><channel>${items.map(([t, u]) => `<item><title>${t}</title><link>${u}</link></item>`).join('')}</channel></rss>`;
const library = (products, radar = {}) => {
  const root = mkdtempSync(join(tmpdir(), 'radar-'));
  writeFileSync(join(root, 'products.json'), JSON.stringify(products.map(id => ({ id }))));
  for (const [id, body] of Object.entries(radar)) { mkdirSync(join(root, id), { recursive: true }); writeFileSync(join(root, id, 'radar.json'), typeof body === 'string' ? body : JSON.stringify(body)); }
  return root;
};
const world = env => {
  const w = { now: T0, env, store: fakeStore({ clock: () => w.now }), feeds: {}, offline: false, hits: [] };
  w.fetch = async url => { w.hits.push(url); if (w.offline) throw new TypeError('fetch failed'); const b = w.feeds[url]; return b === undefined ? { ok: false, status: 404, text: async () => '' } : { ok: true, status: 200, text: async () => b }; };
  w.call = (input = {}) => run('radar_read', { input }, { store: w.store, now: w.now, env: w.env, fetchImpl: w.fetch });
  return w;
};
const A = { key: 'alpha-news', url: 'https://a.example/feed' }, B = { key: 'beta-news', url: 'https://b.example/feed' };

test('every product\'s radar.json is read: sources and signals carry the product, keywords stay per product', async () => {
  const root = library(['alpha', 'beta', 'gamma'], { alpha: { sources: [A], keywords: ['truyện'] }, beta: { sources: [B], keywords: ['phim'] } });
  const w = world({ MARKETING_ROOT: root });
  w.feeds[A.url] = feed([['Truyện hay', 'https://a.example/1'], ['Phim mới', 'https://a.example/2']]);
  w.feeds[B.url] = feed([['Truyện hay', 'https://b.example/1'], ['Phim mới', 'https://b.example/2']]);
  const out = await w.call({ per_call: 5 });
  assert.deepEqual(out.read.map(r => [r.source, r.new]).sort(), [['alpha-news', 1], ['beta-news', 1]]);
  const sig = await w.store.query('signals', [], { limit: 20 });
  assert.deepEqual(sig.filter(s => s.state === 'new').map(s => [s.product, s.title]).sort(), [['alpha', 'Truyện hay'], ['beta', 'Phim mới']]);
  assert.deepEqual((await w.store.query('sources', [], { limit: 10 })).map(r => [r.key, r.product]).sort(), [['alpha-news', 'alpha'], ['beta-news', 'beta']]);
});

test('radar.json is read on each run: a source added later is picked up, one retired there is switched off', async () => {
  const root = library(['alpha'], { alpha: { sources: [A] } });
  const w = world({ MARKETING_ROOT: root });
  w.feeds[A.url] = feed([['x', 'https://a.example/1']]); w.feeds[B.url] = feed([['y', 'https://b.example/1']]);
  await w.call();
  writeFileSync(join(root, 'alpha', 'radar.json'), JSON.stringify({ sources: [A, B], retire: [] }));
  w.now += 7 * H;
  const second = await w.call({ per_call: 5 });
  assert.ok(second.read.some(r => r.source === 'beta-news'));
  writeFileSync(join(root, 'alpha', 'radar.json'), JSON.stringify({ sources: [A], retire: ['beta-news'] }));
  w.now += 7 * H;
  const third = await w.call({ per_call: 5 });
  assert.deepEqual(third.retired, ['beta-news']);
  assert.ok(!third.read.some(r => r.source === 'beta-news'));
});

test('a source disabled only by network errors is armed again when radar.json lists it; one an HTTP answer killed, or retired, stays off', async () => {
  const root = library(['alpha'], { alpha: { sources: [A, B, { key: 'gone-feed', url: 'https://g.example/feed' }] } });
  const w = world({ MARKETING_ROOT: root });
  await w.call({ per_call: 1 });
  const off = (key, last_error, fails) => w.store.update('sources', [{ column: 'key', op: 'eq', value: key }], { disabled_at: new Date(T0).toISOString(), last_error, fails });
  await off('alpha-news', 'unreachable', 0);
  await off('beta-news', 'timeout', 0);
  await off('gone-feed', 'HTTP 404', 3);
  w.feeds[A.url] = feed([['x', 'https://a.example/1']]); w.feeds[B.url] = feed([['y', 'https://b.example/1']]);
  w.now += 7 * H;
  const out = await w.call({ per_call: 5 });
  assert.deepEqual(out.rearmed.sort(), ['alpha-news', 'beta-news']);
  const row = key => w.store.one('sources', [{ column: 'key', op: 'eq', value: key }]);
  assert.equal((await row('alpha-news')).disabled_at, null);
  assert.ok((await row('gone-feed')).disabled_at, 'a 404 is the source\'s own fault');
});

test('non-happy: no library, no radar.json, a broken file or a key another product owns never stop the others', async () => {
  assert.deepEqual((await productRadar({})).seeds, []);
  assert.deepEqual((await productRadar({ MARKETING_ROOT: '/nonexistent/lib' })).seeds, []);
  const root = library(['alpha', 'beta', 'gamma', 'delta'], { alpha: { sources: [A] }, beta: '{not json', gamma: { sources: [A, { key: 'Bad Key', url: 'http://x' }] }, delta: [] });
  const cfg = await productRadar({ MARKETING_ROOT: root });
  assert.deepEqual(cfg.seeds.map(s => [s.key, s.product]), [['alpha-news', 'alpha']]);
  assert.deepEqual(cfg.problems.map(p => p.product).sort(), ['beta', 'delta', 'gamma', 'gamma']);
  const w = world({ MARKETING_ROOT: root });
  w.feeds[A.url] = feed([['x', 'https://a.example/1']]);
  const out = await w.call();
  assert.equal(out.read[0].source, 'alpha-news');
  assert.ok(out.config_problems.length >= 3);
  assert.equal(parseRadar('[]').problem !== undefined, true);
});

test('a network outage rests every source and disables none, then a later run reads them (transient errors never kill a source)', async () => {
  const root = library(['alpha'], { alpha: { sources: [A] } });
  const w = world({ MARKETING_ROOT: root });
  w.offline = true;
  for (let i = 0; i < 5; i++) { await w.call(); w.now += 7 * H; }
  const row = await w.store.one('sources', [{ column: 'key', op: 'eq', value: 'alpha-news' }]);
  assert.equal(row.disabled_at, null);
  w.offline = false; w.feeds[A.url] = feed([['x', 'https://a.example/1']]);
  assert.equal((await w.call()).new_total, 1);
});

test('non-happy: a source an HTTP answer or retire switched off keeps that reason through a network blip, so radar.json never re-arms it', async () => {
  const root = library(['alpha'], { alpha: { sources: [A, B] } });
  const w = world({ MARKETING_ROOT: root });
  await w.call({ per_call: 5 });
  const set = (key, v) => w.store.update('sources', [{ column: 'key', op: 'eq', value: key }], v);
  const row = key => w.store.one('sources', [{ column: 'key', op: 'eq', value: key }]);
  await set('alpha-news', { disabled_at: new Date(T0).toISOString(), last_error: 'HTTP 404', fails: 3 });
  await set('beta-news', { disabled_at: new Date(T0).toISOString(), last_error: 'unreachable', fails: 0 });
  const retired = await w.call({ per_call: 0, retire: ['beta-news'] }); // off after a blip, then retired on purpose
  assert.deepEqual(retired.retired, ['beta-news']);
  assert.equal((await row('beta-news')).last_error, 'retired');
  w.now += 15 * 24 * H; // alpha's retry is due
  w.offline = true;
  const blip = await w.call({ per_call: 5 });
  assert.ok(blip.read.some(r => r.source === 'alpha-news' && r.retried && r.error === 'unreachable'));
  assert.equal((await row('alpha-news')).last_error, 'HTTP 404', 'the retry\'s network error says nothing about the source');
  w.offline = false;
  w.now += 7 * H;
  const out = await w.call({ per_call: 5 });
  assert.deepEqual(out.rearmed ?? [], []);
  assert.ok((await row('beta-news')).disabled_at, 'a retired source is never re-armed, whatever made it go off first');
});

test('a signal is about the product its source belongs to now: a source moved, or retired by the product that owned it, takes its signals along', async () => {
  const root = library(['alpha', 'beta'], { alpha: { sources: [A] }, beta: { retire: ['old-feed'] } });
  const w = world({ MARKETING_ROOT: root });
  w.feeds[A.url] = feed([['x', 'https://a.example/1']]);
  await w.store.insert('sources', { key: 'old-feed', kind: 'feed', url: 'https://o.example/feed' });
  await w.store.insert('signals', { ref: 'RS-000000OLD', source: 'old-feed', title: 'old', url: 'https://o.example/1', state: 'kept', note: 'angle', found_at: new Date(T0).toISOString() });
  await w.call({ per_call: 5 });
  const list = (product, state) => run('signals_list', { input: { state } }, { store: w.store, env: { SOOT_TEAM: product } }).then(r => r.signals.map(s => s.title));
  assert.deepEqual([await list('alpha', 'kept'), await list('beta', 'kept')], [[], ['old']]);
  assert.deepEqual([await list('alpha', 'new'), await list('beta', 'new')], [['x'], []]);
  // The founder moves the source to another product: what it already found moves too, and a grade writes it down.
  writeFileSync(join(root, 'alpha', 'radar.json'), JSON.stringify({ sources: [] }));
  writeFileSync(join(root, 'beta', 'radar.json'), JSON.stringify({ sources: [A], retire: ['old-feed'] }));
  await w.call({ per_call: 1 });
  assert.deepEqual([await list('alpha', 'new'), await list('beta', 'new')], [[], ['x']]);
  const ref = (await w.store.query('signals', [], { limit: 9 })).find(s => s.title === 'x').ref;
  await run('signals_mark', { input: { items: [{ ref, state: 'kept', note: 'angle', score: 2, action: 'video' }] } }, { store: w.store, env: {} });
  assert.equal((await w.store.one('signals', [{ column: 'ref', op: 'eq', value: ref }])).product, 'beta');
});

test('signals_list counts the product\'s own signals: one of no product is shown, and is no reason to wake the weekly grade', async () => {
  const w = world({ MARKETING_ROOT: library(['alpha'], { alpha: { sources: [A] } }) });
  await w.store.insert('signals', { ref: 'RS-00000NONE', source: 'lost-feed', title: 'none', url: 'https://n.example/1', state: 'kept', note: 'angle', found_at: new Date(T0).toISOString() });
  const ask = project => run('signals_list', { input: { state: 'kept' } }, { store: w.store, env: { SOOT_TEAM: project } });
  assert.deepEqual([(await ask('alpha')).signals.length, (await ask('alpha')).own, (await ask(null)).own], [1, 0, undefined]);
  await w.store.insert('signals', { ref: 'RS-00000ALPH', source: 'a-feed', product: 'alpha', title: 'mine', url: 'https://n.example/2', state: 'kept', note: 'angle', found_at: new Date(T0).toISOString() });
  assert.deepEqual([(await ask('alpha')).signals.length, (await ask('alpha')).own], [2, 1]);
});
