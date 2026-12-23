// Every tool that used to assume one product takes an optional `product` that defaults to the run's SOOT_PROJECT, and works
// per product. With neither, a single-product deployment behaves as before (the other test files).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { world, ITEM, DAY, PAGE } from './loop-world.mjs';
import { startBoardApi, fakeBbs, scratchRepo, KEY } from './loop-fixtures.mjs';

const OTHER_KEY = 'novel-product-key-1234';
const home = await startBoardApi();
const novel = await startBoardApi({ key: OTHER_KEY });
novel.over = { product: 'studio' };
after(() => { home.close(); novel.close(); });
const env = { SCOREBOARD_URL: home.url, PRODUCT_ADMIN_KEY: KEY, SCOREBOARD_URLS: `studio=${novel.url}`, SCOREBOARD_KEYS: `studio=${OTHER_KEY}` };

test('scoreboard_sync: product (input or SOOT_PROJECT) reads only that product\'s source; none reads all', async () => {
  home.calls.length = 0; novel.calls.length = 0;
  const w = world({ env });
  const one = await w.call('scoreboard_sync', { product: 'studio' });
  assert.equal(one.done, true);
  assert.ok(novel.calls.length && !home.calls.length, 'only the studio board was fetched');
  assert.deepEqual(w.rows('scoreboard').map(r => r.product), ['studio']);
  assert.ok(novel.calls.every(c => c.key === OTHER_KEY));
  // The run's own product does the same without the model saying it; the single SCOREBOARD_URL is the host's.
  novel.calls.length = 0;
  const run = world({ env: { ...env, SOOT_PROJECT: 'shop' } });
  await run.call('scoreboard_sync');
  assert.ok(home.calls.length && !novel.calls.length, 'the host board only');
  // Everything, as before.
  novel.calls.length = 0; home.calls.length = 0;
  await world({ env }).call('scoreboard_sync');
  assert.ok(home.calls.length && novel.calls.length);
});

test('scoreboard_sync: a product with no source is a quiet skip naming it; a malformed product is refused', async () => {
  home.calls.length = 0; novel.calls.length = 0;
  const w = world({ env });
  await w.call('scoreboard_sync');
  const out = await w.call('scoreboard_sync', { product: 'trysoot' });
  assert.deepEqual([out.skipped, out.reason, out.product, out.notify], [true, 'no_source_for_product', 'trysoot', false]);
  await assert.rejects(w.call('scoreboard_sync', { product: 'Not A Product' }), /product là mã sản phẩm/);
});

test('digest_save: the digest\'s product fills items that omit theirs; an item of another product is refused (all or none)', async () => {
  const w = world({ env: { ...env, SOOT_PROJECT: 'studio' } });
  const { product, ...bare } = ITEM.content;
  const ok = await w.call('digest_save', { opportunities: [bare] });
  assert.equal(ok.saved.length, 1);
  assert.equal(w.rows('opportunities')[0].product, 'studio');
  assert.equal(w.rows('topics')[0].product, 'studio');
  await assert.rejects(w.call('digest_save', { opportunities: [{ ...bare, title: 'Mục khác của studio' }, ITEM.product] }), /#2 product shop không phải studio/);
  assert.equal(w.rows('opportunities').length, 1, 'nothing of the refused batch was saved');
  // An explicit input product wins over nothing and is checked the same way.
  const free = world();
  await free.call('digest_save', { product: 'shop', opportunities: [{ ...bare }] });
  assert.equal(free.rows('opportunities')[0].product, 'shop');
  // Without any product, an item still needs its own (single-product deployments unchanged).
  await assert.rejects(free.call('digest_save', { opportunities: [{ ...bare, title: 'Không có sản phẩm nào' }] }), /product là mã sản phẩm/);
});

test('opportunities_card and topic_next serve one product; the card of one product never settles another\'s', async () => {
  const w = world({ env });
  await w.call('digest_save', { opportunities: [ITEM.product, { ...ITEM.product, product: 'studio', title: 'Dịch lại chương lỗi tự động' }, ITEM.content, { ...ITEM.content, product: 'studio', title: 'Giày ngôn tình dịch full', query: 'giày ngôn tình dịch' }] });
  const all = await w.call('opportunities_card');
  assert.equal(all.waiting, 2);
  const shop = await w.call('opportunities_card', { product: 'shop' });
  const novel2 = await w.call('opportunities_card', { product: 'studio' });
  assert.deepEqual([shop.waiting, novel2.waiting], [1, 1]);
  assert.equal(shop.raise.group, 'sb:proposals:shop');
  assert.notEqual(shop.raise.id, novel2.raise.id);
  await w.call('decide', { id: w.rows('opportunities').find(o => o.product === 'studio' && o.kind === 'product').ref, decision: 'later' });
  const after2 = await w.call('opportunities_card', { product: 'studio' });
  assert.deepEqual(after2.settle, ['sb:proposals:studio']);
  assert.equal((await w.call('opportunities_card', { product: 'shop' })).waiting, 1, 'shop still waits');
  // topic_next hands out the product's own topic.
  const t = await w.call('topic_next', { product: 'studio' });
  assert.equal(t.query, 'giày ngôn tình dịch');
  assert.equal((await w.call('topic_next', { product: 'studio' })).query, undefined, 'no other studio topic queued');
  assert.equal((await w.call('topic_next', {})).query, 'giày chạy bộ nam');
});

test('review: a product scores only its own decisions', async () => {
  const w = world({ env });
  await w.call('scoreboard_sync');
  await w.call('digest_save', { opportunities: [ITEM.content, { ...ITEM.content, product: 'studio', title: 'Giày ngôn tình dịch full', query: 'giày ngôn tình dịch' }] });
  w.now += 40 * DAY;
  const out = await w.call('review', { product: 'studio' });
  assert.ok(!JSON.stringify(out).includes('giày chạy bộ'));
  const open = w.rows('decisions').filter(d => !d.reviewed_at);
  assert.equal(open.length, 2, 'content posts wait for their own signal; nothing of shop was touched');
  assert.equal(out.waiting, 1, 'only the studio decision was looked at');
});

test('metrics_record defaults its product to SOOT_PROJECT; with neither it refuses', async () => {
  const w = world({ env: { SOOT_PROJECT: 'acme' } });
  const rec = await w.call('metrics_record', { period: { from: '2026-11-02', to: '2026-11-08' }, metrics: [{ key: 'mrr_usd', value: 10 }] });
  assert.equal(rec.product, 'acme');
  const bare = world();
  await assert.rejects(bare.call('metrics_record', { metrics: [{ key: 'mrr_usd', value: 10 }] }), /product là mã sản phẩm/);
});

test('signals and overview_view default to the run\'s product; the page narrows and says what it left out', async () => {
  const w = world({ env });
  await w.call('scoreboard_sync');
  await w.call('digest_save', { opportunities: [ITEM.product, { ...ITEM.product, product: 'studio', title: 'Dịch lại chương lỗi tự động' }] });
  const run = w;
  run.env.SOOT_PROJECT = 'studio';
  const sig = await run.call('signals');
  assert.equal(sig.packet.product, 'studio');
  assert.deepEqual(sig.packet.waiting.map(x => x.title), ['Dịch lại chương lỗi tự động']);
  const view = await run.call('overview_view', { project: 'studio' }, PAGE);
  assert.deepEqual(view.products.map(p => p.id), ['studio']);
  assert.deepEqual([...new Set(view.waiting.map(x => x.product))], ['studio']);
});

test('team_watch and goals_checkin accept a product and ignore the others', async () => {
  const b = fakeBbs(), repo = scratchRepo();
  const w = world({ env: { ...env, BBS_BIN: b.bin } });
  await w.store.insert('handoffs', { opportunity: 'OP-00000001', product: 'shop', repo, state: 'spawned', ticket: 'bs-shop0001' });
  await w.store.insert('handoffs', { opportunity: 'OP-00000002', product: 'studio', repo: scratchRepo(), state: 'spawned', ticket: 'bs-studi001' });
  for (const t of ['bs-shop0001', 'bs-studi001']) b.ticket(t, { status: 'in_progress' });
  // A product with no rows of its own is done before it needs bbs.
  assert.deepEqual(await w.call('team_watch', { product: 'trysoot' }), { done: true });
  assert.equal(b.calls().length, 0);
  assert.deepEqual((await w.call('team_watch', { product: 'studio' })).changed, [{ ref: 'OP-00000002', state: 'building' }]);
  assert.deepEqual([...new Set(b.calls().map(c => c.ticket))], ['bs-studi001'], 'the other product\'s ticket is not read');
  assert.equal(w.rows('handoffs').find(h => h.product === 'shop').state, 'spawned');
  assert.deepEqual((await w.call('team_watch', { product: 'shop' })).changed, [{ ref: 'OP-00000001', state: 'building' }]);
  const g = await w.call('goals_checkin', { product: 'studio' });
  assert.equal(g.done, true, 'no active goal: nothing to do, whatever the product');
});
