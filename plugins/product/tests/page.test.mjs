// The page itself, over the plugin's own tools and the check Soot makes of every call: what the owner types gets saved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open } from '../../small-business/tests/page-dom.mjs';
import { PAGE, world } from './world.mjs';

async function page(w = world()) {
  const p = await open('../product/page', { view: () => w.view(), act: input => w.tool('product_action', JSON.parse(JSON.stringify(input)), PAGE) });
  const type = (id, text) => { const n = p.body.all.find(x => x.id === `f-${id}`); n.value = text; for (const f of n.on.input) f({}); };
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
