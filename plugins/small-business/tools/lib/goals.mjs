// The goal tools. The goals are the calling team's own. Who may do what:
// - a person (an approved call, or the page with an operator viewer) may do everything;
// - the Lead (a run with no team) may list, get, propose a draft, update any goal except activating it, and check in;
// - the team's own run proposes drafts, updates them (keeping a draft a draft or dropping it) and checks in on active goals.
// Which Soot of the team may call the write tools is the plugin role the person selects (coordinator).
import { SbError, eq, fail, inList, iso, addDays, bytes, callerOf } from './base.mjs';
import { LEVELS, OPEN, STATUSES, checkRules, checkShape, goalOf, materialChanges, merge, openRails, rowOf } from './rules.mjs';

const ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/;
const MAX_NOTE = 1024;

export async function loadGoal(store, id) {
  if (typeof id !== 'string' || !ID.test(id)) fail('invalid_request', 'id names a goal.');
  const row = await store.get('goals', id);
  if (!row) fail('goal_not_found', `No goal ${id}.`);
  return goalOf(row);
}

export const rulesView = settings => ({
  cycle_weeks: settings.cycle_weeks, max_active_goals: settings.max_active_goals, ops_warn_ratio: settings.ops_warn_ratio,
});

export async function goal_list(input, deps) {
  const where = [];
  if (input.level) where.push(eq('level', input.level));
  if (input.status) where.push(eq('status', input.status));
  else if (!input.include_closed) where.push(inList('status', OPEN));
  const limit = Math.min(Math.max(Number(input.limit) || 200, 1), 500);
  const goals = (await deps.store.query('goals', where, { limit })).map(goalOf);
  const order = g => LEVELS.indexOf(g.level);
  goals.sort((a, b) => order(a) - order(b) || String(a.start).localeCompare(String(b.start)) || String(a.created_at).localeCompare(String(b.created_at)));
  return { goals, total: goals.length, rules: rulesView(deps.settings) };
}

export async function goal_get(input, deps) {
  const goal = await loadGoal(deps.store, input.id);
  const checkins = (await deps.store.query('checkins', [eq('goal', goal.id)], { order: 'at', desc: true, limit: Math.min(Number(input.checkins) || 10, 100) }))
    .map(c => ({ at: c.at, value: c.value, confidence: c.confidence, note: c.note ?? '', by: c.author ?? '' }));
  const children = (await deps.store.query('goals', [eq('parent', goal.id)], { limit: 100 })).map(r => ({ id: r.id, level: r.level, title: r.title, status: r.status }));
  return { goal, checkins, children, rules: rulesView(deps.settings) };
}

/** The end of a cycle that starts on `start`: cycle_weeks weeks, last day included. */
export const cycleEnd = (start, weeks) => addDays(start, weeks * 7 - 1);

export async function goal_propose(input, deps) {
  const who = callerOf(deps.ctx);
  const draft = merge({ title: '', why: '', area: '', parent: '', level: 'cycle', metric: null, guardrails: [], start: '', end: '' }, { ...input, status: 'draft' });
  if (draft.start && !draft.end && draft.level !== 'direction') draft.end = cycleEnd(draft.start, deps.settings.cycle_weeks);
  checkShape(draft);
  await checkRules(deps.store, draft, null, deps.settings);
  const id = await deps.store.insert('goals', { ...rowOf(draft), proposed_by: who.by, approved_by: null, revision: 1, last_checkin: null });
  return { goal: await loadGoal(deps.store, id), note: 'A draft: it becomes active only when it is approved (goal_approve).' };
}

const EDITABLE = ['title', 'why', 'area', 'parent', 'start', 'end', 'status', 'score', 'metric', 'guardrails'];

export async function goal_update(input, deps) {
  const who = callerOf(deps.ctx);
  const before = await loadGoal(deps.store, input.id);
  if (input.expect_revision !== undefined && Number(input.expect_revision) !== before.revision) fail('stale', `The goal changed since you read it (revision ${before.revision}): read it again.`);
  if (input.level !== undefined && input.level !== before.level) fail('goal_level_fixed', 'A goal keeps its level: drop it and propose a new one.');
  if (input.status === 'active' && before.status !== 'active') fail('goal_needs_approval', 'Only goal_approve makes a draft active.');
  if (input.status !== undefined && !STATUSES.includes(input.status)) fail('goal_status', 'status is draft, active, done or dropped.');
  if (who.team && !who.person) {
    if (before.status !== 'draft') fail('forbidden', 'A team changes only drafts; an active goal is changed by the person or the Lead.');
    if (input.status !== undefined && !['draft', 'dropped'].includes(input.status)) fail('forbidden', 'A team keeps its draft a draft or drops it.');
  }
  const set = Object.fromEntries(EDITABLE.filter(k => input[k] !== undefined).map(k => [k, input[k]]));
  if (!Object.keys(set).length) fail('invalid_request', 'Nothing to change.');
  const after = merge(before, set);
  if (after.score !== undefined && after.score !== null && !(after.score >= 0 && after.score <= 1)) fail('goal_score', 'score is 0 to 1.');
  checkShape(after, openRails(before.guardrails));
  await checkRules(deps.store, after, before.id, deps.settings);
  const revision = before.revision + 1;
  let n;
  try {
    n = await deps.store.update('goals', [eq('id', before.id), eq('revision', before.revision)], { ...rowOf(after), revision });
  } catch (e) {
    if (e.code === 'conflict') fail('goal_direction_exists', 'There is already an active direction.');
    throw e;
  }
  if (n === 0) fail('stale', 'The goal changed while you wrote: read it again.');
  const changes = before.status === 'active' ? materialChanges(before, after) : [];
  if (changes.length) await recordChange(deps, before, after, revision, changes, who);
  return { goal: await loadGoal(deps.store, before.id), changed: changes };
}

/** A material change, for goals_watch: it raises a card and wakes the team. A person's own change raises none. */
async function recordChange(deps, before, after, revision, changes, who) {
  await deps.store.insert('changes', { goal: before.id, revision, title: after.title, fields: changes, author: who.by, person: who.person, at: iso(deps.now) });
}

export async function goal_checkin(input, deps) {
  const who = callerOf(deps.ctx);
  const goal = await loadGoal(deps.store, input.id);
  if (goal.status !== 'active') fail('goal_not_active', 'A check-in goes on an active goal.');
  const confidence = Number(input.confidence);
  if (!Number.isInteger(confidence) || confidence < 0 || confidence > 10) fail('goal_confidence', 'confidence is a whole number 0 to 10: how sure the target is met by the end date.');
  if (input.value !== undefined && input.value !== null && !Number.isFinite(Number(input.value))) fail('goal_value', 'value is the number read for the metric.');
  if (bytes(input.note) > MAX_NOTE) fail('goal_note', `The note is at most ${MAX_NOTE} bytes.`);
  const at = iso(deps.now);
  const value = input.value === undefined || input.value === null ? null : Number(input.value);
  const last = { at, ...(value === null ? {} : { value }), confidence, note: String(input.note ?? ''), by: who.by };
  await deps.store.insert('checkins', { goal: goal.id, value, confidence, note: last.note || null, author: who.by, at });
  await deps.store.update('goals', goal.id, { last_checkin: last });
  return { goal: await loadGoal(deps.store, goal.id) };
}

/**
 * goal_approve: draft → active. Its level is `ask`, so every call waits for a person in Cần bạn and runs with
 * `approval` set. Without one (the person set the tool to run unasked, or a standing rule matched) it is refused.
 */
export async function goal_approve(input, deps) {
  const who = callerOf(deps.ctx);
  const goal = await loadGoal(deps.store, input.id);
  if (goal.status !== 'draft') fail('goal_not_draft', `Only a draft is approved; this goal is ${goal.status}.`);
  if (!who.person) fail('approval_required', `A person approves a ${goal.level} goal in Cần bạn.`);
  return activate(deps, goal, who.by);
}

export async function activate(deps, goal, by) {
  const after = { ...goal, status: 'active' };
  checkShape(after);
  await checkRules(deps.store, after, goal.id, deps.settings);
  let n;
  try {
    n = await deps.store.update('goals', [eq('id', goal.id), eq('revision', goal.revision)], { ...rowOf(after), approved_by: by, revision: goal.revision + 1 });
  } catch (e) {
    if (e instanceof SbError && e.code === 'conflict') fail('goal_direction_exists', 'There is already an active direction: finish or drop it first.');
    throw e;
  }
  if (n === 0) fail('stale', 'The goal changed while it was approved: read it again.');
  return { goal: await loadGoal(deps.store, goal.id) };
}
