// Whether a product has a text channel a post can go to today, asked before the daily text run wakes a model. A channel
// that is signed out, paused or already holding a week of unapproved drafts takes no new one.
import { fail, eq } from './store.mjs';
import { platformOf } from './guard.mjs';
import { getSettings } from './ops.mjs';
import { DRAFT_PLATFORMS } from './item-social.mjs';

const PRODUCT = /^[a-z0-9][a-z0-9-]{0,31}$/;
/** Drafts waiting on one channel before the daily run stops adding: a week of them. */
export const MAX_WAITING = 7;

/** text_due {product?}: {notify, channels: [{channel, waiting}], skipped: [{channel, why}], reason?}. Read only. */
export async function text_due(input, { store, project = null }) {
  const product = input.product ?? project;
  if (!PRODUCT.test(String(product ?? ''))) fail('invalid_request', 'product is a product id (or run this in a run about one product).');
  const settings = await getSettings(store);
  const rows = (await store.query('channels', [], { limit: 50 })).filter(c => DRAFT_PLATFORMS.includes(platformOf(c.key)) && c.paused_reason !== 'retired');
  const own = rows.filter(c => c.rules?.product === product);
  const channels = [], skipped = [];
  for (const c of own.length ? own : rows.filter(c => c.key === platformOf(c.key) && !c.rules?.product)) {
    const waiting = (await Promise.all(['draft', 'ready'].map(s => store.query('posts', [eq('channel', c.key), eq('state', s)], { limit: 50 })))).flat().length;
    const why = settings.paused_all ? 'paused_all' : c.paused ? c.paused_reason ?? 'paused' : waiting >= MAX_WAITING ? 'enough_waiting' : null;
    if (why) skipped.push({ channel: c.key, why }); else channels.push({ channel: c.key, waiting });
  }
  return { notify: channels.length > 0, product, channels, skipped, ...(channels.length ? {} : { reason: skipped.length ? 'no_channel_open' : 'no_text_channel' }) };
}
