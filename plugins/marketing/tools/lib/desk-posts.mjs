// The desk's items made from the plugin's own `posts` chain: a hubless post (G1) and a video post made from an mvf campaign
// folder. Moved out of desk.mjs, which is past its size budget. A post in the chain carries the review window
// (desk-review.mjs): its slot is the item's time, and a post the guard held at claim is shown as held.
import { platformOf } from './guard.mjs';
import { tiktokChannelId } from './library.mjs';
import { tiktokRows } from './desk-channels.mjs';
import { queueOf, heldPost } from './desk-review.mjs';
import { madeFrom } from './review-window.mjs';
import { DRAFT_PLATFORMS } from './item-social.mjs';

const t = (s) => (s ? Date.parse(s) : NaN);
const iso = (ms) => (Number.isFinite(ms) ? new Date(ms).toISOString() : null);

export const firstLine = (s) => String(s ?? '').replace(/https?:\/\/\S+/g, '').split('\n').map(x => x.trim()).find(Boolean)?.slice(0, 120) ?? '';
const HUBLESS = { draft: ['making', 'drafting'], checking: ['making', 'drafting'], refused: ['making', 'revising'], ready: ['scheduled', 'scheduled'], scheduled: ['scheduled', 'scheduled'], publishing: ['scheduled', 'scheduled'], unpublishing: ['scheduled', 'scheduled'], failed: ['scheduled', 'held'], uncertain: ['scheduled', 'uncertain'], published: ['live', 'posted'], pulled: ['making', 'stopped'], removed: ['making', 'stopped'] };
/** The plan row of a hubless post the desk can say a time for: queued, being posted, or posted. */
const HUBLESS_PLAN = { scheduled: 'scheduled', publishing: 'publishing', published: 'posted' };

/** A post's channel row: its own account, else its key. */
const accountOf = (W, p) => (W.channels ?? []).find(c => c.key === p.channel)?.account ?? null;

/** The item of a post that is no mvf campaign's (a text post, or a video of no campaign folder here). */
export function hublessItem(W, p) {
  let [stage, state] = HUBLESS[p.state] ?? ['making', 'drafting'];
  const held = heldPost(W, p);
  if (held) [stage, state] = ['scheduled', 'held'];
  const slot = HUBLESS_PLAN[p.state] && p.state !== 'published' ? queueOf(W, p.ref)?.scheduled_at ?? null : null;
  const at = p.state === 'published' ? p.updated_at : held ? p.brief.review.refusal.at ?? null : slot;
  const it = { ref: p.ref, format: p.kind === 'article' ? 'blog' : p.kind === 'video' ? 'video' : 'social', title: p.brief?.title || p.title || firstLine(p.body) || p.ref, by: p.author_soot ?? null, hubless: true, langs: [], posts: [], meta: {}, files: false, stage, state, channels: [p.channel].filter(Boolean), at, url: p.url ?? null, created_at: p.created_at, updated_at: p.updated_at, post: p };
  if (held) Object.assign(it, { note: 'failed' });
  if (held || (HUBLESS_PLAN[p.state] && at)) it.plan = [{ channel: platformOf(p.channel) ?? p.channel, lang: 'vi', account: accountOf(W, p), at, state: held ? 'held' : HUBLESS_PLAN[p.state], ...(held ? { reason: 'failed' } : {}), ...(p.state === 'published' && p.url ? { url: p.url } : {}) }];
  return it;
}

/** A video post of the plugin was made from this library campaign folder (its `brief.campaign_dir` is root-relative like the item's `dir`; drafts imported before MARKETING_ROOT hold a leading folder name). */
export { madeFrom } from './review-window.mjs';
/** The one TikTok account a video item posts on: the account row whose video_channel is the item's folder, else the
 *  team's only account; null when none or more than one could. */
export function videoAccount(W, it) {
  const rows = tiktokRows(W);
  const byDir = rows.filter(c => c.rules?.video_channel && c.rules.video_channel === it.channel_dir);
  const one = byDir.length ? (byDir.length === 1 ? byDir[0] : null) : rows.length === 1 ? rows[0] : null;
  if (one) return { channel: one.key, account: one.account ?? null };
  const known = W.setup.tiktok_accounts;
  const accts = known.filter(a => a.video_channel === it.channel_dir);
  const a = accts.length === 1 ? accts[0] : known.length === 1 ? known[0] : null;
  return a ? { channel: tiktokChannelId(a.handle), account: `@${a.handle}` } : null;
}
const VIDEO_PLAN = { published: 'posted', scheduled: 'scheduled', publishing: 'publishing', failed: 'held', uncertain: 'uncertain' };
const VIDEO_PLATFORMS = ['x', 'facebook', 'tiktok'];
/** A video post's place in the plan: its state, or `held` when the guard stopped it at claim. */
const planState = (W, p) => (heldPost(W, p) ? 'held' : VIDEO_PLAN[p.state]);

/**
 * Stage, state and plan of a campaign's video item from its posts. A TikTok account the Publisher posts (channel
 * tiktok-<handle>) takes the video from the founder's hand-off: its post says where it stands. A post still a draft, or
 * on a channel set to hand, changes nothing. An X or Facebook video post of the campaign is one more plan row.
 */
export function deriveVideo(W, it) {
  const v = it.video;
  const own = (W.videoPosts ?? []).filter(p => VIDEO_PLATFORMS.includes(platformOf(p.channel)) && madeFrom(p, it) && planState(W, p));
  const slotOf = p => queueOf(W, p.ref)?.scheduled_at ?? null;
  const pending = own.filter(p => p.state !== 'published').sort((a, b) => String(slotOf(a) ?? '~').localeCompare(String(slotOf(b) ?? '~')) || a.ref.localeCompare(b.ref));
  const out = own.find(p => p.state === 'published' && p.url) ?? pending[0] ?? null;
  it.post = pending[0] ?? out;
  const tiktok = own.filter(p => platformOf(p.channel) === 'tiktok');
  const tkOut = tiktok.find(p => p.state === 'published' && p.url) ?? tiktok.find(p => p.state !== 'published') ?? null;
  const rowOf = (p, account) => ({ channel: platformOf(p.channel), lang: 'vi', account, at: p.state === 'published' ? iso(t(p.updated_at)) : slotOf(p), state: planState(W, p), ...(p.url ? { url: p.url } : {}), ...(heldPost(W, p) ? { reason: 'failed' } : {}) });
  const others = own.filter(p => platformOf(p.channel) !== 'tiktok');
  const tkRow = { channel: 'tiktok', lang: 'vi', account: videoAccount(W, it)?.account ?? it.channel_dir, at: v.posted ?? null, state: v.url ? 'posted' : tkOut ? planState(W, tkOut) : v.delivered ? 'handoff' : 'after_approval', ...(v.url ? { url: v.url } : tkOut?.url ? { url: tkOut.url } : {}) };
  if (tkOut && !v.url) Object.assign(tkRow, { at: rowOf(tkOut).at ?? tkRow.at, ...(heldPost(W, tkOut) ? { reason: 'failed' } : {}) });
  const wantTk = !others.length || tiktok.length || (v.platforms ?? ['tiktok']).includes('tiktok');
  it.plan = [...(wantTk ? [tkRow] : []), ...others.map(p => rowOf(p, accountOf(W, p) ?? p.channel))];
  it.channels = [...new Set(it.plan.map(r => r.channel))];
  if (v.dropped && !v.url && out?.state !== 'published') {
    it.plan = it.plan.map(r => ({ ...r, state: 'stopped', at: null }));
    Object.assign(it, { stage: 'making', state: 'stopped', at: null });
  } else if (!v.url && out) {
    const at = out.state === 'published' ? iso(t(out.updated_at)) : slotOf(out);
    if (out.state === 'published') Object.assign(it, { stage: 'live', state: 'posted', at, url: out.url });
    else {
      const s = planState(W, out);
      Object.assign(it, { stage: 'scheduled', state: s === 'held' || s === 'uncertain' ? s : 'scheduled', at, ...(heldPost(W, out) ? { note: 'failed' } : {}) });
    }
  } else if (v.url) Object.assign(it, { stage: 'live', state: 'posted', at: v.posted ? iso(Date.parse(v.posted)) : null });
  else if (v.delivered) Object.assign(it, { stage: 'scheduled', state: 'handoff', at: null, waiting_since: it.updated_at });
  else Object.assign(it, { stage: 'making', state: 'drafting', at: null });
}

/**
 * The plan row of an item's social part, now a P- draft of the posts chain: its state from the post (queued with its slot,
 * being posted, posted with its link, held by the guard, unconfirmed). A draft not scheduled yet waits for the Editor, as a
 * part after approval did; one on a hand channel is a hand-off. An X or Facebook part with no draft has no channel to go on
 * (channel_not_connected); any other platform's file-only part (Reddit) is read by planRow as before.
 * Null for the hub era's rows (an SP- id, or a release that already exists), which planRow reads as before.
 */
export function socialRow(W, p, release) {
  if (release || (p.id && !/^P-/.test(p.id)) || p.hub) return null;
  const base = { channel: p.channel, lang: p.lang, account: null, at: null };
  if (!p.id) return DRAFT_PLATFORMS.includes(p.channel) ? { ...base, state: 'channel_not_connected' } : null;
  const post = (W.hubless ?? []).find(x => x.ref === p.id);
  if (!post) return { ...base, state: 'after_approval' };
  base.account = accountOf(W, post);
  if (heldPost(W, post)) return { ...base, state: 'held', reason: 'failed', at: post.brief?.review?.refusal?.at ?? null };
  if (post.state === 'published') return { ...base, state: 'posted', at: post.updated_at, ...(post.url ? { url: post.url } : {}) };
  if (post.state === 'uncertain') return { ...base, state: 'uncertain', at: post.updated_at };
  if (['scheduled', 'publishing'].includes(post.state)) return { ...base, state: HUBLESS_PLAN[post.state], at: queueOf(W, post.ref)?.scheduled_at ?? null };
  // A channel the founder posts on by hand is never scheduled: its draft is the hand-off (handoff_social on the desk).
  if ((W.channels ?? []).find(c => c.key === post.channel)?.publisher === 'hand') return { ...base, state: 'handoff', at: post.updated_at };
  return { ...base, state: 'after_approval' };
}
