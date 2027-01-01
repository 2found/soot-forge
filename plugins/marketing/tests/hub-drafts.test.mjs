// The half-hourly scan follows what the blog hub did with the library's drafts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { world, saved, BLOG } from './desk-world.mjs';

const DAY = 86_400_000;
const item = (w, ref) => w.store.data.library.find(r => r.ref === ref).meta;
const reads = (w) => w.hub.calls.filter(c => c[0] === 'cms_read').length;
const dueRefs = async (w) => (await w.call('bundle_due', {})).drafts.map(d => d.ref);

test('a draft published at the hub itself becomes live in the library and is not offered for approval again', async () => {
  const w = await world();
  const s = await saved(w);
  assert.deepEqual(await dueRefs(w), [s.ref]);
  Object.assign(w.hub.cms.get('acme/tien-hiep'), { status: 'published', revision: 2 });
  assert.deepEqual((await w.call('library_scan', {})).now_live, [s.ref]);
  assert.deepEqual(await dueRefs(w), []);
  // Kept in the file too: the next scan reads the library again and does not turn it back into a draft.
  assert.equal(JSON.parse(await readFile(join(w.root, item(w, s.ref).dir, 'meta.json'), 'utf8')).state, 'live');
  assert.deepEqual((await w.call('library_scan', {})).now_live, []);
  assert.deepEqual(await dueRefs(w), []);
  // Words saved after that wait for approval again.
  w.now += 60_000;
  await saved(w, { langs: [{ ...BLOG, body: 'Bản viết lại.' }] });
  await w.call('library_scan', {});
  assert.deepEqual(await dueRefs(w), [s.ref]);
});

test('the preview link of a waiting draft is renewed once a day, and its age as a draft stays', async () => {
  const w = await world();
  const s = await saved(w);
  w.hub.calls.length = 0;
  await w.call('library_scan', {});
  assert.equal(reads(w), 0, 'a link made today is left alone');
  const revised = item(w, s.ref).revised_at;
  w.now += 2 * DAY;
  item(w, s.ref).langs[0].preview_url = 'https://hub.example/preview/dead';
  assert.deepEqual((await w.call('library_scan', {})).links_renewed, [s.ref]);
  assert.match(item(w, s.ref).langs[0].preview_url, /\/preview\/acme\/tien-hiep\/1$/);
  assert.equal(item(w, s.ref).revised_at, revised);
  await w.call('library_scan', {});
  assert.equal(reads(w), 1);
});

test('a hub that does not answer changes nothing', async () => {
  const w = await world();
  const s = await saved(w);
  w.now += 2 * DAY;
  w.fetch = async () => { throw new Error('down'); };
  const scan = await w.call('library_scan', {});
  assert.deepEqual([scan.ok, scan.now_live, scan.links_renewed], [true, [], []]);
  assert.equal(item(w, s.ref).state, 'drafting');
});
