// What `video_brief` can make a video from, and when it gives up on one. Four kinds of source, tried in this order:
//   - a plan item: an MK item the team asked a video for (format video, to producer or builder, still asked). The
//     founder or the weekly plan chose it, so it goes before anything else, oldest ask first;
//   - a market signal Radar kept and graded for video (action video, score 2 or more), best score first;
//   - a blog post of the product that went live through the hub (a posted `releases` row: bundle or autopublish),
//     newest first, with its URL;
//   - a published article in `posts` (the older desk path), newest first.
// All answer the same shape and carry a ref the video's `parent` can name (MK-, RS- or P-).
// Each says `guest`, whose words its brief carries, as the runtime asks of work a plugin sends: false for what the team or
// the owner wrote (a plan item, a post), true for a signal, whose title and summary somebody outside wrote. A source with
// no `guest` is never sent: the runtime would file the work as "nobody said", and its files could not be opened.
// A job that failed is briefed again once (the next fire, not three days later); a second failure leaves the source alone.
import { eq, fail } from './store.mjs';
import { setSetting } from './ops.mjs';

export const MAX_FAILS = 2; // the first try and one retry
const FAILS_KEEP = 80;

const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();

/** Whose words a source carries, for work the plugin sends: true for an outsider's. One that does not say is refused. */
export function guestOf(source) {
  if (typeof source?.guest !== 'boolean') fail('invalid_request', `Nguồn ${source?.ref} không nói lời của ai (guest), nên không gửi: thiếu nó thì đội không mở được tệp xưởng trả.`);
  return source.guest;
}

/** The plan items waiting for a video of `product`, oldest ask first. */
export async function planSources(store, product) {
  const rows = (await store.query('library', [eq('kind', 'item')], { order: 'path', desc: false, limit: 500 })).filter(r => (r.product ?? r.meta?.product) === product);
  return rows.map(r => r.meta ?? {})
    .filter(m => m.format === 'video' && ['producer', 'builder'].includes(m.to) && m.state === 'asked' && m.ref)
    .sort((a, b) => String(a.asked_at ?? a.created_at ?? '').localeCompare(String(b.asked_at ?? b.created_at ?? '')))
    .map(m => ({ ref: m.ref, title: clean(m.title ?? m.topic ?? m.ref), url: null, body: clean(m.topic && m.topic !== m.title ? m.topic : ''), brief: { title: clean(m.title ?? m.topic) }, plan: true, guest: false }));
}

/** Signals Radar kept for `product` and graded for a video (action video, score ≥ 2), best score first. */
export async function signalSources(store, product) {
  const rows = await store.query('signals', [eq('product', product), eq('state', 'kept'), eq('action', 'video')], { order: 'found_at', limit: 100 });
  return rows.filter(r => Number(r.score) >= 2 && r.ref)
    .sort((a, b) => Number(b.score) - Number(a.score) || String(b.found_at ?? '').localeCompare(String(a.found_at ?? '')))
    .map(r => ({ ref: r.ref, title: clean(r.title ?? r.ref), url: r.url ?? null, body: clean(r.summary), brief: { title: clean(r.title ?? r.ref) }, signal: true, guest: true }));
}

/** The product's blog posts that went live through the hub, newest first, one per ref (a post in two languages is one). */
export async function releaseSources(store, product) {
  const rows = await store.query('releases', [eq('product', product), eq('channel', 'blog'), eq('state', 'posted')], { order: 'slot_at', desc: true, limit: 100 });
  const seen = new Set();
  return rows.filter(r => r.url && r.ref && !seen.has(r.ref) && seen.add(r.ref))
    .map(r => ({ ref: r.ref, title: clean(r.title ?? r.slug ?? r.ref), url: r.url, body: '', brief: { title: clean(r.title ?? r.slug) }, guest: false }));
}

/** The product's sources in the order they are tried: plan items, graded signals, live hub posts, then the articles
 *  of `posts` in `sourceState` (published by default). */
export async function videoSources(store, { product, sourceState, articles }) {
  return [
    ...(await planSources(store, product)),
    ...(await signalSources(store, product)),
    ...(sourceState === 'published' ? await releaseSources(store, product) : []),
    ...articles(await store.query('posts', [eq('state', sourceState)], { order: 'updated_at', limit: 100 })).map(p => ({ ...p, guest: false })),
  ];
}

/**
 * A job that made no video: counts the failure against its source (`video_brief.failed["<parent>|<folder>"]`), the job's
 * own `{parent, folder}`, else what the memo's newest brief of `key` says. Under MAX_FAILS the brief is freed by the caller
 * so the next fire briefs it again. `by` -1 takes a failure back (the work runs again), Infinity gives the source up (a
 * person closed the work). Returns {fails, retry}; null when the job was not made by a brief on record.
 */
export async function countFailure(store, key, own = null, by = 1) {
  const memo = (await store.one('settings', [eq('key', 'video_brief')]))?.value ?? {};
  const hit = Object.entries(memo.last ?? {}).find(([, v]) => v?.key === key);
  const id = own?.parent && own?.folder ? `${own.parent}|${own.folder}` : hit ? `${hit[1].parent}|${hit[0].split('/')[1]}` : null;
  if (!id) return null;
  const failed = { ...(memo.failed ?? {}), [id]: Math.max(0, Math.min(MAX_FAILS, (memo.failed?.[id] ?? 0) + by)) };
  const kept = Object.fromEntries(Object.entries(failed).slice(-FAILS_KEEP));
  await setSetting(store, 'video_brief', { ...memo, failed: kept });
  return { fails: failed[id], retry: failed[id] < MAX_FAILS };
}
