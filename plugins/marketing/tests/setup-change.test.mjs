// setup said again: only the given fields move, the rest of setup.json stays, and a blog moved from the site folder to
// the publishing server takes its waiting drafts along.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { world } from './desk-world.mjs';

const file = (w) => readFile(join(w.root, 'setup.json'), 'utf8').then(JSON.parse);
const BODY = 'Gia phả bắt đầu từ những điều người trong nhà còn nhớ.';

test('a blog that went to a folder moves to the publishing server, and its draft follows', async () => {
  const w = await world({ hub: true });
  assert.equal((await w.act({ op: 'setup', setup: { blog: { dir: 'acme/posts' } } })).ok, true);
  const before = await file(w);
  assert.deepEqual([before.blog, before.hub_site, before.name], [{ dir: 'acme/posts' }, 'acme', 'Acme Truyện'], 'fields that were not given stay');

  const draft = { format: 'blog', slug: 'tu-loi-ke', title: 'Từ lời kể', langs: [{ lang: 'vi', title: 'Từ lời kể', summary: 'Tóm tắt.', body: BODY }] };
  const local = await w.call('item_save', draft);
  assert.equal(local.ok, true, JSON.stringify(local));
  const cell = async () => (await w.view({ view: 'channels' })).cells.blog;
  assert.deepEqual([(await cell()).state, (await cell()).hub_ready], ['folder', true], 'the server knows this site, so the desk can offer it');

  const moved = await w.act({ op: 'setup', setup: { blog: 'hub' } });
  assert.deepEqual([moved.ok, moved.files, moved.replayed], [true, ['setup.json'], undefined]);
  assert.equal((await file(w)).blog, 'hub');
  assert.equal((await cell()).state, 'ok');
  const sent = await w.call('item_save', { ...draft, ref: local.ref });
  assert.equal(sent.ok, true, JSON.stringify(sent));
  const meta = JSON.parse(await readFile(join(w.root, local.dir ?? sent.dir, 'meta.json'), 'utf8'));
  assert.equal(meta.langs[0].local, undefined, 'the same words reach the server once it is the blog');
  assert.equal(meta.langs[0].status, 'draft');
});

test('the same words twice write once, one more account keeps the first, and a folder outside the library is refused', async () => {
  const w = await world({ hub: false });
  const once = await w.act({ op: 'setup', setup: { site: 'beta.example', channels: { x: '@beta' } } });
  assert.equal(once.replayed, undefined);
  assert.deepEqual([(await file(w)).site, (await file(w)).accounts], ['https://beta.example', { facebook: 'Trang Acme', x: '@beta' }]);
  assert.equal((await w.act({ op: 'setup', setup: { site: 'beta.example', channels: { x: '@beta' } } })).replayed, true);
  assert.equal((await w.act({ op: 'setup', setup: { blog: { dir: '../out' } } })).error.code, 'bad_dir');
});
