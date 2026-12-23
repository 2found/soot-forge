// What the Poster did with a video post, as `record {result}` reports it: the sound it chose, the cover it set and where
// the link went. The desk shows it (`video.result`). It is a report, not an input: a result that is not the shape below is
// cleaned or dropped, and a record never fails because of it.
import { eq } from './store.mjs';

const text = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const MODES = ['auto', 'original', 'track'];
// The page's words are `comment` (an unpinned first comment) and `failed`; older callers say unpinned and none.
const LINK = { pinned: 'pinned', comment: 'comment', unpinned: 'comment', failed: 'failed', none: 'failed' };
const COVER = ['set', 'default', 'not_offered'];

/** The reported result, cleaned: `{mode, track, artist, wanted, found, link_comment, cover, note}` (only what was sent and valid), or null. */
export function cleanResult(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  const out = {};
  if (MODES.includes(r.mode)) out.mode = r.mode;
  const track = text(r.track, 120);
  if ('track' in r) out.track = track || null;
  const artist = text(r.artist ?? r.track_by, 120);
  if (artist) out.artist = artist;
  const wanted = text(r.wanted, 120);
  if (wanted) out.wanted = wanted;
  if (typeof r.found === 'boolean') out.found = r.found;
  if (LINK[r.link_comment]) out.link_comment = LINK[r.link_comment];
  if (COVER.includes(r.cover)) out.cover = r.cover;
  const note = text(r.note, 300);
  if (note) out.note = note;
  return Object.keys(out).length ? out : null;
}

/** Keeps a cleaned result in the post's `brief.result`. Best effort: the post is already recorded as published. */
export async function keepResult(store, ref, result) {
  try {
    const clean = cleanResult(result);
    if (!clean) return;
    const p = await store.one('posts', [eq('ref', ref)]);
    if (p) await store.update('posts', [eq('ref', ref)], { brief: { ...(p.brief ?? {}), result: clean } });
  } catch { /* a report never fails the record */ }
}
