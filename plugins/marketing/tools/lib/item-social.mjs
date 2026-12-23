// An item's social parts are P- drafts of the plugin's own posts chain (draft_save → check → schedule → due → claim →
// record), keyed by request_id `<item>:<platform>` (`…:<platform>:<lang>` for a language other than the product's own),
// so saving an item again edits the draft and never queues a second post. The hub social queue is retired: it refuses
// new work (`retired`) and only its old rows are drained (release_due). A part with no P- channel to go on (TikTok is
// video only; Reddit is a hand-off; no account set up for the product) stays a file, as `local`.
import { fail, eq, IN_FLIGHT } from './store.mjs';
import { platformOf } from './guard.mjs';
import { draft_save } from './ops.mjs';

/** Platforms whose text parts become P- drafts. */
export const DRAFT_PLATFORMS = ['x', 'facebook'];
/** The refusal for the retired hub social queue: what to do instead. */
export const RETIRED_NEXT = 'Social posts are drafts of the posts chain now: draft_save (or item_save, which saves them for you), then check, then schedule; the Poster posts them. publish_bundle and social_queue take no social parts.';
export const retired = (what) => fail('retired', `${what} is retired. ${RETIRED_NEXT}`);
const P_REF = /^P-[0-9A-Z]+$/;

/** The channel row a product's post on this platform goes on: its own account's row, else the platform's one row. */
export async function channelFor(store, product, platform) {
  const rows = (await store.query('channels', [], { limit: 50 })).filter(c => platformOf(c.key) === platform && c.paused_reason !== 'retired');
  const own = rows.filter(c => c.rules?.product === product).sort((a, b) => Number(!!a.paused) - Number(!!b.paused) || a.key.localeCompare(b.key));
  return (own[0] ?? rows.find(c => c.key === platform && !c.rules?.product) ?? null)?.key ?? null;
}

/**
 * One social part of item_save as a P- draft. Returns {entry} (fields for the item's meta.posts entry: id, revision,
 * status, channel_key) or {local, note}: keep the part as a file only, with the reason.
 */
export async function savePart({ store, now, soot }, { ref, product, primary, old, part }) {
  const platform = part.channel;
  if (!DRAFT_PLATFORMS.includes(platform)) return { local: true, note: `${platform} ${part.lang}: ${platform === 'tiktok' ? 'TikTok posts are videos (video_import)' : 'no posting channel'}, saved as a file only` };
  const key = await channelFor(store, product, platform);
  if (!key) return { local: true, note: `${platform} ${part.lang}: no ${platform} channel for ${product} (channels_setup first), saved as a file only` };
  // A hub-era part (SP- id) stays as it was: its row is the hub's, drained by release_due; a P- draft would post it twice.
  if (old?.id && !P_REF.test(old.id)) return { entry: {}, note: `${platform} ${part.lang}: ${old.id} is a hub-era draft, kept as it was (the hub social queue is retired)` };
  const request_id = `${ref}:${platform}${part.lang === primary ? '' : `:${part.lang}`}`;
  const mine = (P_REF.test(old?.id ?? '') ? old.id : null);
  const row = await store.one('posts', mine ? [eq('ref', mine)] : [eq('request_id', request_id)]);
  const body = part.text, link = part.link ?? undefined;
  if (!row) {
    const r = await draft_save({ request_id, kind: 'social', channel: key, body, ...(link ? { link } : {}) }, { store, now, soot });
    return { entry: { id: r.id, revision: r.revision, status: r.state, channel_key: key } };
  }
  const same = row.body === body && (row.link ?? null) === (part.link ?? null);
  if (same) return { entry: { id: row.ref, revision: row.revision, status: row.state, channel_key: row.channel } };
  if (IN_FLIGHT.includes(row.state)) return { entry: { id: row.ref, revision: row.revision, status: row.state, channel_key: row.channel }, note: `${platform} ${part.lang}: ${row.ref} is ${row.state}; the new words were not applied (unpublish or confirm it first)` };
  const r = await draft_save({ kind: 'social', channel: row.channel, id: row.ref, expected_revision: row.revision, body, ...(link ? { link } : {}) }, { store, now, soot });
  return { entry: { id: r.id, revision: r.revision, status: r.state, channel_key: row.channel } };
}
