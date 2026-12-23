// Products (storage v4): rows carry their product, old rows belong to the host's, the page narrows to one product and
// says what it leaves out, one or many scoreboard sources, numbers a Soot records, labels and units from the data.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { world, ITEM, DAY, PAGE } from './loop-world.mjs';
import { startBoardApi, fakeBbs, scratchRepo, KEY } from './loop-fixtures.mjs';
import { scoreboardSources, northStarOf, adoptProducts } from '../tools/lib/products.mjs';

const api = await startBoardApi();
const other = await startBoardApi();
other.over = { product: 'ignored-label', metrics: { revenue_vnd: { label: 'Doanh thu', unit: 'vnd', value: 300_000, previous: 400_000 }, signups: { label: 'x', unit: 'count', value: 40, previous: 38 } } };
after(() => { api.close(); other.close(); });
const view = (w, input = {}) => w.call('overview_view', input, PAGE);
const act = (w, input) => w.call('overview_action', input, PAGE);
const SACH = { ...ITEM.product, title: 'Gói đọc thử 3 ngày', product: 'sach-hay', summary: 'Cho người mới đọc thử ba ngày trước khi trả tiền để tăng người nạp lần đầu.', target_outcome: 'first_payers', expected_delta: 4 };
const CTX = [{ id: 'shop', name: 'Shop Giày' }, { id: 'sach-hay', name: 'Sách Hay' }];

test('sources: SCOREBOARD_URL stays the single source with its old keys; SCOREBOARD_URLS adds one per product, a bad entry is skipped', () => {
  const { sources, bad } = scoreboardSources({ SCOREBOARD_URL: 'https://a.example/s', SCOREBOARD_URLS: 'sach-hay=https://b.example/s\nnope, x=http://evil.example/s,sach-hay=https://c.example/s' });
  assert.deepEqual(sources.map(s => [s.product, s.url.host, s.legacy]), [['sach-hay', 'b.example', false], [null, 'a.example', true]]);
  assert.equal(bad.length, 3, 'no "=", plain http to another host, a second entry for the same product');
  assert.equal(northStarOf({ NORTH_STAR: 'signups,sach-hay=first_payers' }, 'sach-hay'), 'first_payers');
  assert.equal(northStarOf({ NORTH_STAR: 'signups,sach-hay=first_payers' }, 'shop'), 'signups');
  assert.equal(northStarOf({}, 'shop'), null);
});

test('back-compat: rows from storage v3 have no product; they read as the host product, are labeled on the next sync, never dropped', async () => {
  const w = world({ env: { SCOREBOARD_URL: api.url, PRODUCT_ADMIN_KEY: KEY } });
  // What a v3 install left: an opportunity with a product, its decision, handoff and topic without one, and a decision
  // whose opportunity is gone.
  await w.store.insert('opportunities', { ref: 'OP-AAAA0001', title: 'Cũ', product: 'shop', kind: 'product', state: 'go', summary: 's', target_outcome: 'signups', expected_delta: 5, check_after_days: 7 });
  await w.store.insert('decisions', { at: new Date(w.now - DAY).toISOString(), stage: 'gate', opportunity_ref: 'OP-AAAA0001', decision: 'go', by: 'person', target_outcome: 'signups', expected_delta: 5, check_after_days: 7 });
  await w.store.insert('decisions', { at: new Date(w.now - DAY).toISOString(), stage: 'gate', opportunity_ref: 'OP-GONE0000', decision: 'drop', by: 'person', target_outcome: 'signups', expected_delta: 5, check_after_days: 7 });
  await w.store.insert('handoffs', { opportunity: 'OP-AAAA0001', state: 'no_repo', repo: null, note: 'old' });
  await w.store.insert('topics', { query: 'cũ', opportunity_ref: 'OP-GONE0000', kind: 'content', state: 'written' });
  assert.ok([...w.rows('decisions'), ...w.rows('handoffs'), ...w.rows('topics')].every(r => r.product === null));

  // Before any sync the host is unknown: the opportunity's product still places its rows, and a read tool labels nothing.
  const v = await view(w, { project: 'shop', history: true });
  assert.deepEqual([v.waiting.map(x => x.kind), v.history.length], [['task'], 1], 'no_repo with no repo is a task');
  assert.ok(w.rows('decisions').every(r => r.product === null), 'a read tool labels nothing');

  // The single SCOREBOARD_URL sync learns the host from its board (product "shop") and labels the old rows.
  const out = await w.call('scoreboard_sync');
  assert.equal(out.done, true);
  assert.equal(w.rows('state').find(r => r.key === 'host_product').value, 'shop');
  assert.ok(w.rows('state').find(r => r.key === 'sync'), 'the single source keeps its sync key');
  assert.match(w.rows('scoreboard')[0].key, /^\d{4}-\d{2}-\d{2}\.\.\d{4}-\d{2}-\d{2}$/, 'and its row key');
  assert.deepEqual([...w.rows('decisions'), ...w.rows('handoffs'), ...w.rows('topics')].map(r => r.product), ['shop', 'shop', 'shop', 'shop']);
  assert.equal(w.rows('decisions').length, 2, 'nothing dropped');
  assert.equal(await adoptProducts(w.store, 'shop'), 0, 'idempotent');
});

test('new rows carry their product; scope narrows every section and counts what it leaves out', async () => {
  const w = world({ env: { SCOREBOARD_URL: api.url, PRODUCT_ADMIN_KEY: KEY, SCOREBOARD_URLS: `sach-hay=${other.url}`, SCOREBOARD_KEYS: `sach-hay=${KEY}`, PRODUCT_REPO: scratchRepo(), BBS_BIN: fakeBbs().bin } });
  await w.call('scoreboard_sync');
  await w.call('digest_save', { opportunities: [ITEM.content, ITEM.product, SACH] });
  const sachRef = w.rows('opportunities').find(o => o.product === 'sach-hay').ref;
  await act(w, { op: 'go', id: sachRef});
  assert.equal(w.rows('handoffs')[0].product, 'sach-hay');
  assert.ok(w.rows('decisions').every(d => d.product), 'every decision names its product');
  assert.equal(w.rows('topics')[0].product, 'shop');

  // One product: only its own rows and numbers.
  const shop = await view(w, { project: 'shop', projects: CTX });
  assert.deepEqual(shop.products.map(p => [p.id, p.name]), [['shop', 'Shop Giày']]);
  assert.deepEqual([shop.waiting.map(x => x.kind), shop.running, shop.topics.queued], [['opportunity'], [], 1]);
  assert.equal(shop.products[0].numbers.find(n => n.key === 'revenue_vnd').value, 1_200_000);

  const sach = await view(w, { project: 'sach-hay', projects: CTX });
  assert.equal(sach.products[0].numbers.find(n => n.key === 'revenue_vnd').value, 300_000, 'the mapped source feeds its own product');
  assert.deepEqual([sach.waiting, sach.running.map(r => [r.product, r.stage])], [[], [['sach-hay', 'building']]]);
  assert.ok(w.rows('scoreboard').some(r => r.key.startsWith('sach-hay|') && r.product === 'sach-hay'), 'the mapping wins over the board label');
  assert.ok(w.rows('state').some(r => r.key === 'sync:sach-hay'));

  // Every product, in Nest's order with Nest's names; a project with nothing here is not a product of the page.
  const all = await view(w, { projects: [...CTX, { id: 'moi', name: 'Mới' }] });
  assert.deepEqual(all.products.map(p => p.name), ['Shop Giày', 'Sách Hay']);
  assert.deepEqual([all.waiting.length, all.running.length], [1, 1]);
  const empty = await view(w, { project: 'moi', projects: [{ id: 'moi', name: 'Mới' }] });
  assert.deepEqual([empty.products.map(p => [p.id, p.has_source, p.period, p.numbers]), empty.waiting, empty.running], [[['moi', false, null, []]], [], []]);
});

test('a refused key on one product source shows on that product, not on the other', async () => {
  const w = world({ env: { SCOREBOARD_URL: api.url, PRODUCT_ADMIN_KEY: KEY, SCOREBOARD_URLS: `sach-hay=${other.url}`, SCOREBOARD_KEYS: `sach-hay=${KEY}` } });
  other.mode = 'forbidden';
  try {
    const out = await w.call('scoreboard_sync');
    assert.equal(out.done, true, 'one source still read');
    assert.deepEqual(out.sources.map(s => [s.product ?? 'shop', s.ok]), [['sach-hay', false], ['shop', true]]);
    const errors = Object.fromEntries((await view(w)).products.map(p => [p.id, p.source_error]));
    assert.deepEqual(errors, { shop: null, 'sach-hay': 'forbidden' });
  } finally { other.mode = 'ok'; }
});

test('no scoreboard address: a Soot records numbers (metrics_record) with its own labels, units, targets and north star', async () => {
  const w = world({ env: {} });
  assert.deepEqual((await view(w)).products, [], 'nothing yet: the page asks for a source');
  assert.equal((await w.call('scoreboard_sync')).skipped, true, 'no address is still a quiet skip');
  const prev = { from: '2026-10-26', to: '2026-11-01' }, cur = { from: '2026-11-02', to: '2026-11-08' };
  await w.call('metrics_record', { product: 'acme', period: prev, metrics: [{ key: 'mrr_usd', value: 9000, unit: 'usd', label: 'MRR' }] });
  const out = await w.call('metrics_record', { product: 'acme', period: cur, source: 'Stripe export', metrics: [
    { key: 'mrr_usd', value: 9900, unit: 'usd', label: 'MRR', target: 12000, north_star: true },
    { key: 'churn_pct', value: 3.1, previous: 2.5, unit: 'percent', label: 'Churn', good: 'down' },
    { key: 'signups', value: 50, previous: 40 },
  ] }, { soot: 'acme-lead' });
  assert.deepEqual(out, { ok: true, saved: 3, product: 'acme', period: '2026-11-02..2026-11-08' });
  const [p] = (await view(w, { project: 'acme' })).products, of = k => p.numbers.find(x => x.key === k);
  assert.deepEqual([p.has_source, p.source_error, p.period], [true, null, cur]);
  assert.deepEqual(p.numbers[0], { key: 'mrr_usd', label: 'MRR', unit: 'usd', good: 'up', value: 9900, previous: 9000, pct: 10 }, 'the north star comes first');
  assert.deepEqual([of('churn_pct').label, of('churn_pct').unit, of('churn_pct').good, of('churn_pct').pct], ['Churn', 'percent', 'down', 24]);
  assert.equal(of('signups').label, 'Đăng ký mới', 'a contract key keeps its default words');
  // Writing the same period again replaces it, one row per metric.
  await w.call('metrics_record', { product: 'acme', period: cur, metrics: [{ key: 'signups', value: 55 }] });
  assert.equal(w.rows('metrics').filter(r => r.metric === 'signups').length, 1);
  assert.equal(w.rows('metrics').find(r => r.metric === 'mrr_usd' && r.period_to === cur.to).recorded_by, 'acme-lead');
  // The digest reads the recorded board when there is no address.
  const sig = await w.call('signals');
  assert.ok(sig.packet.metrics.some(m => m.k === 'mrr_usd' && m.u === 'usd'));
  // NORTH_STAR wins over the recorded flag.
  w.env.NORTH_STAR = 'acme=signups';
  assert.equal((await view(w, { project: 'acme' })).products[0].numbers[0].key, 'signups');
  await assert.rejects(w.call('metrics_record', { product: 'Acme!', metrics: [{ key: 'x', value: 1 }] }), /product/);
  await assert.rejects(w.call('metrics_record', { product: 'acme', metrics: [{ key: 'x', value: 'many' }, { key: 'x', value: 1 }] }), /tất cả hoặc không/);
  await assert.rejects(w.call('metrics_record', { product: 'acme', period: { from: '2026-01-01', to: '2026-03-01' }, metrics: [{ key: 'x', value: 1 }] }), /31 ngày/);
  for (const bad of [{ from: '2026-02-30', to: '2026-03-01' }, { from: '2026-11-02', to: '2026-13-01' }]) await assert.rejects(w.call('metrics_record', { product: 'acme', period: bad, metrics: [{ key: 'x', value: 1 }] }), /31 ngày/);
});

test('a period of the HTTP board is filled by the recorded keys it lacks; its own number wins', async () => {
  const w = world({ env: { SCOREBOARD_URL: api.url, PRODUCT_ADMIN_KEY: KEY } });
  await w.call('scoreboard_sync');
  const { period_from: from, period_to: to } = w.rows('scoreboard')[0];
  await w.call('metrics_record', { product: 'shop', period: { from, to }, metrics: [{ key: 'nps', value: 41, label: 'NPS' }, { key: 'signups', value: 1 }] });
  const board = await w.call('board_read', { product: 'shop' });
  assert.equal(board.metrics.signups.value, 120);
  const { numbers } = (await view(w, { project: 'shop' })).products[0];
  assert.ok(numbers.length === 6 && new Set(numbers.map(n => n.key)).size === 6, 'the page shows six at most');
  assert.deepEqual([board.metrics.nps.value, board.metrics.nps.label], [41, 'NPS']);
});

test('decisions carry their verdict: hit, miss, waiting with its check day, or waiting for the release', async () => {
  const w = world({ env: {} });
  await w.call('metrics_record', { product: 'shop', metrics: [{ key: 'signups', value: 1 }] });
  const at = new Date(w.now - 10 * DAY).toISOString();
  await w.store.insert('opportunities', { ref: 'OP-00000001', title: 'Trúng', product: 'shop', kind: 'content', state: 'go' });
  await w.store.insert('opportunities', { ref: 'OP-00000002', title: 'Chờ phát hành', product: 'shop', kind: 'product', state: 'go' });
  await w.store.insert('decisions', { at, product: 'shop', opportunity_ref: 'OP-00000001', decision: 'go', by: 'soot', expected_delta: 10, actual_delta: 6, check_after_days: 7, reviewed_at: at });
  await w.store.insert('decisions', { at, product: 'shop', opportunity_ref: 'OP-00000002', decision: 'go', by: 'person', expected_delta: 10, check_after_days: 30 });
  await w.store.insert('handoffs', { opportunity: 'OP-00000002', product: 'shop', state: 'building' });
  const before = await view(w, { project: 'shop', history: true });
  assert.deepEqual(before.history.map(x => [x.id, x.verdict]), [['OP-00000002', null], ['OP-00000001', 'hit']]);
  assert.deepEqual(before.results.items.map(x => [x.id, x.verdict, x.expected, x.actual]), [['OP-00000001', 'hit', 10, 6]]);
  assert.deepEqual([before.results.hits, before.results.measured, before.results.next_check_at], [1, 1, null], 'an unreleased build has no measuring day');
  assert.deepEqual(before.running.map(r => [r.id, r.stage]), [['OP-00000002', 'building']]);
  await w.store.update('handoffs', [{ column: 'opportunity', op: 'eq', value: 'OP-00000002' }], { released_at: new Date(w.now).toISOString() });
  const after = await view(w, { project: 'shop' });
  assert.deepEqual(after.running.map(r => [r.id, r.stage, r.check_at]), [['OP-00000002', 'measuring', new Date(w.now + 30 * DAY).toISOString()]]);
  await w.store.update('handoffs', [{ column: 'opportunity', op: 'eq', value: 'OP-00000002' }], { released_at: new Date(w.now - 40 * DAY).toISOString() });
  const late = await view(w, { project: 'shop' });
  assert.deepEqual([late.running.length, late.results.next_check_at], [1, null], 'a day that has passed is never the next measuring day');
});

test('board source order: the product\'s own setting, then SCOREBOARD_URLS, then the one SCOREBOARD_URL, then recorded numbers', async () => {
  const boardOf = (value) => async () => new Response(JSON.stringify({ version: 1, range: { from: '2026-11-02', to: '2026-11-08' }, metrics: { signups: { label: 'Đăng ký', unit: 'count', value, previous: 1 } } }), { status: 200, headers: { 'content-type': 'application/json' } });
  const seen = [], values = { 'own.example': 1, 'mapped.example': 2, 'single.example': 3 };
  const fetchImpl = async (url, opts) => { const { host } = new URL(url); seen.push([host, opts.headers['X-API-Key']]); return boardOf(values[host])(); };
  const env = { SCOREBOARD_KEY: 'k-own', SCOREBOARD_URLS: 'shop=https://mapped.example/s', SCOREBOARD_KEYS: 'shop=k-mapped', SCOREBOARD_URL: 'https://single.example/s', PRODUCT_ADMIN_KEY: 'k-single', SOOT_PROJECT: 'shop' };
  const signups = async (args, over) => {
    const w = world({ env: Object.fromEntries(Object.entries({ ...env, ...over }).filter(([, v]) => v)), args, fetchImpl });
    await w.store.insert('state', { key: 'host_product', value: 'shop' });
    await w.call('metrics_record', { product: 'shop', period: { from: '2026-11-02', to: '2026-11-08' }, metrics: [{ key: 'signups', value: 4 }] });
    await w.call('scoreboard_sync', { product: 'shop' });
    return (await view(w, { project: 'shop' })).products[0].numbers.find(n => n.key === 'signups').value;
  };
  const own = ['SCOREBOARD_URL=https://own.example/s'];
  assert.equal(await signups(own), 1);
  assert.equal(await signups([]), 2);
  assert.equal(await signups([], { SCOREBOARD_URLS: '', SCOREBOARD_KEYS: '' }), 3);
  assert.equal(await signups([], { SCOREBOARD_URLS: '', SCOREBOARD_KEYS: '', SCOREBOARD_URL: '', PRODUCT_ADMIN_KEY: '' }), 4);
  assert.deepEqual(seen.map(([h, k]) => [h, k]), [['own.example', 'k-own'], ['mapped.example', 'k-mapped'], ['single.example', 'k-single']], 'one source per product, each with its own key');
});
