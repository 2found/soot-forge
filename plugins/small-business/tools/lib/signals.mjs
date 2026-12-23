// signals: the compact packet (at most 4.5 KiB) the weekly opportunities are chosen from. Numbers and refs,
// never raw text from customers: the active goals and which are behind, metric changes against the previous period, the top
// sources, why support handed over to a person, what readers asked for or lacked (optional),
// the opportunities and decisions so far and the last launches.
import { eq, inList, getJson, getState, safeUrl, short, addDays, ictDay } from './base.mjs';
import { latestBoard, labelOf, boardFor, boardCache, dataProducts } from './board.mjs';
import { hitRate } from './review.mjs';
import { productId, rowProduct, scopeProduct } from './products.mjs';
import { goalOf } from './rules.mjs';
import { byState, goalNow } from './pace.mjs';
import { teamUse } from './runtime.mjs';

export const MAX_BYTES = 4608;
/** Older opportunities the digest must not propose again: every one later, gone or dropped in the last 8 weeks, newest first. */
const OPEN_MAX = 24, OPEN_DROP_DAYS = 56;

const CS_WHY = { forbidden: () => '', unreachable: () => '', failed: () => '', bad: () => '' };

const KINDS = ['feature_request', 'bug', 'complaint', 'question', 'feedback'];
const FEEDBACK_DAYS = 14, FEEDBACK_SESSIONS = 40, FEEDBACK_BYTES = 1024, SAMPLES = 5;

/** A short, general line: no address, link, number run, handle or long id survives. */
export const scrub = text => short(String(text ?? '')
  .replace(/https?:\/\/\S+|www\.\S+/gi, '')
  .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '')
  .replace(/@\w+/g, '')
  .replace(/\+?\d[\d .-]{5,}\d/g, '')
  .replace(/\b[A-Za-z0-9_-]{16,}\b/g, '')
  .replace(/\b[A-Z]{2,8}[-\s]?[A-Z0-9]*\d[A-Z0-9]*\b/g, ''), 70);

/**
 * LEGACY fallback (used only when the contract item cs.voc is unavailable): what readers asked for or lacked, from the CS runtime's feedback desk: each note is a conversation of the
 * `desk` Soot (source event) whose first message holds `Loại:` and `Tóm tắt:`. Counts by kind plus up to five
 * scrubbed samples per kind, at most 1 KiB. Null when unset; {error} on a failure.
 */
export async function csFeedback(deps) {
  const url = safeUrl(deps.env.CS_RUNTIME_URL);
  if (!url || !deps.env.CS_RUNTIME_TOKEN) return null;
  const headers = { Authorization: `Bearer ${deps.env.CS_RUNTIME_TOKEN}` };
  const list = await getJson(deps, new URL('/v1/sessions?source=event&limit=100', url), headers, CS_WHY);
  if (list.error) return { error: list.error.code };
  const since = deps.now - FEEDBACK_DAYS * 86_400_000;
  const desk = (Array.isArray(list.out.sessions) ? list.out.sessions : [])
    .filter(x => x?.soot === 'desk' && typeof x.id === 'string' && /^[\w-]+$/.test(x.id) && !(Date.parse(x.created) < since))
    .slice(0, FEEDBACK_SESSIONS);
  const notes = (await Promise.all(desk.map(async x => {
    const m = await getJson(deps, new URL(`/v1/sessions/${x.id}/messages?limit=1`, url), headers, CS_WHY);
    const text = String(m.out?.messages?.[0]?.text ?? '');
    const kind = /^Loại:\s*(\w+)/m.exec(text)?.[1], summary = /^Tóm tắt:\s*(.+)$/m.exec(text)?.[1];
    return KINDS.includes(kind) ? { kind, summary: scrub(summary) } : null;
  }))).filter(Boolean);
  if (!notes.length) return { n: {}, ex: {} };
  const n = {}, ex = {};
  for (const x of notes) {
    n[x.kind] = (n[x.kind] ?? 0) + 1;
    if (x.summary && (ex[x.kind] ??= []).length < SAMPLES && !ex[x.kind].includes(x.summary)) ex[x.kind].push(x.summary);
  }
  const out = { n, ex };
  for (let keep = SAMPLES; keep >= 0 && Buffer.byteLength(JSON.stringify(out)) > FEEDBACK_BYTES; keep--) {
    for (const k of Object.keys(ex)) ex[k] = ex[k].slice(0, keep);
  }
  return out;
}

const pct = (v, p) => (Number.isFinite(v) && Number.isFinite(p) && p > 0 ? Math.round(((v - p) / p) * 100) : null);

/** Shrink the lists, least important first, until the packet fits. */
export function fit(packet) {
  const size = () => Buffer.byteLength(JSON.stringify(packet));
  // The awareness tally is a summary the digest can do without: it goes before any history.
  const trims = [['cohorts', 2], ['plans', 3], ['awareness'], ['ai_use'], ['decisions', 3], ['decisions', 1], ['sources', 3], ['reasons', 3], ['launched', 1], ['decisions', 0], ['open', 12], ['sources', 1], ['reasons', 1], ['waiting', 3], ['open', 6]];
  for (const [k, n] of trims) {
    if (size() <= MAX_BYTES) break;
    if (n === undefined) delete packet[k];
    else if (Array.isArray(packet[k])) packet[k] = packet[k].slice(0, n);
  }
  if (size() > MAX_BYTES && packet.cs_feedback) packet.cs_feedback = { n: packet.cs_feedback.n };
  for (const t of ['title']) if (size() > MAX_BYTES) for (const list of [packet.waiting, packet.later]) for (const o of list ?? []) o[t] = short(o[t], 40);
  if (size() > MAX_BYTES) for (const o of packet.open ?? []) o.t = short(o.t, 28);
  // The goals say what the week is for, the most useful lines for the digest: they are cut last.
  if (size() > MAX_BYTES && Array.isArray(packet.metrics)) packet.metrics = packet.metrics.slice(0, 12);
  if (size() > MAX_BYTES && Array.isArray(packet.metrics)) packet.metrics = packet.metrics.slice(0, 6);
  if (size() > MAX_BYTES) for (const list of [packet.sources, packet.cohorts, packet.plans, packet.launched]) if (Array.isArray(list)) list.length = 0;
  if (size() > MAX_BYTES && packet.goals) packet.goals = packet.goals.slice(0, 4).map(g => ({ id: g.id, t: short(g.t, 40), st: g.st }));
  return packet;
}

export async function pluginetFor(deps, { voc = false, product = null } = {}) {
  const { store } = deps;
  const want = productId(product);
  const host = await getState(store, 'host_product');
  // The HTTP board as before; a business whose Soots record numbers (metrics_record) gets its newest recorded board.
  let board = want ? null : await latestBoard(store), metrics, pBoard = null;
  if (want) {
    // One product: its own board (HTTP and recorded numbers), never another product's.
    pBoard = await boardFor(store, deps.env ?? {}, want, host);
    if (!pBoard) return null;
    const raw = await latestBoard(store, want, host);
    board = { product: want, period_from: pBoard.from, period_to: pBoard.to, sources: pBoard.sources ?? [], support: { handoff_reasons: pBoard.reasons ?? [], by_state: raw?.support?.by_state ?? null }, cohorts: pBoard.cohorts, plans: pBoard.plans };
    metrics = pBoard.tiles.map(t => ({ k: t.key, label: t.label, v: t.value, p: t.previous, pct: t.pct, ...(t.unit !== 'count' && t.unit !== 'vnd' ? { u: t.unit } : {}) }));
  } else if (board) metrics = Object.entries(board.metrics).map(([k, m]) => ({ k, label: labelOf(k, m), v: m.value, p: m.previous ?? null, pct: pct(m.value, m.previous) }));
  else {
    const products = await dataProducts(store);
    const host = await getState(store, 'host_product');
    const table = products.length ? await boardFor(store, deps.env ?? {}, products.includes(host) ? host : products[0], host) : null;
    if (!table) return null;
    board = { product: table.product, period_from: table.from, period_to: table.to, sources: [], support: null, cohorts: null, plans: null };
    metrics = [table.north, ...table.tiles].filter(Boolean).map(t => ({ k: t.key, label: t.label, v: t.value, p: t.previous, pct: t.pct, ...(t.unit !== 'count' && t.unit !== 'vnd' ? { u: t.unit } : {}) }));
  }
  const [oppsAll, decisionsAll, handoffsAll, topicsAll, queuedAll] = await Promise.all([
    store.query('opportunities', [], { order: 'updated_at', desc: true, limit: 60 }),
    store.query('decisions', [], { order: 'at', desc: true, limit: 200 }),
    store.query('handoffs', [], { order: 'updated_at', desc: true, limit: 20 }),
    store.query('topics', [], { order: 'created_at', desc: true, limit: 200 }),
    store.query('topics', [eq('state', 'queued')], { desc: true, limit: 50 }),
  ]);
  // With a product, every list narrows to it by the same rule as the page (a row without a label is its opportunity's, else the host's).
  const oppProduct = new Map(oppsAll.map(o => [o.ref, productId(o.product)]));
  const mine = (rows, ref) => (want ? rows.filter(r => rowProduct(r, oppProduct, host, ref) === want) : rows);
  const opps = want ? oppsAll.filter(o => (productId(o.product) ?? host ?? null) === want) : oppsAll;
  const decisions = mine(decisionsAll, 'opportunity_ref'), handoffs = mine(handoffsAll, 'opportunity');
  const topics = mine(topicsAll, 'opportunity_ref'), queued = mine(queuedAll, 'opportunity_ref');
  // What the numbers are for: the active cycle goals, the one that is behind first.
  const boards = boardCache(store, deps.env, host);
  const active = (await store.query('goals', [eq('status', 'active'), inList('level', ['direction', 'cycle'])], { limit: 200 })).map(goalOf).filter(g => !want || (g.project || host) === want);
  const cycles = (await Promise.all(active.filter(g => g.level === 'cycle').map(g => goalNow(g, g.project || host, boards, deps.now)))).sort(byState);
  const goals = cycles.slice(0, 8).map(g => ({ id: g.id, t: short(g.title, 70), st: g.state, m: g.key, v: g.value, to: g.target, left: g.days_left }));
  const direction = active.find(g => g.level === 'direction');
  const aiUse = await teamUse(deps.env);
  // Awareness levels the content topics of the last 8 weeks spoke to, so the digest keeps a mix.
  const since = addDays(ictDay(deps.now), -56), awareness = {};
  for (const t of topics) if (t.kind === 'content' && t.awareness && String(t.created_at).slice(0, 10) >= since) awareness[t.awareness] = (awareness[t.awareness] ?? 0) + 1;
  // CS_RUNTIME_URL is the host product's support runtime: another product's packet never carries its feedback.
  const hostCs = !want || want === productId(host);
  // The contract item cs.voc (read by the digest through the data tool) replaces the desk scrape; the scrape is the fallback when voc is unavailable.
  const feedback = voc || !hostCs ? null : await csFeedback(deps).catch(() => ({ error: 'failed' }));
  const rate = hitRate(decisions);
  const packet = {
    product: board.product, period: [board.period_from, board.period_to],
    ...(direction ? { direction: short(direction.title, 100) } : {}), ...(goals.length ? { goals } : {}),
    metrics,
    sources: (board.sources ?? []).slice(0, 5).map(s => ({ s: short(s.source, 30), su: s.signups, fp: s.first_payers })),
    reasons: (board.support?.handoff_reasons ?? []).slice(0, 5).map(r => ({ r: short(r.reason, 40), n: r.count })),
    support: board.support?.by_state ?? null,
    // Anonymous cohorts and plans (additive fields of the scoreboard); null when the product does not serve them yet: "chưa có".
    cohorts: board.cohorts ? board.cohorts.slice(0, 4).map(c => ({ c: c.cohort, su: c.signups, w1: c.active_w1, w2: c.active_w2, w4: c.active_w4, fp: c.first_payers })) : null,
    plans: board.plans ? board.plans.slice(0, 6).map(p => ({ t: p.tier, st: p.started, ac: p.active, rev: p.revenue_vnd })) : null,
    ...(voc ? { cs_voc: 'contract' } : {}),
    ...(feedback && !feedback.error ? { cs_feedback: feedback } : {}),
    ...(feedback?.error ? { cs_error: feedback.error } : {}),
    waiting: opps.filter(o => o.state === 'proposed').slice(0, 5).map(o => ({ ref: o.ref, title: short(o.title, 60), kind: o.kind })),
    later: opps.filter(o => o.state === 'later').slice(0, 3).map(o => ({ ref: o.ref, title: short(o.title, 60) })),
    // The rest of what is already open, decided or recently dropped, so a new item that names the same problem in other words is skipped.
    open: openOf(opps, deps.now),
    decisions: decisions.filter(d => d.decision !== 'later').slice(0, 6).map(d => ({ ref: d.opportunity_ref, d: d.decision, by: d.by, to: d.target_outcome, ...(d.goal ? { g: d.goal } : {}), exp: d.expected_delta, act: d.actual_delta })),
    hit_rate: rate.measured ? { hits: rate.hits, of: rate.measured } : null,
    launched: handoffs.filter(h => h.state === 'released').slice(0, 3).map(h => ({ ref: h.opportunity, at: String(h.released_at ?? h.updated_at).slice(0, 10) })),
    topics_queued: queued.length,
    ...(aiUse ? { ai_use: aiUse } : {}),
    ...(Object.keys(awareness).length ? { awareness } : {}),
  };
  return fit(packet);
}

/** Opportunities not already in `waiting`/`later` that a new proposal must not repeat: s is l (later), g (Go) or d (dropped lately). */
export function openOf(opps, now) {
  const shown = new Set([...opps.filter(o => o.state === 'proposed').slice(0, 5), ...opps.filter(o => o.state === 'later').slice(0, 3)].map(o => o.ref));
  const since = addDays(ictDay(now), -OPEN_DROP_DAYS);
  const keep = o => !shown.has(o.ref) && (o.state === 'later' || o.state === 'proposed' || o.state === 'go'
    || (o.state === 'drop' && String(o.updated_at ?? o.created_at ?? '').slice(0, 10) >= since));
  return opps.filter(keep).slice(0, OPEN_MAX).map(o => ({ ref: o.ref, t: short(o.title, 44), s: o.state === 'go' ? 'g' : o.state === 'drop' ? 'd' : 'l' }));
}

export async function signals(input, deps) {
  const packet = await pluginetFor(deps, { voc: input?.voc === true, product: scopeProduct(input, deps.env) });
  if (!packet) return { done: true, empty: true, note: 'Chưa có số liệu nào để lập bản tin.' };
  return { packet, notify: true, wake: true };
}
