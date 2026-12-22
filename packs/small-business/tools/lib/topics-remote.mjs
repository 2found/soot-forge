// The topic queue when Marketing runs on another machine than the business team, the same split as a build (builds.mjs):
// Marketing pulls. `topics_pull` reads the business team's `topics` item and says "handed" on its insert-only queue
// `topic_events`; `topic_report` says what came of the topic (a draft written, a post published with its address and
// numbers, a post that already covered it, or nothing in it for a reader). `applyTopicEvents`, run by handoff_events_apply where the topics are, folds
// those rows into `topics` in order, each once, and puts a topic nobody wrote within the hold back in the queue. No model.
import { eq, fail, getState, iso, safeUrl, setState, short } from './base.mjs';
import { dataInsert, dataQuery, runtimeOf } from './runtime.mjs';
import { productId, scopeProduct } from './products.mjs';
import { businessTeam } from './builds.mjs';
import { CLOSED, HANDED, HOLD_MS } from './topics.mjs';
import { readQueue } from './queue.mjs';

const REF = /^OP-[0-9A-F]{8}$/;
const KINDS = ['content', 'launch'];
export const REPORTS = ['written', 'published', ...CLOSED];
const MORE = 10;
const count = v => (Number.isFinite(v) && v >= 0 ? v : null);
/** Topics this machine already reported: the other side folds a report minutes later, so they are not handed out again meanwhile. */
const REPORTED = 'topics_reported';
const keyOf = (ref, kind) => `${ref}:${kind}`;
const reported = async (store, now) => Object.fromEntries(Object.entries((await getState(store, REPORTED)) ?? {}).filter(([, at]) => now - Date.parse(at) < HOLD_MS));
const kindOf = v => (KINDS.includes(v) ? v : 'content');

/** One event row on the business team's queue; {ok} or {error}. */
const tell = (rt, deps, topic, state, more = {}) => dataInsert(rt, businessTeam(deps.env), 'topic_events',
  { opportunity_ref: topic.ref, kind: topic.kind, product: topic.product ?? null, state, at: iso(deps.now), ...more });

/**
 * The topic to write now: one already handed and still held, else the oldest queued one, which is marked handed. `more` is
 * what else waits, so a topic the site already covers can be reported in the same run. Asking twice hands out the same topic
 * until it is reported.
 */
export async function topics_pull(input, deps) {
  const rt = runtimeOf(deps.env, 'topics_unreadable');
  if (rt.skip) return rt.skip;
  const want = scopeProduct(input, deps.env), rows = [], told = await reported(deps.store, deps.now);
  for (const state of ['handed', 'queued']) {
    const got = await dataQuery(rt, businessTeam(deps.env), 'topics', { filter: { state, ...(want ? { product: want } : {}) }, limit: 100 });
    if (got.error) return { ok: true, skipped: true, reason_code: 'topics_unreadable', reason: 'data_failed', detail: short(got.error, 200), notify: false, wake: false };
    rows.push(...got.rows.filter(r => r?.state === state && REF.test(r.opportunity_ref ?? '') && r.query && !told[keyOf(r.opportunity_ref, kindOf(r.kind))] && (!want || productId(r.product) === want))
      .sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''))));
  }
  const view = r => ({ ref: r.opportunity_ref, kind: kindOf(r.kind), query: short(r.query, 120), ...(r.reason ? { reason: short(r.reason, 200) } : {}), ...(r.awareness ? { awareness: r.awareness } : {}), product: productId(r.product) });
  const [next, ...rest] = rows;
  if (!next) return { topic: null, waiting: 0, notify: false, wake: false };
  const topic = view(next);
  // Not told is not lost: the topic stays queued there and the same one comes back on the next pull.
  const said = next.state === 'handed' ? { ok: true } : await tell(rt, deps, topic, 'handed');
  return { topic, waiting: rest.length, ...(rest.length ? { more: rest.slice(0, MORE).map(r => { const { ref, kind, query } = view(r); return { ref, kind, query }; }) } : {}), ...(said.error ? { unsent: said.error } : {}), notify: true, wake: true };
}

/** What Marketing did with one topic, told to the business team. */
export async function topic_report(input, deps) {
  const ref = String(input.ref ?? ''), state = input.state;
  if (!REF.test(ref)) fail('invalid_request', 'ref is the topic ref topics_pull gave (OP-XXXXXXXX).');
  if (!REPORTS.includes(state)) fail('invalid_request', `state is one of ${REPORTS.join(', ')}.`);
  const url = input.url === undefined ? null : safeUrl(input.url)?.toString() ?? fail('invalid_request', 'url must be a full https address.');
  const post = input.post ? short(input.post, 64) : null;
  if (state !== 'dropped' && (state === 'written' ? !post : !url)) fail('invalid_request', state === 'written' ? 'written needs post: the id or slug of the draft.' : `${state} needs url: the address of the post.`);
  const at = input.published_at === undefined ? null : Date.parse(input.published_at);
  if (at !== null && !(at <= deps.now)) fail('invalid_request', 'published_at is a past date and time.');
  const rt = runtimeOf(deps.env, 'topics_unsendable');
  if (rt.skip) return rt.skip;
  const r = await tell(rt, deps, { ref, kind: kindOf(input.kind), product: scopeProduct(input, deps.env) }, state,
    { post, url, published_at: state === 'published' ? iso(at ?? deps.now) : null, clicks: count(input.clicks), signups: count(input.signups) });
  if (r.error) fail('not_sent', `The business team did not get the report (${short(r.error, 160)}). Call again later.`);
  await setState(deps.store, REPORTED, { ...await reported(deps.store, deps.now), [keyOf(ref, kindOf(input.kind))]: iso(deps.now) });
  return { ok: true, ref, state };
}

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
