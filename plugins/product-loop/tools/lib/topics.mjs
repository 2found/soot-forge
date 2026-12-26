// The topic queue for a Marketing team on another machine than the team that keeps the goals, the same split as a build
// (builds.mjs): Marketing pulls. `topics_pull` reads that team's `topics` item and says "handed" on its insert-only queue
// `topic_events`; `topic_report` says what came of the topic (a draft written, a post published with its address and
// numbers, a post that already covered it, or nothing in it for a reader). small-business folds those rows. No model.
import { fail, getState, iso, safeUrl, setState, short } from './base.mjs';
import { businessTeam, dataInsert, dataQuery, runtimeOf } from './runtime.mjs';
import { productId, scopeProduct } from './products.mjs';

/** How long a handed topic is Marketing's: small-business puts it back in the queue after the same 48 hours. */
export const HOLD_MS = 48 * 3_600_000;
const CLOSED = ['covered', 'dropped'];
const REF = /^OP-[0-9A-F]{8}$/;
const KINDS = ['content', 'launch'];
export const REPORTS = ['written', 'published', ...CLOSED];
const MORE = 10;
const count = v => (Number.isFinite(v) && v >= 0 ? v : null);
/** Topics this machine already reported: the other side folds a report minutes later, so they are not handed out again meanwhile. */
export const REPORTED = 'topics_reported';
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
