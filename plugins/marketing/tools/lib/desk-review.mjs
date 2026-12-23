// The read side of the review window (review-window.mjs owns the rules): what the desk says about a scheduled post, as
// codes and data, never prose. Items carry `review` (rows: lock_at, state, refusal.code; the sheet: the whole block with
// the free time slots), the words of the post as `posts[0]`, and for a video the covers, the owner's cover, the images in
// its folder, the music choice, the link, the caption limit and what the Poster chose.
import { dirname } from 'node:path';
import { eq } from './store.mjs';
import { platformOf, defaultsFor } from './guard.mjs';
import { nextSlot, DEFAULT_QUIET } from './time.mjs';
import { list } from './root.mjs';
import { stateOf, reviewBlock } from './review-window.mjs';
import { takenTimes, getSettings } from './ops.mjs';

const MIN = 60_000;
const IMAGE = /\.(jpe?g|png|webp)$/i;

/** The queue row of a post (gather read them all once). */
export const queueOf = (W, ref) => (W.queue ?? []).find(q => q.post === ref) ?? null;
/** The guard stopped this post at claim and it waits for the owner's new time. */
export const heldPost = (W, p) => stateOf(p, queueOf(W, p.ref), W.now, W.window) === 'held';

/** `it.review` for an item whose chain post is in its window (or was posted after an owner's save); nothing otherwise. */
export function attachReview(W, it) {
  const p = it.post;
  if (!p) return;
  const r = reviewBlock(p, queueOf(W, p.ref), W.now, W.window);
  if (!r || (r.state === 'posted' && !p.brief?.review?.edited && !p.brief?.result)) return;
  it.review = r;
}

/** The compact form of an item's review for a list row or a timeline entry. */
export const rowReview = it => (it.review && ['open', 'locked', 'held'].includes(it.review.state) ? { lock_at: it.review.lock_at, state: it.review.state, refusal: it.review.refusal ? { code: it.review.refusal.code } : null } : null);

/** A video row's picture: the cover the owner chose (`{root, path}`), else nothing (the row keeps its icon tile). */
export const rowPoster = it => { const c = it.post?.brief?.review?.cover; return c ? { root: c.root, path: c.path } : null; };

/** The next free slots for the post's channel, at least `lock_min` + 1 minute away: the time chips of the sheet. */
async function slotsOf(store, W, p) {
  const ch = (W.channels ?? []).find(c => c.key === p.channel) ?? { key: p.channel, ...(defaultsFor(p.channel) ?? {}) };
  const { times } = await takenTimes(store, p.channel, W.now, p.ref, 'publish');
  const quiet = (await getSettings(store)).quiet_hours ?? DEFAULT_QUIET;
  const out = [];
  let from = W.now + (W.window.lock_min + 1) * MIN;
  while (out.length < 4) {
    const at = nextSlot({ from, taken: [...times, ...out], cap: ch.cap_per_day ?? 1, spacingMin: ch.spacing_min ?? 0, quiet, horizonDays: 14 });
    if (at == null) break;
    out.push(at);
    from = at + 10 * MIN;
  }
  return out.map(ms => new Date(ms).toISOString());
}

/** Images next to the video (its folder and the campaign folder), as the owner's own-cover picks. */
async function imagesOf(W, it, covers) {
  if (!W.root) return [];
  const seen = new Set(covers.map(c => c.path));
  const dirs = [...new Set([it.video?.tiktok?.file ? dirname(it.video.tiktok.file) : null, it.dir].filter(d => d && d !== '.'))];
  const out = [];
  for (const dir of dirs) {
    for (const f of await list(W.root, dir).catch(() => [])) {
      const path = `${dir}/${f.name}`;
      if (!f.dir && IMAGE.test(f.name) && !seen.has(path) && out.length < 30) { seen.add(path); out.push({ root: 'MARKETING_ROOT', path }); }
    }
  }
  return out;
}

/** The caption limit of the post's channel. */
const maxOf = (W, p) => { const ch = (W.channels ?? []).find(c => c.key === p.channel); return ch?.rules?.max_chars ?? defaultsFor(p.channel)?.rules?.max_chars ?? null; };

/**
 * Adds a chain post's words and review to an item view: `review` (with `slots`), `posts[0]` (the caption or text with its
 * link, limit and revision) and, for a video, the cover, music and result fields.
 */
export async function addReview(out, W, it, store) {
  const p = it.post;
  if (!p) return out;
  out.posts = [{ channel: p.channel, lang: 'vi', id: p.ref, text: p.body, from: 'store', link: p.link ?? null, len: [...String(p.body)].length, max: maxOf(W, p), revision: p.revision, status: p.state, url: p.url ?? null, note: null }];
  if (it.review) out.review = { ...it.review, ...(['open', 'held'].includes(it.review.state) ? { slots: await slotsOf(store, W, p) } : {}) };
  if (p.kind === 'video' && it.video) {
    const r = p.brief?.review ?? {};
    // cover.jpg first, then the frames by time (unknown time last), so the strip reads the same on every read
    const covers = (await store.query('assets', [eq('post', p.ref), eq('kind', 'cover')], { limit: 20 })).map(a => ({ root: 'MARKETING_ROOT', path: a.path, at_s: a.meta?.at_s ?? null, kind: a.meta?.kind === 'first' ? 'first' : 'frame' }))
      .sort((a, b) => (a.kind === 'first' ? 0 : 1) - (b.kind === 'first' ? 0 : 1) || (a.at_s ?? 1e9) - (b.at_s ?? 1e9) || a.path.localeCompare(b.path));
    const tiktok = platformOf(p.channel) === 'tiktok';
    out.video = { ...out.video, ...(out.video?.tiktok ? { tiktok: { ...out.video.tiktok, caption: p.body } } : {}), covers, cover: r.cover ? { root: r.cover.root, path: r.cover.path, by: r.cover.by } : null, images: await imagesOf(W, it, covers),
      music: tiktok ? r.music ?? { mode: 'auto', track: '' } : null, link: p.link ?? null, max: maxOf(W, p), result: p.brief?.result ?? null };
  }
  return out;
}
