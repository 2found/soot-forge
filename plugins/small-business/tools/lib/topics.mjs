// The topic queue the marketing plan reads: a content opportunity (auto-go) or a shipped change becomes one topic, handed
// over one at a time (topic_next) and reconciled with the posts marketing wrote (topic_sync). When marketing runs on
// another machine it reads the same queue with product-loop's topics_pull and topic_report (topic-events.mjs folds what it says).
import { eq, fold, short } from './base.mjs';
import { hostProduct, productId, scopeProduct } from './products.mjs';

const wordsOf = q => new Set(fold(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean));
/** Two phrases a search engine would answer with the same page: at least four fifths of their words are shared. */
export function samePhrase(a, b) {
  const x = wordsOf(a), y = wordsOf(b);
  if (!x.size || !y.size) return false;
  const both = [...x].filter(w => y.has(w)).length;
  return both / (x.size + y.size - both) >= 0.8;
}
/** How long a written phrase keeps its post: a refresh of that post, not a second one, is the work until then. */
const SAME_FOR_MS = 180 * 86_400_000;
/** The product's topic that already covers this phrase (dropped ones do not count), or null. Two posts on one phrase compete with each other. */
export async function coveredBy(store, product, query, now) {
  const rows = await store.query('topics', [], { order: 'created_at', desc: true, limit: 300 });
  return rows.find(t => t.state !== 'dropped' && (t.product ?? null) === (product ?? null) && !(now - Date.parse(t.created_at) > SAME_FOR_MS) && samePhrase(t.query, query)) ?? null;
}

export async function queueTopic(store, opp, kind, reason, query) {
  const q = short(query || opp.query || opp.title, 120);
  if (await store.one('topics', [eq('opportunity_ref', opp.ref), eq('kind', kind)])) return false;
  await store.insert('topics', { query: q, reason: short(reason, 200), opportunity_ref: opp.ref, product: opp.product ?? null, awareness: opp.awareness ?? null, kind, state: 'queued' });
  return true;
}

const HOUR = 3_600_000;
/** How long marketing keeps a handed topic (marketing `plan` holds `plan_topic` the same 48 hours). */
export const HOLD_MS = 48 * HOUR;
/**
 * Topic states: queued -> handed (given to marketing, nothing written yet) -> written (a post with the keyword exists,
 * `post` is its id), or back to queued when the hold ends with no post. `covered` is a topic marketing already had a post
 * for and `dropped` one with nothing in it for a reader: closed, and never measured. `taken` is the old name of handed: rows written by earlier versions stay readable and
 * are reconciled like handed ones.
 */
export const HANDED = ['handed', 'taken'];
export const CLOSED = ['covered', 'dropped'];

/** The oldest queued topic, marked handed. In a chain (`chain: true`) it is only the query, one at a time and at most one a day. */
export async function topic_next(input, deps) {
  const { store, now } = deps;
  // One product (input, else the run's own) takes only its own topics (an unlabeled one reads as the host's); none takes any.
  const want = scopeProduct(input, deps.env);
  const host = want ? await hostProduct(store, null) : null;
  const mine = t => !want || (productId(t.product) ?? host) === want;
  if (input.chain) {
    // Marketing keeps one handed topic at a time, so a second would be lost: wait until it is written or the hold ends.
    for (const st of HANDED) {
      const held = (await store.query('topics', [eq('state', st)], { order: 'updated_at', desc: true, limit: 50 })).find(mine);
      if (held && now - Date.parse(held.updated_at) < HOLD_MS) return {};
    }
    const last = (await store.query('topics', [eq('state', 'written')], { order: 'updated_at', desc: true, limit: 50 })).find(mine);
    if (last && now - Date.parse(last.updated_at) < 20 * HOUR) return {};
  }
  const next = (await store.query('topics', [eq('state', 'queued')], { order: 'created_at', desc: false, limit: want ? 100 : 1 })).find(mine);
  if (!next) return {};
  await store.update('topics', next.id, { state: 'handed' });
  // The awareness level rides with the topic (only when it has one) so marketing writes the post for that reader.
  const aw = next.awareness ? { awareness: next.awareness } : {};
  return input.chain ? { query: next.query, ...aw } : { query: next.query, reason: next.reason, opportunity_ref: next.opportunity_ref, ...aw };
}

/**
 * Chain step after marketing `plan`: its output lists the keywords of the newest posts (`topic_posts`). A handed topic
 * with a post becomes `written` (with the post id); one whose 48 h hold ended with no post goes back to the queue.
 * The input is passed through unchanged so the schedule still wakes on marketing's own verdict.
 */
export async function topic_sync(input, deps) {
  const { store, now } = deps;
  const posts = Array.isArray(input.topic_posts) ? input.topic_posts.filter(p => p && typeof p.keyword === 'string' && typeof p.post === 'string') : [];
  const changed = [];
  // The post's own numbers (publish date, GSC or campaign clicks, attributed sign-ups): null when not measured, never 0.
  const own = p => ({
    post_url: typeof p.url === 'string' ? short(p.url, 300) : null,
    published_at: typeof p.published_at === 'string' && Number.isFinite(Date.parse(p.published_at)) ? new Date(p.published_at).toISOString() : null,
    post_clicks: Number.isFinite(p.clicks) ? p.clicks : null,
    post_signups: Number.isFinite(p.signups) ? p.signups : null,
  });
  for (const st of HANDED) {
    for (const t of await store.query('topics', [eq('state', st)], { order: 'created_at', desc: false, limit: 50 })) {
      const hit = posts.find(p => fold(p.keyword) === fold(t.query));
      if (hit) { await store.update('topics', t.id, { state: 'written', post: short(hit.post, 64), ...own(hit) }); changed.push({ query: t.query, state: 'written', post: hit.post }); }
      else if (now - Date.parse(t.updated_at) >= HOLD_MS) { await store.update('topics', t.id, { state: 'queued' }); changed.push({ query: t.query, state: 'queued' }); }
    }
  }
  // A written topic keeps learning how its post does (the review reads this), without being reported as a change.
  for (const t of await store.query('topics', [eq('state', 'written')], { order: 'updated_at', desc: true, limit: 50 })) {
    const hit = posts.find(p => p.post === t.post);
    if (!hit) continue;
    const next = own(hit);
    if (Object.keys(next).some(k => next[k] !== null && next[k] !== (t[k] ?? null))) await store.update('topics', t.id, Object.fromEntries(Object.entries(next).filter(([, v]) => v !== null)));
  }
  return changed.length ? { ...input, topic_sync: changed } : { ...input };
}
