// "Xoá" on a video: the person takes an episode away for good, its files and what the desk kept of it. A video that went
// out keeps its post and its numbers (they are the channel's record); only its files go. Pressed on the desk, never by an
// agent: nothing here can be undone.
import { rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { eq, fail, IN_FLIGHT } from './store.mjs';
import { libraryRoot, resolveInside } from './root.mjs';
import { itemRow, ITEM_REF } from './library.mjs';
import { madeFrom } from './review-window.mjs';

const POST_REF = /^P-[0-9A-F]{10}$/;
/** An episode's folder and nothing above it. */
const EPISODE = /^channels\/[a-z0-9][a-z0-9-]{0,79}\/(campaigns\/)?[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/;

async function dropPost(store, p) {
  for (const table of ['queue', 'checks', 'assets', 'publish_log']) await store.remove(table, [eq('post', p.ref)]);
  await store.remove('posts', [eq('ref', p.ref)]);
}

export async function deleteVideo(input, deps) {
  const { store, env } = deps;
  if (!deps.page) fail('owner_only', 'Chỉ chủ bàn Marketing xoá video, ngay trên bàn.');
  let posts, dir = null, row = null;
  if (POST_REF.test(input.ref ?? '')) {
    posts = [await store.one('posts', [eq('ref', input.ref)])].filter(p => p?.kind === 'video');
    if (!posts.length) fail('not_found', `Không có video ${input.ref}.`);
  } else {
    if (!ITEM_REF.test(input.ref ?? '')) fail('invalid_request', 'ref is a video on the desk.');
    row = await store.one('library', [eq('ref', input.ref), eq('kind', 'campaign')]);
    if (!row) fail('not_found', `Không có video ${input.ref}.`);
    dir = row.path.endsWith('/campaign.json') ? dirname(row.path) : row.path;
    if (!EPISODE.test(dir)) fail('conflict', `${dir} không phải thư mục của một video.`);
    posts = (await store.query('posts', [eq('kind', 'video')], { limit: 500 })).filter(p => madeFrom(p, { dir }));
  }
  const out = posts.filter(p => p.state !== 'published' && IN_FLIGHT.includes(p.state));
  const sent = (await Promise.all(posts.map(p => store.one('queue', [eq('post', p.ref)])))).some(q => q?.intent_id);
  if (out.length || sent) fail('conflict', 'Video đang được đăng. Chờ xong rồi xoá.');
  if (!dir && posts[0].state === 'published') fail('conflict', 'Video này đã lên kênh, nên phần ghi của nó được giữ.');
  if (dir) {
    const lr = await libraryRoot(env);
    if (!lr.ok) fail('needs_credential', 'Chưa mở được thư mục marketing nên chưa xoá được.');
    await rm(await resolveInside(lr.root, dir), { recursive: true, force: true });
  }
  const gone = posts.filter(p => p.state !== 'published');
  for (const p of gone) await dropPost(store, p);
  if (row) {
    await store.remove('library', [eq('path', row.path)]);
    // The desk's own note on it ("Không đăng nữa") goes with it.
    const note = await itemRow(store, input.ref);
    if (note?.meta?.hub_only) await store.remove('library', [eq('path', note.path)]);
  }
  return { ok: true, op: 'delete', ref: input.ref, folder: dir, posts: gone.length, kept: posts.length - gone.length };
}
