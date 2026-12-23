// overview_view: the one page of the business (Kinh doanh) as one compact view model, for a person's page and for a Soot.
// Four answers: is each product on pace to its goals, what only the owner can answer, what is being done, what came of it.
// Codes and numbers only; the words are the page's. Everything is read from this plugin's tables, so opening the page calls
// no scoreboard and no model. A number that is not known is null, never a guess.
import { bytes, callerOf, getState, inList, iso, short } from './base.mjs';
import { boardCache, dataProducts, humanLabel, isStale, labelOf, tileOf, unitOf } from './board.mjs';
import { hostProduct, northStarOf, productId, scoreboardSources, syncKey } from './products.mjs';
import { breaks, goalOf } from './rules.mjs';
import { byState, goalNow, numberOf } from './pace.mjs';
import { buildsHere, isTask } from './handoff.mjs';
import { HANDED } from './topics.mjs';
import { hitRate, isHit } from './review.mjs';
import { ownerQuestion, plainNote } from './cards.mjs';

const DAY = 86_400_000;
/** The whole answer stays under this many bytes: long texts are shortened, an item is never dropped silently. */
export const MAX_BYTES = 40_000;
const MAX_NUMBERS = 6, MAX_RESULTS = 5, MAX_HISTORY = 100;
export const WAITING_ORDER = ['question', 'release', 'goal_draft', 'opportunity', 'stuck', 'task'];
const RUNNING_ORDER = ['building', 'answered', 'queued', 'measuring'];
/** Goals of no project, when the business has more than one product and none of them is known as the host's. */
const SHARED = { id: '_', name: 'Chung' };
export const SOURCE_ERRORS = ['forbidden', 'unreachable', 'failed', 'bad_board', 'bad_url'];

const KIND_OF = h => (isTask(h) && h.state !== 'approved' ? 'task' : { asking: 'question', delivered: 'release', blocked: 'stuck', draft_ready: 'stuck', no_repo: 'stuck' }[h.state] ?? null);
/** An approved build that no workshop took: this long after the owner's yes where one has reported before, at once where none ever did. */
const UNTAKEN_MS = DAY;
const UNTAKEN = 'Chưa có máy dựng nào nhận việc này. Bạn tự làm, hoặc nhờ Lead nối một máy dựng rồi thử lại.';
const untaken = (h, workshop, now) => h.state === 'approved' && !h.released_at && (!workshop || now - Date.parse(h.updated_at ?? h.created_at) > UNTAKEN_MS);
const STAGE_OF = { approved: 'queued', queued: 'queued', spawned: 'building', starting: 'building', building: 'building', answered: 'answered' };
/** The stages of `running` and the verdicts of a measured decision, as the page words them. */
export const STAGES = ['queued', 'building', 'answered', 'measuring'], VERDICTS = ['hit', 'miss', 'unmeasured'];
const known = v => typeof v === 'number' && Number.isFinite(v);

/** When a go decision is or will be measured: {verdict: hit|miss|unmeasured|null, from, check_at}. */
export function outcomeOf(d, opp, handoff, topic) {
  if (known(d.actual_delta) && known(d.expected_delta) && d.expected_delta !== 0) return { verdict: isHit(d.actual_delta, d.expected_delta) ? 'hit' : 'miss', from: null, check_at: null };
  if (d.reviewed_at) return { verdict: 'unmeasured', from: null, check_at: null };
  const from = opp?.kind === 'product' ? handoff?.released_at : opp?.kind === 'content' ? topic?.published_at : d.at;
  return { verdict: null, from: from ?? null, check_at: from && Number.isInteger(d.check_after_days) ? iso(Date.parse(from) + d.check_after_days * DAY) : null };
}

/** Everything the page needs from the tables, each row labelled with its product. */
async function load(store, host, want) {
  const [opps, handoffs, decisions, topics, goals, events] = await Promise.all([
    store.query('opportunities', [], { order: 'updated_at', desc: true, limit: 500 }),
    store.query('handoffs', [], { order: 'updated_at', desc: true, limit: 200 }),
    store.query('decisions', [], { order: 'at', desc: true, limit: 500 }),
    store.query('topics', [], { order: 'updated_at', desc: true, limit: 500 }),
    store.query('goals', [inList('status', ['draft', 'active'])], { limit: 500 }),
    store.query('handoff_events', [], { desc: true, limit: 1 }),
  ]);
  const oppOf = new Map(opps.map(o => [o.ref, o]));
  const mine = p => !want || p === want;
  const own = (rows, ref) => rows.map(r => ({ ...r, product: productId(r.product) ?? productId(oppOf.get(r[ref])?.product) ?? host ?? null })).filter(r => mine(r.product));
  return {
    oppOf, opps: own(opps, 'ref'), handoffs: own(handoffs, 'opportunity'), decisions: own(decisions, 'opportunity_ref'), topics: own(topics, 'opportunity_ref'),
    goals: goals.map(goalOf).map(g => ({ ...g, product: g.project || host || SHARED.id })).filter(g => mine(g.product)), workshop: events.length > 0,
  };
}

/** Nest's projects as the page passes them: ids as the data carries them, with the name a person gave. */
function named(list) {
  const out = new Map();
  for (const p of (Array.isArray(list) ? list : []).slice(0, 64)) { const id = productId(p?.id); if (id && !out.has(id)) out.set(id, typeof p.name === 'string' && p.name.trim() ? short(p.name, 60) : id); }
  return out;
}

async function sourceOf(store, env, product, host, board) {
  const { sources, bad } = scoreboardSources(env);
  const mapped = sources.some(s => s.product === product), legacy = sources.some(s => s.legacy) && (!host || host === product);
  // The single address keeps its own state row; a product that moved to its own address has a newer one.
  const states = [await getState(store, syncKey({ product })), product === host || legacy ? await getState(store, syncKey({ legacy: true })) : null].filter(Boolean);
  const last = states.sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
  const code = last?.ok === false ? last.code : !last && bad.includes(product) ? 'bad_url' : null;
  return { has_source: !!(mapped || legacy || last || board || bad.includes(product)), source_error: code === null ? null : SOURCE_ERRORS.includes(code) ? code : code === 'bad' ? 'bad_board' : 'failed' };
}

async function productView(id, name, d, { store, env, now, boards, host }) {
  const board = id === SHARED.id ? null : await boards(id);
  const goals = d.goals.filter(g => g.product === id && g.status === 'active');
  const direction = goals.find(g => g.level === 'direction');
  const teams = await Promise.all(goals.filter(g => g.level === 'team').map(async g => ({ parent: g.parent, id: g.id, title: g.title, team: g.team, state: (await goalNow(g, id, boards, now)).state, revision: g.revision })));
  const cycles = await Promise.all(goals.filter(g => g.level === 'cycle').map(async g => ({
    ...await goalNow(g, id, boards, now),
    guardrails: await Promise.all(g.guardrails.map(async r => {
      const n = await numberOf(r.ref, id, boards);
      return { label: n.label ?? humanLabel(n.key ?? r.ref), unit: r.unit || n.unit, good: r.good, limit: r.limit, value: n.value, breached: breaks(r, n.value) };
    })),
    teams: teams.filter(t => t.parent === g.id).map(({ parent: _, ...t }) => t),
  })));
  const shown = new Set(cycles.map(g => g.key));
  const north = northStarOf(env, id) ?? board?.north?.key;
  const numbers = (board?.tiles ?? []).filter(t => known(t.value) && !shown.has(t.key)).sort((a, b) => (b.key === north) - (a.key === north)).slice(0, MAX_NUMBERS)
    .map(t => ({ key: t.key, label: humanLabel(t.key, t.label), unit: t.unit, good: t.good, value: t.value, previous: t.previous, pct: t.pct }));
  return {
    id, name, period: board ? { from: board.from, to: board.to } : null, stale: !!board && isStale(board.to, now), ...await sourceOf(store, env, id, host, board),
    direction: direction ? { id: direction.id, title: direction.title, why: direction.why, revision: direction.revision } : null,
    goals: cycles.sort(byState), numbers,
  };
}

/** The metric of an opportunity or a decision in words: {label, unit}; a post measured by its own clicks has no board metric. */
async function metricOf(key, product, boards) {
  const tile = product ? tileOf(await boards(product), key) : null, label = tile?.label ?? labelOf(key);
  return { label: label && label !== key ? label : null, unit: tile?.unit ?? unitOf(key) };
}

async function waitingOf(d, { env, boards, now }) {
  const goalTitle = new Map(d.goals.map(g => [g.id, g.title])), out = [];
  for (const h of d.handoffs) {
    const left = untaken(h, d.workshop, now), kind = h.released_at ? null : left ? 'stuck' : KIND_OF(h), opp = d.oppOf.get(h.opportunity);
    if (!kind || !opp) continue;
    const item = { kind, id: h.opportunity, product: h.product, title: opp.title };
    if (kind === 'question') out.push({ ...item, text: ownerQuestion(h.detail), raw: h.detail ?? null, at: h.updated_at });
    else if (kind === 'release') out.push({ ...item, url: h.url ?? null, note: plainNote(h.detail), at: h.updated_at });
    else if (kind === 'stuck') out.push({ ...item, note: left ? UNTAKEN : plainNote(h.state === 'blocked' ? h.detail : h.note), at: h.updated_at });
    else out.push({ ...item, summary: opp.summary ?? null, at: h.updated_at });
  }
  for (const g of d.goals.filter(x => x.status === 'draft')) {
    const n = await numberOf(g.metric?.ref, g.product, boards);
    out.push({ kind: 'goal_draft', id: g.id, product: g.product, title: g.title, level: g.level, team: g.team || null, why: g.why || null, label: n.label, unit: g.metric?.unit || n.unit,
      baseline: g.metric?.baseline ?? null, target: g.metric?.target ?? null, start: g.start || null, end: g.end || null, revision: g.revision, at: g.created_at });
  }
  for (const o of d.opps.filter(x => x.state === 'proposed')) {
    out.push({ kind: 'opportunity', id: o.ref, product: o.product, title: o.title, summary: o.summary ?? null, pain: o.pain ?? null, effort: o.est_effort ?? null, ...await metricOf(o.target_outcome, o.product, boards),
      expected: o.expected_delta ?? null, check_after_days: o.check_after_days ?? null, goal_title: goalTitle.get(o.goal) ?? null, can_build: o.kind === 'product' && (buildsHere(env, o.product) || d.workshop), at: o.created_at });
  }
  return out.sort((a, b) => WAITING_ORDER.indexOf(a.kind) - WAITING_ORDER.indexOf(b.kind) || String(a.at ?? '').localeCompare(String(b.at ?? '')));
}

export async function overview_view(input, deps) {
  const { store, env, now, ctx } = deps;
  const host = await hostProduct(store, null), names = named(input.projects);
  // The page says which product it shows; a Soot of one product reads its own.
  const caller = callerOf(ctx), want = productId(input.project) ?? (ctx?.piece || ctx?.page ? null : productId(env.SOOT_PROJECT));
  const boards = boardCache(store, env, host);
  const d = await load(store, host, want);
  const handoffOf = new Map(d.handoffs.map(h => [h.opportunity, h]));
  const topicOf = new Map(d.topics.filter(t => t.kind === 'content').map(t => [t.opportunity_ref, t]));

  const waiting = await waitingOf(d, { env, boards, now });
  const running = d.handoffs.filter(h => !h.released_at && !untaken(h, d.workshop, now) && STAGE_OF[h.state] && d.oppOf.has(h.opportunity))
    .map(h => ({ id: h.opportunity, product: h.product, title: d.oppOf.get(h.opportunity).title, stage: STAGE_OF[h.state], since: h.created_at, check_at: null }));
  const measured = [], gone = d.decisions.filter(x => x.decision === 'go');
  const outcome = new Map(d.decisions.map(x => [x.id, x.decision === 'go' ? outcomeOf(x, d.oppOf.get(x.opportunity_ref), handoffOf.get(x.opportunity_ref), topicOf.get(x.opportunity_ref)) : null]));
  for (const x of gone) {
    const o = outcome.get(x.id), title = d.oppOf.get(x.opportunity_ref)?.title;
    if (!title) continue;
    if (o.verdict) measured.push({ x, title, verdict: o.verdict });
    else if (o.check_at && !running.some(r => r.id === x.opportunity_ref)) running.push({ id: x.opportunity_ref, product: x.product, title, stage: 'measuring', since: iso(Date.parse(o.from)), check_at: o.check_at });
  }
  running.sort((a, b) => RUNNING_ORDER.indexOf(a.stage) - RUNNING_ORDER.indexOf(b.stage) || String(a.check_at ?? a.since ?? '').localeCompare(String(b.check_at ?? b.since ?? '')));
  measured.sort((a, b) => String(b.x.reviewed_at ?? b.x.at).localeCompare(String(a.x.reviewed_at ?? a.x.at)));
  const rate = hitRate(gone);
  const results = {
    hits: rate.hits, measured: rate.measured, next_check_at: running.map(r => r.check_at).filter(x => x && Date.parse(x) > now).sort()[0] ?? null,
    items: await Promise.all(measured.slice(0, MAX_RESULTS).map(async ({ x, title, verdict }) => ({
      id: x.opportunity_ref, product: x.product, title, verdict, ...await metricOf(x.target_outcome, x.product, boards), expected: x.expected_delta ?? null, actual: x.actual_delta ?? null, at: x.reviewed_at ?? null }))),
  };

  // A product is on the page when it has a goal, numbers, an address or something to decide; an empty Nest project is not.
  const ids = new Set([...d.goals, ...waiting, ...running].map(x => x.product).filter(Boolean));
  for (const id of [...await dataProducts(store), ...scoreboardSources(env).sources.map(s => s.product), host]) if (id && (!want || id === want)) ids.add(id);
  for (const id of names.keys()) if (!ids.has(id) && !want && await getState(store, syncKey({ product: id }))) ids.add(id);
  if (want) ids.add(want);
  const order = [...names.keys()], rank = id => (order.indexOf(id) < 0 ? order.length : order.indexOf(id));
  const products = await Promise.all([...ids].sort((a, b) => rank(a) - rank(b) || (b === host) - (a === host) || a.localeCompare(b))
    .map(id => productView(id, names.get(id) ?? (id === SHARED.id ? SHARED.name : id), d, { store, env, now, boards, host })));

  return fitView({
    at: iso(now), can_act: caller.onPage, products, waiting, running,
    topics: { queued: d.topics.filter(t => t.state === 'queued').length, handed: d.topics.filter(t => HANDED.includes(t.state)).length },
    results, ...(input.history === true ? { history: historyOf(d, outcome) } : {}),
  });
}

/** The newest decisions, and every put-off or dropped opportunity however old, so it can be opened again. */
function historyOf(d, outcome) {
  const newest = new Set(), out = [];
  for (const [i, x] of d.decisions.entries()) {
    const opp = d.oppOf.get(x.opportunity_ref), first = !newest.has(x.opportunity_ref);
    newest.add(x.opportunity_ref);
    const reopen = first && !!opp && (opp.state === 'later' || opp.state === 'drop');
    if (!opp || (i >= MAX_HISTORY && !reopen)) continue;
    out.push({ at: x.at, id: x.opportunity_ref, product: x.product, title: opp.title, decision: x.decision, by: x.by === 'soot' ? 'soot' : 'person', note: x.note ? short(x.note, 160) : null, verdict: outcome.get(x.id)?.verdict ?? null, reopen });
  }
  return out;
}

/** Shorten the long texts, step by step, until the answer fits. */
function fitView(view) {
  for (const n of [600, 320, 180, 90]) {
    if (bytes(JSON.stringify(view)) <= MAX_BYTES) break;
    for (const w of view.waiting) for (const k of ['summary', 'pain', 'why', 'note', 'raw']) if (typeof w[k] === 'string') w[k] = short(w[k], n);
    for (const h of view.history ?? []) if (n <= 180) h.note = null;
  }
  return view;
}
