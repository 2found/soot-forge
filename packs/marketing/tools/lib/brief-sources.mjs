// What `video_brief` can make a video from, and when it gives up on one. Two kinds of source:
//   - a plan item: an MK item the Editor asked the Producer for (format video, to producer, still asked). The founder
//     or the weekly plan chose it, so it goes before anything else, oldest ask first;
//   - a published article of the product, newest first (the product's own words, with its URL).
// Both answer the same shape and carry a ref the video's `parent` can name (P- or MK-).
// A job that failed is briefed again once (the next fire, not three days later); a second failure leaves the source alone.
import { eq } from './store.mjs';
import { setSetting } from './ops.mjs';

export const MAX_FAILS = 2; // the first try and one retry
const FAILS_KEEP = 80;

const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();

/** The plan items waiting for a video of `product`, oldest ask first. */
export async function planSources(store, product) {
  const rows = (await store.query('library', [eq('kind', 'item')], { order: 'path', desc: false, limit: 500 })).filter(r => (r.product ?? r.meta?.product) === product);
  return rows.map(r => r.meta ?? {})
    .filter(m => m.format === 'video' && ['producer', 'builder'].includes(m.to) && m.state === 'asked' && m.ref)
    .sort((a, b) => String(a.asked_at ?? a.created_at ?? '').localeCompare(String(b.asked_at ?? b.created_at ?? '')))
    .map(m => ({ ref: m.ref, title: clean(m.title ?? m.topic ?? m.ref), url: null, body: clean(m.topic && m.topic !== m.title ? m.topic : ''), brief: { title: clean(m.title ?? m.topic) }, plan: true }));
}

/** The product's sources in the order they are tried: plan items, then its published (or scheduled, ready) articles. */
export async function videoSources(store, { product, sourceState, articles }) {
  return [...(await planSources(store, product)), ...articles(await store.query('posts', [eq('state', sourceState)], { order: 'updated_at', limit: 100 }))];
}

/**
 * A job that made no video: counts the failure against its source (`video_brief.failed["<parent>|<folder>"]`). Under
 * MAX_FAILS the brief is freed by the caller so the next fire briefs it again. Returns {fails, retry}; null when the job
 * was not made by a brief on record.
 */
export async function countFailure(store, key) {
  const memo = (await store.one('settings', [eq('key', 'video_brief')]))?.value;
  const hit = Object.entries(memo?.last ?? {}).find(([, v]) => v?.key === key);
  if (!hit) return null;
  const id = `${hit[1].parent}|${hit[0].split('/')[1]}`;
  const failed = { ...(memo.failed ?? {}), [id]: (memo.failed?.[id] ?? 0) + 1 };
  const kept = Object.fromEntries(Object.entries(failed).slice(-FAILS_KEEP));
  await setSetting(store, 'video_brief', { ...memo, failed: kept });
  return { fails: failed[id], retry: failed[id] < MAX_FAILS };
}
