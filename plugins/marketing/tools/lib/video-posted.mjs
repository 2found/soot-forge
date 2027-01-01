// Videos the owner posted by hand, found again: a finished video waits on the desk until its link is in videos.csv, and
// nobody pastes seventeen links. The account's public list is read (yt-dlp, no login) and a video whose caption is the
// one this team delivered is that video. Only the same words count, one video for one file: a caption the owner rewrote
// is never guessed. Also the views after 48 hours and 7 days, read back from the daily rows video_stats keeps.
import { eq, inList } from './store.mjs';
import { libraryRoot } from './root.mjs';
import { appendVideo, refreshIndex, TZ } from './library.mjs';
import { localDay } from './time.mjs';
import { gather } from './desk.mjs';
import { videoAccount } from './desk-posts.mjs';
import { ytdlp } from './stats.mjs';
import { platformOf } from './guard.mjs';

const DAY = 86_400_000;
const TIKTOK = /^https:\/\/www\.tiktok\.com\/@[A-Za-z0-9._]{1,30}\/video\/(\d{8,20})$/;
/** A post's address as every list names it: a picture post reads /photo/ in the browser and /video/ in the account's list. */
export const plainUrl = (url) => String(url ?? '').replace(/[?#].*$/, '').replace(/^https:\/\/(?:www\.)?tiktok\.com\/(@[^/]+)\/photo\//, 'https://www.tiktok.com/$1/video/');
/** How far back an account's list is read, and how many words a caption needs to name one video. */
const LIST = 60, SAME = 60, LEAST = 30;

/** The day a TikTok video went up, from its own id (the first 32 bits are the second it was made); null when it says none. */
export function postedDay(url, now) {
  const id = TIKTOK.exec(plainUrl(url))?.[1];
  const ms = id ? Number(BigInt(id) >> 32n) * 1000 : 0;
  return ms > Date.parse('2016-09-01') && ms <= now + DAY ? localDay(ms, TZ) : null;
}

/** A caption's own words: no link, no hashtag, no emoji, no punctuation. */
export const wordsOf = (s) => String(s ?? '').normalize('NFC').toLowerCase().replace(/https?:\/\/\S+/g, ' ').replace(/#[^\s#]+/g, ' ')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Which posted video is which waiting one: [{item, url}], each only when nothing else has the same words. */
export function sameVideos(items, posted) {
  const key = (s) => { const w = wordsOf(s); return w.length >= LEAST ? w.slice(0, SAME) : null; };
  const by = (list, text) => list.reduce((m, x) => { const k = key(text(x)); return k ? m.set(k, [...(m.get(k) ?? []), x]) : m; }, new Map());
  const there = by(posted, p => p.caption);
  return [...by(items, i => i.video?.tiktok?.caption)].flatMap(([k, own]) => (own.length === 1 && there.get(k)?.length === 1 ? [{ item: own[0], url: there.get(k)[0].url }] : []));
}

/** The TikTok accounts the team posts on, one row each. */
export const accountsOf = (W) => (W.channels ?? []).filter(c => platformOf(c.key) === 'tiktok' && c.key !== 'tiktok' && c.paused_reason !== 'retired').sort((a, b) => a.key.localeCompare(b.key));

/** The TikTok channel a finished video goes out on, one the founder posts by hand too: {channel, account}, or null. */
export function channelOf(W, it) {
  const known = videoAccount(W, it);
  if (known) return known;
  const own = accountsOf(W);
  const by = own.filter(c => c.rules?.video_channel === it.channel_dir);
  const one = by.length === 1 ? by[0] : !by.length && own.length === 1 ? own[0] : null;
  return one ? { channel: one.key, account: one.account ?? null } : null;
}

/** Writes the link of each hand-posted video it recognises. {linked: [{ref, title, url}]}; it never fails the read it is part of. */
export async function linkPosted(deps) {
  const { store, env, now, exec, team } = deps;
  const lr = await libraryRoot(env ?? {});
  if (!lr.ok) return { linked: [] };
  await refreshIndex(store, lr.root, now, team);
  const W = await gather(deps, { hub: false, profiles: false });
  const waiting = new Map();
  for (const it of W.items.filter(i => i.format === 'video' && i.state === 'handoff')) {
    const account = channelOf(W, it)?.account;
    if (/^@[A-Za-z0-9._]{2,24}$/.test(account ?? '')) waiting.set(account, [...(waiting.get(account) ?? []), it]);
  }
  const linked = [];
  for (const [account, items] of waiting) {
    const r = await ytdlp(env.YT_DLP_BIN || 'yt-dlp', ['--flat-playlist', '--dump-json', '--no-warnings', '--playlist-end', String(LIST), `https://www.tiktok.com/${account}`], { exec, timeoutMs: 120_000 });
    const known = new Set(W.lib.filter(x => x.kind === 'metrics').flatMap(x => x.meta?.slugs ?? []).map(s => s.url));
    const posted = (r.rows ?? []).map(j => ({ url: String(j.webpage_url ?? j.url ?? '').replace(/\?.*$/, ''), caption: j.description || j.title }))
      .filter(p => TIKTOK.test(p.url) && !known.has(p.url));
    for (const { item, url } of sameVideos(items, posted)) {
      await appendVideo(lr.root, item.channel_dir, { slug: item.dir.split('/').at(-1), script: item.video.delivery?.[0] ?? null, series: item.series ?? '', url, posted: postedDay(url, now) ?? localDay(now, TZ) });
      linked.push({ ref: item.ref, title: item.title, url });
    }
  }
  if (linked.length) await refreshIndex(store, lr.root, now, team);
  return { linked };
}

/**
 * The rows of videos.csv with the views 48 hours and 7 days after each went up, where the file itself has none: the first
 * daily read at that age, within two days of it. A video nobody read then stays without a number, never a later one.
 */
export async function withViews(store, rows) {
  const need = rows.filter(r => r.url && r.posted && (r.views_48h == null || r.views_7d == null));
  if (!need.length) return rows;
  const urls = [...new Set(need.map(r => r.url))];
  const reads = [];
  for (let i = 0; i < urls.length; i += 20) reads.push(...await store.query('metrics', [inList('url', urls.slice(i, i + 20)), eq('query', '')], { order: 'day', limit: 500 }).catch(() => []));
  const at = (r, days) => {
    const from = Date.parse(`${r.posted}T00:00:00Z`) + days * DAY;
    const hit = reads.filter(m => m.url === r.url && Number.isFinite(m.views) && Date.parse(`${m.day}T00:00:00Z`) >= from && Date.parse(`${m.day}T00:00:00Z`) <= from + 2 * DAY).sort((a, b) => a.day.localeCompare(b.day))[0];
    return hit?.views ?? null;
  };
  return rows.map(r => (need.includes(r) ? { ...r, views_48h: r.views_48h ?? at(r, 2), views_7d: r.views_7d ?? at(r, 7) } : r));
}
