// setup with change: true: one product's fields move, the rest of products.json stays, and a blog moved from the site
// folder to the publishing server takes its waiting drafts along.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { world } from './desk-world.mjs';

const file = (w) => readFile(join(w.root, 'products.json'), 'utf8').then(JSON.parse);
const entryOf = async (w, id) => { const d = await file(w); return (Array.isArray(d) ? d : d.products).find(p => p.id === id); };
const BODY = 'Gia phả bắt đầu từ những điều người trong nhà còn nhớ.';

test('a product whose blog went to a folder moves to the publishing server, and its draft follows', async () => {
  const w = await world({ hub: true });
  assert.equal((await w.act({ op: 'setup', change: true, product: { id: 'acme', blog: { dir: 'acme/posts' } } })).ok, true);
  const before = await entryOf(w, 'acme');
  assert.deepEqual([before.blog, before.hub_site, before.name], [{ dir: 'acme/posts' }, 'acme', 'Acme Truyện'], 'fields that were not given stay');
  const others = (await file(w)).products?.length ?? (await file(w)).length;

  const draft = { product: 'acme', format: 'blog', slug: 'tu-loi-ke', title: 'Từ lời kể', langs: [{ lang: 'vi', title: 'Từ lời kể', summary: 'Tóm tắt.', body: BODY }] };
  const local = await w.call('item_save', draft);
  assert.equal(local.ok, true, JSON.stringify(local));
  const cell = async () => (await w.view({ view: 'channels' })).rows.find(r => r.product === 'acme').cells.blog;
  assert.deepEqual([(await cell()).state, (await cell()).hub_ready], ['folder', true], 'the server knows this site, so the desk can offer it');

  const moved = await w.act({ op: 'setup', change: true, product: { id: 'acme', blog: 'hub' } });
  assert.deepEqual([moved.ok, moved.changed], [true, true]);
  assert.equal((await entryOf(w, 'acme')).blog, 'hub');
  assert.equal((await cell()).state, 'ok');
  const sent = await w.call('item_save', { ...draft, ref: local.ref });
  assert.equal(sent.ok, true, JSON.stringify(sent));
  const meta = JSON.parse(await readFile(join(w.root, local.dir ?? sent.dir, 'meta.json'), 'utf8'));
  assert.equal(meta.langs[0].local, undefined, 'the same words reach the server once it is the blog');
  assert.equal(meta.langs[0].status, 'draft');
  const list = await file(w);
  assert.equal(list.products?.length ?? list.length, others);
});

test('a change names a product that exists, says the same thing twice only once, and never adds one', async () => {
  const w = await world({ hub: false });
  const gone = await w.act({ op: 'setup', change: true, product: { id: 'nobody', blog: 'hub' } });
  assert.equal(gone.error.code, 'not_found');
  const once = await w.act({ op: 'setup', change: true, product: { id: 'beta', site: 'beta.example', channels: { x: '@beta' } } });
  assert.equal(once.replayed, undefined);
  assert.deepEqual([(await entryOf(w, 'beta')).site, (await entryOf(w, 'beta')).accounts.x], ['https://beta.example', '@beta']);
  await w.act({ op: 'setup', change: true, product: { id: 'beta', channels: { facebook: 'Trang Beta' } } });
  assert.deepEqual((await entryOf(w, 'beta')).accounts, { x: '@beta', facebook: 'Trang Beta' }, 'one more account keeps the first');
  assert.equal((await w.act({ op: 'setup', product: { id: 'beta', name: 'Beta khác' } })).error.code, 'product_exists', 'adding still never overwrites');
  assert.equal((await w.act({ op: 'setup', change: true, product: { id: 'beta', blog: { dir: '../out' } } })).error.code, 'bad_dir');
});
