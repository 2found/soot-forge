// The desk's view of channels a browser drives: a TikTok, X or Facebook account is a channel row (publisher browser) with
// its own profile and its own sign-in, so the cell is one line per account and its state comes from the row and from the
// profile's sign-in in Nest. Nothing here writes; the sign-in need itself is raised by signin-needs.mjs.
import { platformOf } from './guard.mjs';
import { PLATFORM_HOST, signInLink, grantLink, siteState } from './profiles.mjs';
import { tiktokChannelId } from './library.mjs';

/** The product a TikTok account row posts for: its rules.product when the desk knows that product, else the product
 *  that lists the account or owns its video channel folder (a folder is never a product of its own). */
function tiktokOwner(W, c) {
  const named = c.rules?.product ?? null;
  if (named && W.products.some(p => p.id === named)) return named;
  const listed = W.products.find(p => (p.tiktok_accounts ?? []).some(a => tiktokChannelId(a.handle) === c.key));
  if (listed) return listed.id;
  const dir = c.rules?.video_channel;
  return (dir && W.products.find(p => (p.video_channels ?? []).includes(dir))?.id) || named;
}
const sorted = rows => rows.sort((a, b) => String(a.key).localeCompare(String(b.key)));
/** A product's live TikTok account rows; the retired legacy `tiktok` row is not one. */
export const tiktokRows = (W, product) => sorted((W.channels ?? []).filter(c => platformOf(c.key) === 'tiktok' && c.key !== 'tiktok' && c.publisher === 'browser' && c.paused_reason !== 'retired' && tiktokOwner(W, c) === product));
/**
 * A product's X or Facebook browser rows: those that name it (rules.product), and the unbound row of the platform when the
 * product declared an account there (accounts.<platform> in products.json) and no other product claims the row.
 */
export function socialRows(W, product, platform) {
  const prod = W.products.find(p => p.id === product);
  return sorted((W.channels ?? []).filter(c => platformOf(c.key) === platform && c.publisher === 'browser' && c.paused_reason !== 'retired'
    && (c.rules?.product ? c.rules.product === product : !!prod?.accounts?.[platform])));
}
/**
 * A profile's sign-in on a platform as the desk shows it, from Nest's own state: {state: signed_in | signed_out | never,
 * at}, or {state: null, why, grant?} when it cannot be read (no_grant carries the link that grants it). Null without a
 * profile. `href` opens the profile's sign-in on that site.
 */
export function signInOf(W, profile, platform) {
  if (!profile) return null;
  const host = PLATFORM_HOST[platform] ?? null;
  const s = siteState(W.profiles, profile, host);
  return { ...s, host, href: signInLink(profile, host), ...(s.why === 'no_grant' ? { grant: grantLink(W.soot) } : {}) };
}
/**
 * One account line of a cell: running, signed out, or paused (by a person, or waiting for its resume after a sign-in).
 * A TikTok line is signed out when its row says so; an X or Facebook line also when its profile reads signed out in Nest
 * before the first run noticed (a row that is not paused yet).
 */
export const accountLine = (W, c) => {
  const platform = platformOf(c.key);
  const profile = typeof c.rules?.profile === 'string' ? c.rules.profile : null;
  const sign_in = signInOf(W, profile, platform);
  const out = !c.paused && platform !== 'tiktok' && sign_in?.state === 'signed_out';
  return { channel: c.key, account: c.account ?? null, profile, video_channel: c.rules?.video_channel ?? null,
    paused: !!c.paused, paused_reason: c.paused_reason ?? null, state: out || c.paused_reason === 'signed_out' && c.paused ? 'signed_out' : !c.paused ? 'ok' : 'paused', sign_in };
};
/** The cell of a platform whose accounts are browser rows: signed_out wins, then ok, else paused. Null when it has none. */
export function browserCell(W, base, rows) {
  const lines = rows.map(c => accountLine(W, c));
  if (!lines.length) return null;
  const state = W.state.pause.all ? 'paused' : lines.some(l => l.state === 'signed_out') ? 'signed_out' : lines.some(l => l.state === 'ok') ? 'ok' : 'paused';
  const first = lines.find(l => l.state === 'signed_out') ?? lines.find(l => l.state === 'ok') ?? lines[0];
  return { ...base, state, via: 'browser', account: lines.map(l => l.account ?? l.channel).join(', '), profile: first.profile, sign_in: first.sign_in, accounts: lines };
}
