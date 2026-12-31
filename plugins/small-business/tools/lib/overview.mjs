// overview_view: the one page of the business (Kinh doanh) as one compact view model, for a person's page and for a Soot.
// Four answers: is the business on pace to its goals, what only the owner can answer, what is being done, what came of it.
// Codes and numbers only; the words are the page's. Everything is read from this plugin's tables, so opening the page calls
// no scoreboard and no model. A number that is not known is null, never a guess.
import { bytes, callerOf, getState, inList, iso, short } from './base.mjs';
import { boardOnce, humanLabel, isStale, labelOf, northStarOf, tileOf, unitOf } from './board.mjs';
import { SYNC } from './board-sync.mjs';
import { breaks, goalOf } from './rules.mjs';
import { byState, endedGoals, goalNow, numberOf } from './pace.mjs';
import { isTask } from './handoff.mjs';
import { HANDED } from './topics.mjs';
import { hitRate, isHit } from './review.mjs';
import { inNeeds, ownerQuestion, plainNote } from './cards.mjs';

const DAY = 86_400_000;
/** The whole answer stays under this many bytes: long texts are shortened, an item is never dropped silently. */
export const MAX_BYTES = 40_000;
const MAX_NUMBERS = 6, MAX_RESULTS = 5, MAX_HISTORY = 100;
export const WAITING_ORDER = ['question', 'release', 'goal_draft', 'opportunity', 'stuck', 'task'];
const RUNNING_ORDER = ['building', 'answered', 'queued', 'measuring'];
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

/** Everything the page needs from the tables. */
async function load(store) {
  const [opps, handoffs, decisions, topics, goals, events] = await Promise.all([
    store.query('opportunities', [], { order: 'updated_at', desc: true, limit: 500 }),
    store.query('handoffs', [], { order: 'updated_at', desc: true, limit: 200 }),
    store.query('decisions', [], { order: 'at', desc: true, limit: 500 }),
    store.query('topics', [], { order: 'updated_at', desc: true, limit: 500 }),
    store.query('goals', [inList('status', ['draft', 'active', 'done'])], { desc: true, limit: 500 }),
    store.query('handoff_events', [], { desc: true, limit: 1 }),
  ]);
  return { oppOf: new Map(opps.map(o => [o.ref, o])), opps, handoffs, decisions, topics, goals: goals.map(goalOf), workshop: events.length > 0 };
}

/** A goal's safety limits in words, with where each number is now. */
const railsOf = (g, readBoard) => Promise.all((g.guardrails ?? []).map(async r => {
  const n = await numberOf(r.ref, readBoard);
  return { label: n.label ?? r.label ?? humanLabel(n.key ?? r.ref), unit: r.unit || n.unit, good: r.good, limit: r.limit, value: n.value, breached: breaks(r, n.value) };
}));

/** Where the business stands: the numbers' period and source, the direction, the running goals, the ended ones, the other numbers. */
async function standing(d, { store, env, now }, readBoard) {
  const board = await readBoard(), sync = await getState(store, SYNC), code = sync?.ok === false ? sync.code : null;
  const active = d.goals.filter(g => g.status === 'active'), direction = active.find(g => g.level === 'direction');
  const goals = await Promise.all(active.filter(g => g.level === 'cycle').map(async g => ({
    ...await goalNow(g, readBoard, now),
    guardrails: await railsOf(g, readBoard),
  })));
  const shown = new Set(goals.map(g => g.key)), north = northStarOf(env) ?? board?.north?.key;
  const numbers = (board?.tiles ?? []).filter(t => known(t.value) && !shown.has(t.key)).sort((a, b) => (b.key === north) - (a.key === north)).slice(0, MAX_NUMBERS)
    .map(t => ({ key: t.key, label: humanLabel(t.key, t.label), unit: t.unit, good: t.good, value: t.value, previous: t.previous, pct: t.pct }));
  return {
    period: board ? { from: board.from, to: board.to } : null, stale: !!board && isStale(board.to, now),
    has_source: !!(sync || board), source_error: code === null ? null : SOURCE_ERRORS.includes(code) ? code : 'failed',
    direction: direction ? { id: direction.id, title: direction.title, why: direction.why, revision: direction.revision } : null,
    goals: goals.sort(byState), ended: await endedGoals(d.goals, readBoard, now), numbers,
  };
}

/** The metric of an opportunity or a decision in words: {label, unit}; a post measured by its own clicks has no board metric. */
async function metricOf(key, readBoard) {
  const tile = tileOf(await readBoard(), key), label = tile?.label ?? labelOf(key);
  return { label: label && label !== key ? label : null, unit: tile?.unit ?? unitOf(key) };
}

async function waitingOf(d, readBoard, now) {
  const goalTitle = new Map(d.goals.map(g => [g.id, g.title])), out = [];
  for (const h of d.handoffs) {
    const left = untaken(h, d.workshop, now), kind = h.released_at ? null : left ? 'stuck' : KIND_OF(h), opp = d.oppOf.get(h.opportunity);
    if (!kind || !opp) continue;
    const item = { kind, id: h.opportunity, title: opp.title };
    if (kind === 'question') out.push({ ...item, text: ownerQuestion(h.detail), raw: h.detail ?? null, ...(inNeeds(h) ? { in_needs: true } : {}), at: h.updated_at });
    else if (kind === 'release') out.push({ ...item, url: h.url ?? null, note: plainNote(h.detail), at: h.updated_at });
    else if (kind === 'stuck') out.push({ ...item, note: left ? UNTAKEN : plainNote(h.state === 'blocked' ? h.detail : h.note), at: h.updated_at });
    else out.push({ ...item, summary: opp.summary ?? null, at: h.updated_at });
  }
  for (const g of d.goals.filter(x => x.status === 'draft')) {
    const n = await numberOf(g.metric?.ref, readBoard);
    out.push({ kind: 'goal_draft', id: g.id, title: g.title, level: g.level, why: g.why || null, label: n.label, unit: g.metric?.unit || n.unit,
      baseline: g.metric?.baseline ?? null, target: g.metric?.target ?? null, start: g.start || null, end: g.end || null, guardrails: await railsOf(g, readBoard), revision: g.revision, at: g.created_at });
  }
  for (const o of d.opps.filter(x => x.state === 'proposed')) {
    out.push({ kind: 'opportunity', id: o.ref, title: o.title, summary: o.summary ?? null, pain: o.pain ?? null, effort: o.est_effort ?? null, ...await metricOf(o.target_outcome, readBoard),
      expected: o.expected_delta ?? null, check_after_days: o.check_after_days ?? null, goal_title: goalTitle.get(o.goal) ?? null, can_build: o.kind === 'product' && d.workshop, at: o.created_at });
  }
  return out.sort((a, b) => WAITING_ORDER.indexOf(a.kind) - WAITING_ORDER.indexOf(b.kind) || String(a.at ?? '').localeCompare(String(b.at ?? '')));
}

export async function overview_view(input, deps) {
  const { store, env, now, ctx } = deps;
  const readBoard = boardOnce(store, env), d = await load(store);
  const handoffOf = new Map(d.handoffs.map(h => [h.opportunity, h]));
  const topicOf = new Map(d.topics.filter(t => t.kind === 'content').map(t => [t.opportunity_ref, t]));

  const waiting = await waitingOf(d, readBoard, now);
  const running = d.handoffs.filter(h => !h.released_at && !untaken(h, d.workshop, now) && STAGE_OF[h.state] && d.oppOf.has(h.opportunity))
    .map(h => ({ id: h.opportunity, title: d.oppOf.get(h.opportunity).title, stage: STAGE_OF[h.state], since: h.created_at, check_at: null }));
  const measured = [], gone = d.decisions.filter(x => x.decision === 'go');
  const undone = givenUp(d.decisions);
  const outcome = new Map(d.decisions.map(x => [x.id, x.decision === 'go' && !undone.has(x.id) ? outcomeOf(x, d.oppOf.get(x.opportunity_ref), handoffOf.get(x.opportunity_ref), topicOf.get(x.opportunity_ref)) : null]));
  for (const x of gone) {
    const o = outcome.get(x.id), title = d.oppOf.get(x.opportunity_ref)?.title;
    if (!title || !o) continue;
    if (o.verdict) measured.push({ x, title, verdict: o.verdict });
    else if (o.check_at && !running.some(r => r.id === x.opportunity_ref)) running.push({ id: x.opportunity_ref, title, stage: 'measuring', since: iso(Date.parse(o.from)), check_at: o.check_at });
  }
  running.sort((a, b) => RUNNING_ORDER.indexOf(a.stage) - RUNNING_ORDER.indexOf(b.stage) || String(a.check_at ?? a.since ?? '').localeCompare(String(b.check_at ?? b.since ?? '')));
  measured.sort((a, b) => String(b.x.reviewed_at ?? b.x.at).localeCompare(String(a.x.reviewed_at ?? a.x.at)));
  const rate = hitRate(gone);
  const results = {
    hits: rate.hits, measured: rate.measured, next_check_at: running.map(r => r.check_at).filter(x => x && Date.parse(x) > now).sort()[0] ?? null,
    items: await Promise.all(measured.slice(0, MAX_RESULTS).map(async ({ x, title, verdict }) => ({
      id: x.opportunity_ref, title, verdict, ...await metricOf(x.target_outcome, readBoard), expected: x.expected_delta ?? null, actual: x.actual_delta ?? null, at: x.reviewed_at ?? null }))),
  };

  return fitView({
    at: iso(now), can_act: callerOf(ctx).onPage, ...await standing(d, deps, readBoard), waiting, running,
    topics: { queued: d.topics.filter(t => t.state === 'queued').length, handed: d.topics.filter(t => HANDED.includes(t.state)).length },
    results, decided: d.decisions.length > 0, ...(input.history === true ? { history: historyOf(d, outcome) } : {}),
  });
}

/** The Go decisions the owner took back later: a newer decision of the same opportunity says drop. They have no outcome. */
function givenUp(newestFirst) {
  const dropped = new Set(), out = new Set();
  for (const x of newestFirst) {
    if (x.decision === 'drop') dropped.add(x.opportunity_ref);
    else if (x.decision === 'go' && dropped.has(x.opportunity_ref)) out.add(x.id);
  }
  return out;
}

/** The newest decisions, and every put-off or dropped opportunity however old, so it can be opened again. */
function historyOf(d, outcome) {
  const newest = new Set(), out = [];
  for (const [i, x] of d.decisions.entries()) {
    const opp = d.oppOf.get(x.opportunity_ref), first = !newest.has(x.opportunity_ref);
    newest.add(x.opportunity_ref);
    const reopen = first && !!opp && (opp.state === 'later' || opp.state === 'drop');
    if (!opp || (i >= MAX_HISTORY && !reopen)) continue;
    out.push({ at: x.at, id: x.opportunity_ref, title: opp.title, decision: x.decision, by: x.by === 'soot' ? 'soot' : 'person', note: x.note ? short(x.note, 160) : null, verdict: outcome.get(x.id)?.verdict ?? null, reopen });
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
