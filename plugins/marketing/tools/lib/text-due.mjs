// Whether the team has a text channel a post can go to today, asked before the daily text run wakes a model. A channel
// that is signed out, paused or already holding a week of unapproved drafts takes no new one.
import { eq } from './store.mjs';
import { platformOf } from './guard.mjs';
import { getSettings } from './ops.mjs';
import { DRAFT_PLATFORMS } from './item-social.mjs';

/** Drafts waiting on one channel before the daily run stops adding: a week of them. */
export const MAX_WAITING = 7;

/** text_due: {notify, channels: [{channel, waiting}], skipped: [{channel, why}], reason?}. Read only. */
export async function text_due(_input, { store }) {
  const settings = await getSettings(store);
  const rows = (await store.query('channels', [], { limit: 50 })).filter(c => DRAFT_PLATFORMS.includes(platformOf(c.key)) && c.paused_reason !== 'retired');
  const channels = [], skipped = [];
  for (const c of rows) {
    const waiting = (await Promise.all(['draft', 'ready'].map(s => store.query('posts', [eq('channel', c.key), eq('state', s)], { limit: 50 })))).flat().length;
    const why = settings.paused_all ? 'paused_all' : c.paused ? c.paused_reason ?? 'paused' : waiting >= MAX_WAITING ? 'enough_waiting' : null;
    if (why) skipped.push({ channel: c.key, why }); else channels.push({ channel: c.key, waiting });
  }
  return { notify: channels.length > 0, channels, skipped, ...(channels.length ? {} : { reason: skipped.length ? 'no_channel_open' : 'no_text_channel' }) };
}
