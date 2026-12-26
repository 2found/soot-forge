// Every tool that used to assume one product takes an optional `product` that defaults to the run's SOOT_PROJECT, and works
// per product. With neither, a single-product deployment behaves as before (the other test files).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { world, ITEM, DAY, PAGE } from './loop-world.mjs';
import { startBoardApi, KEY } from './loop-fixtures.mjs';

const OTHER_KEY = 'novel-product-key-1234';
const home = await startBoardApi();
const novel = await startBoardApi({ key: OTHER_KEY });
novel.over = { product: 'studio' };
after(() => { home.close(); novel.close(); });
const boards = { shop: { url: home.url, key: KEY }, studio: { url: novel.url, key: OTHER_KEY } };

test('scoreboard_sync: a product (input or the run\'s) reads only its own address with its own key', async () => {
  home.calls.length = 0; novel.calls.length = 0;
  const w = world({ boards });
  assert.equal((await w.call('scoreboard_sync', { product: 'studio' })).done, true);
  assert.ok(novel.calls.length && !home.calls.length, 'only the studio board was fetched');
  assert.deepEqual(w.rows('scoreboard').map(r => r.product), ['studio']);
  assert.ok(novel.calls.every(c => c.key === OTHER_KEY));
  novel.calls.length = 0;
  await world({ boards, env: { SOOT_PROJECT: 'shop' } }).call('scoreboard_sync');
  assert.ok(home.calls.length && !novel.calls.length, 'the shop board only');
});

test('the address the host filled for the run\'s product is never read as another product\'s', async () => {
  home.calls.length = 0;
  const w = world({ boards });
  const out = await w.call('scoreboard_sync', { product: 'shop' }, { input: { product: 'studio' } });
  assert.deepEqual([out.skipped, out.product, home.calls.length, w.rows('scoreboard').length], [true, 'studio', 0, 0]);
});

test('scoreboard_sync: a product with no source is a quiet skip naming it; a malformed product is refused', async () => {
  home.calls.length = 0; novel.calls.length = 0;
  const w = world({ boards });
  const out = await w.call('scoreboard_sync', { product: 'trysoot' });
  assert.deepEqual([out.skipped, out.reason, out.product, out.notify], [true, 'no_source_for_product', 'trysoot', false]);
  await assert.rejects(w.call('scoreboard_sync', { product: 'Not A Product' }), /product là mã sản phẩm/);
});

test('digest_save: the digest\'s product fills items that omit theirs; an item of another product is refused (all or none)', async () => {
  const w = world({ boards, env: { SOOT_PROJECT: 'studio' } });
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
  const w = world({ boards });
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
  const w = world({ boards });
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
  const w = world({ boards });
  for (const product of ['shop', 'studio']) await w.call('scoreboard_sync', { product });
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

test('goals_checkin accepts a product and has nothing to do without an active goal of it', async () => {
  assert.equal((await world({ boards }).call('goals_checkin', { product: 'studio' })).done, true);
});

test('a run of another product cannot file or decide this product\'s work', async () => {
  const w = world();
  await w.call('digest_save', { opportunities: [ITEM.product] });
  w.env.SOOT_PROJECT = 'studio';
  await assert.rejects(w.call('digest_save', { opportunities: [{ ...ITEM.product, title: 'Một cơ hội khác của shop' }] }), /không phải studio/);
  await assert.rejects(w.call('decide', { id: w.rows('opportunities')[0].ref, decision: 'go' }), /thuộc sản phẩm shop, không phải studio/);
});
