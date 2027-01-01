// The Video tab: every episode of the team's video channels by what it needs next. Waiting to be posted is the person's
// (oldest first), being made and queued move by themselves, posted ones show what they earned. Codes and numbers only.
import { videoMedia } from './desk-media.mjs';
import { withViews } from './video-posted.mjs';
import { videoAccount } from './desk-posts.mjs';
import { itemRow } from './desk.mjs';
import { orderOf, readOrders } from './post-order.mjs';

/** Posted ones drawn at once; the rest are counted. */
const LIVE_MAX = 24;
const GROUP = { handoff: 'waiting', held: 'waiting', uncertain: 'waiting', approval: 'waiting', scheduled: 'queued', posted: 'live', stopped: 'stopped' };
const by = (key) => (a, b) => String(a[key] ?? '').localeCompare(String(b[key] ?? ''));

export async function videosView(W, input, store, jobs) {
  const all = W.items.filter(i => i.format === 'video');
  const dirOf = (i) => i.channel_dir ?? null;
  const posted = W.lib.filter(r => r.kind === 'metrics').flatMap(r => (r.meta?.slugs ?? []).filter(s => s.url));
  const views = new Map((await withViews(store, posted)).map(s => [s.url, s.views_7d ?? s.views_48h ?? null]));
  const folders = [...new Set(all.map(dirOf).filter(Boolean))].sort();
  const channels = folders.map(dir => {
    const own = all.filter(i => dirOf(i) === dir), live = own.filter(i => i.stage === 'live');
    return { folder: dir, account: videoAccount(W, own[0])?.account ?? null, waiting: own.filter(i => GROUP[i.state] === 'waiting').length, live: live.length, last: live.map(i => i.at).filter(Boolean).sort().at(-1) ?? null };
  });
  const list = all.filter(i => !input.folder || dirOf(i) === input.folder);
  const groups = { waiting: [], making: [], queued: [], live: [], stopped: [] };
  for (const i of list) groups[GROUP[i.state] ?? 'making'].push(i);
  groups.waiting.sort(by('waiting_since'));
  groups.queued.sort(by('at'));
  groups.making.sort(by('updated_at')).reverse();
  groups.live.sort(by('at')).reverse();
  const live_total = groups.live.length;
  groups.live = groups.live.slice(0, LIVE_MAX);
  const orders = await readOrders(store);
  const card = async (i) => {
    const url = i.video?.url ?? i.url ?? null, files = await videoMedia(W, i, { all: false }), pictures = i.video?.tiktok?.pictures?.length ?? 0;
    return { ...itemRow(i), order: orderOf(orders, i.ref)?.state ?? null, poster: files.poster, pictures, far: i.video?.remote?.machine ?? null, url, views: url ? views.get(url) ?? null : null };
  };
  const out = {};
  for (const [name, items] of Object.entries(groups)) out[name] = await Promise.all(items.map(card));
  return { view: 'videos', folder: input.folder ?? null, channels, groups: out, live_total, claude_code: jobs };
}
