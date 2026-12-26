// What a Marketing team on another machine did with a topic. It reads this team's `topics` item and writes the insert-only
// queue `topic_events` (the plugin product-loop: topics_pull, topic_report); `applyTopicEvents`, run by handoff_events_apply,
// folds those rows into `topics` in order, each once, and puts a topic nobody wrote within the hold back in the queue. No model.
import { eq, iso, safeUrl, short } from './base.mjs';
import { productId } from './products.mjs';
import { CLOSED, HANDED, HOLD_MS } from './topics.mjs';
import { readQueue } from './queue.mjs';

const REF = /^OP-[0-9A-F]{8}$/;
const KINDS = ['content', 'launch'], REPORTS = ['written', 'published', ...CLOSED];
const count = v => (Number.isFinite(v) && v >= 0 ? v : null);
const kindOf = v => (KINDS.includes(v) ? v : 'content');

/** Fold the new `topic_events` into `topics`; answers the changes. A closed topic only learns its numbers. */
export async function applyTopicEvents(deps, want = null) {
  const { store, now } = deps, changed = [], skipped = [];
  const queue = await readQueue(store, 'topic_events');
  for (const ev of queue.rows) {
    const kind = kindOf(ev.kind);
    const t = REF.test(ev.opportunity_ref ?? '') ? await store.one('topics', [eq('opportunity_ref', ev.opportunity_ref), eq('kind', kind)]) : null;
    if (!t || !['handed', ...REPORTS].includes(ev.state)) { skipped.push({ topic: ev.opportunity_ref ?? null, why: t ? 'bad_state' : 'unknown_topic' }); continue; }
    if (ev.product && t.product && ev.product !== t.product) { skipped.push({ topic: t.opportunity_ref, why: 'other_product' }); continue; }
    const url = safeUrl(ev.url)?.toString() ?? null, set = {};
    if (ev.state === 'handed') { if (t.state !== 'queued') continue; set.state = 'handed'; }
    else {
      const open = t.state === 'queued' || HANDED.includes(t.state);
      if (open) set.state = CLOSED.includes(ev.state) ? ev.state : 'written';
      if (CLOSED.includes(t.state) || (CLOSED.includes(ev.state) && !open)) continue;
      if (ev.post) set.post = short(ev.post, 64);
      if (url) set.post_url = short(url, 300);
      if (ev.state === 'published' && !t.published_at) set.published_at = Number.isFinite(Date.parse(ev.published_at)) ? iso(Date.parse(ev.published_at)) : iso(now);
      if (count(ev.clicks) !== null) set.post_clicks = ev.clicks;
      if (count(ev.signups) !== null) set.post_signups = ev.signups;
    }
    const news = Object.fromEntries(Object.entries(set).filter(([k, v]) => v !== (t[k] ?? null)));
    if (!Object.keys(news).length) continue;
    await store.update('topics', t.id, news);
    if (news.state || news.published_at) changed.push({ topic: t.opportunity_ref, state: news.published_at ? 'published' : news.state });
  }
  await queue.done();
  for (const st of HANDED) {
    for (const t of await store.query('topics', [eq('state', st)], { order: 'updated_at', limit: 50 })) {
      if ((want && productId(t.product) !== want) || now - Date.parse(t.updated_at) < HOLD_MS) continue;
      await store.update('topics', t.id, { state: 'queued' });
      changed.push({ topic: t.opportunity_ref, state: 'queued' });
    }
  }
  return { changed, skipped };
}
