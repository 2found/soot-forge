// Whether a product has anything for the weekly publish run, asked before that run wakes a model: a draft nobody published, or
// a post that went live lately for a topic the business team handed out (it wants to hear of it).
import { fail, eq } from './store.mjs';

const PRODUCT = /^[a-z0-9][a-z0-9-]{0,31}$/;
const DAY = 86_400_000;
/** The parts the weekly run publishes; a social post goes through the post chain. */
const PARTS = ['blog', 'community', 'newsletter'];
/** A draft untouched for longer is not this week's work: the desk still shows it. */
export const DRAFT_DAYS = 28;
export const LIVE_DAYS = 8;
const TOPIC = /\bOP-[0-9A-F]{8}\b/;

/** bundle_due {product?}: {notify, drafts: [{ref, title, revision}], live: [{ref, title, topic}], reason?}. Read only, no hub. */
export async function bundle_due(input, { store, project = null, now }) {
  const product = input.product ?? project;
  if (!PRODUCT.test(String(product ?? ''))) fail('invalid_request', 'product is a product id (or run this in a run about one product).');
  const items = await store.query('library', [eq('kind', 'item'), eq('product', product)], { order: 'mtime', desc: true, limit: 200 });
  const out = new Map();
  for (const r of await store.query('releases', [eq('product', product)], { order: 'updated_at', desc: true, limit: 200 })) {
    if (r.state === 'posted' || r.state === 'scheduled') out.set(r.ref, [...(out.get(r.ref) ?? []), r]);
  }
  const drafts = [], live = [];
  for (const { ref, title, meta } of items) {
    if (!meta || !(meta.channels ?? []).some(c => PARTS.includes(c))) continue;
    const sent = out.get(ref) ?? [], topic = TOPIC.exec(JSON.stringify(meta))?.[0];
    const changed = Date.parse(meta.revised_at ?? meta.updated_at ?? meta.created_at);
    if (meta.state === 'drafting' && !sent.some(r => Number(r.revision) >= Number(meta.revision ?? 1)) && now - changed < DRAFT_DAYS * DAY) drafts.push({ ref, title, revision: meta.revision ?? 1 });
    if (topic && sent.some(r => r.state === 'posted' && now - Date.parse(r.slot_at ?? r.updated_at) < LIVE_DAYS * DAY)) live.push({ ref, title, topic });
  }
  const notify = drafts.length + live.length > 0;
  return { notify, product, drafts: drafts.slice(0, 20), live: live.slice(0, 20), ...(notify ? {} : { reason: 'nothing_to_publish' }) };
}
