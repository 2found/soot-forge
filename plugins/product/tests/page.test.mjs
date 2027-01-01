// The page itself, over the plugin's own tools and the check Soot makes of every call: what the owner types gets saved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open } from '../../small-business/tests/page-dom.mjs';
import { PAGE, answered, world } from './world.mjs';

async function page(w = world(), more = {}) {
  const p = await open('../product/page', { view: () => w.view(), act: input => w.tool('product_action', JSON.parse(JSON.stringify(input)), PAGE), ...more });
  const type = (id, text) => { const n = p.body.all.find(x => x.id === `f-${id}`); n.value = text; for (const f of n.on.input ?? n.on.change) f({}); };
  return { ...p, w, type };
}

test('a new version and a new item are saved and edited from the page, and an item is given to the factory', async () => {
  const p = await page(), { w } = p;
  await p.press('Phiên bản mới'); p.type('name', '1.2'); await p.press('Lưu');
  assert.equal(p.text('state'), 'Đã lưu phiên bản.');
  await p.press('Sửa phiên bản'); p.type('goal', 'Mua nhanh hơn'); await p.press('Lưu');
  assert.deepEqual(w.store.data.versions.map(v => [v.name, v.goal]), [['1.2', 'Mua nhanh hơn']]);

  await p.press('Thêm việc'); p.type('title', 'Trả tiền một chạm'); await p.press('Lưu');
  assert.equal(p.text('state'), 'Đã lưu.');
  await p.press('Trả tiền một chạm'); await p.press('Sửa'); p.type('title', 'Trả tiền một chạm trên điện thoại'); await p.press('Lưu');
  assert.deepEqual(w.store.data.items.map(i => [i.title, i.state, i.version]), [['Trả tiền một chạm trên điện thoại', 'planned', w.store.data.versions[0].ref]]);

  await p.press('Thêm việc'); p.type('title', 'Giỏ hàng nhớ món'); await p.press('Lưu và giao xưởng');
  assert.equal(p.text('state'), 'Đã giao xưởng.');
  assert.deepEqual([w.store.data.items[1].state, w.f.tasks.length], ['sent', 1]);
});

test('a repository is asked for from the page', async () => {
  const p = await page();
  await p.press('Kho mã'); await p.press('Nối kho mã'); p.type('source', 'https://git.example/shop/web'); await p.press('Nối với xưởng');
  assert.doesNotMatch(p.text('state'), /Chưa lưu/);
});

test("the team's only repository goes with the item, in one line, opened wide or written out by the assistant", async () => {
  const p = await page(world(), { ask: async () => ({ state: 'done', reply: { data: { title: 'Ba', detail: 'Rõ', done_when: ['Thấy'], questions: [] } } }) }), { w } = p;
  await p.press('Kho mã'); await p.press('Nối kho mã'); p.type('source', 'https://git.example/shop/web'); await p.press('Nối với xưởng');
  await p.press('Phiên bản');
  const place = (await w.view()).repos[0].place;
  await p.press('Thêm việc'); p.type('title', 'Một'); await p.press('Lưu');
  await p.press('Thêm việc'); p.type('title', 'Hai'); await p.press('Thêm chi tiết'); await p.press('Lưu');
  await p.press('Thêm việc'); p.type('title', 'x'); await p.press('Nhờ trợ lý viết rõ'); await p.press('Lưu');
  await p.press('Thêm việc'); p.type('title', 'Bốn'); await p.press('Thêm chi tiết'); p.type('repo', ''); await p.press('Lưu');
  assert.deepEqual(w.store.data.items.map(i => [i.title, i.repo]), [['Một', place], ['Hai', place], ['Ba', place], ['Bốn', null]]);
});

test('a repository with no version tag says where the count begins, and a connection that lacks only its watch leads to what waits', async () => {
  const p = await page(), { w } = p, tell = body => w.event('release', { place: 'shop', repo: 'acme/shop', settings: { flow: 'trunk', base: 'main', production: 'main', merge: 'auto', approve: 'ask', by: 'local', when: 'manual', version: 'semver', tag: 'v' }, ...body });
  await w.event('factory', { places: [], asks: [] }); await tell({ next: { version: '0.1.0', state: 'gathering', changes: [{ line: 'chore: x' }] } });
  await p.reload(); await p.press('Kiểm tra lại');
  assert.match(p.body.textContent, /Còn một bước.*Mở việc chờ bạn/s);
  await w.tool('items_watch'); await p.reload(); await p.press('Phát hành');
  assert.match(p.body.textContent, /Xưởng chưa phát hành lần nào.*đếm từ 0\.1\.0/s);
  await tell({ live: { version: '1.0.0' }, next: { version: '1.0.1', state: 'gathering', changes: [{ line: 'chore: x' }] } }); await w.tool('items_watch'); await p.reload(); await p.press('Phát hành');
  assert.doesNotMatch(p.body.textContent, /đếm từ|Còn một bước/);
  await p.press('Kho mã'); await p.press('Ghi vào RELEASE.md');
  assert.match(p.text('state') + p.body.textContent, /Đã giao xưởng, việc P-1.*P-1 đang ghi các cài đặt này vào kho/s);
  await tell({ live: { version: '1.0.0' }, file: 'waits' }); await p.reload(); await p.press('Kho mã');
  assert.doesNotMatch(p.body.textContent, /đang ghi các cài đặt này/);
  assert.match(p.body.textContent, /RELEASE\.md vừa đổi và đang chờ bạn đồng ý/);
});

test('a page somebody opens asks the factory by itself when work is under way and the last word is old', async () => {
  const w = world(); w.now = Date.now() - 5 * 60_000;
  await w.act({ op: 'add', send: true, item: { title: 'Một', kind: 'other' } }); await w.tool('items_watch');
  w.f.set(answered('done', 'Xong rồi.')); w.now = Date.now();
  const p = await page(w); await new Promise(r => setTimeout(r, 20));
  assert.equal(w.item('P-1').state, 'done');
  w.f.set({ state: 'doing', reason: 'run_working', reply: undefined });
  const asks = []; await page(world(), { act: input => { asks.push(input.op); return {}; } }); await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(asks, [], 'nothing is under way');
  assert.ok(p);
});
