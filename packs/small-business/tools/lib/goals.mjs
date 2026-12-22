// The goal tools. Who may do what follows the workspace goal layer this plugin replaces:
// - a person (an approved call, or the page with an operator viewer) may do everything;
// - a workspace-level caller (a run with no team: the Lead) may list, get, propose any level as a draft,
//   update any goal except activating it, and check in on any active goal; it approves a team goal only
//   when APPROVE_TEAM_GOALS is lead and the person let it run goal_approve without asking;
// - a team's caller (a run of team T) proposes team goals for T only, updates T's drafts (keeping them a
//   draft or dropping them, never moving them to another team or project) and checks in on T's goals.
// Which Soot of a team may call the write tools is the plugin role the person selects (coordinator).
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
  cycle_weeks: settings.cycle_weeks, max_per_project: settings.max_per_project, max_per_team: settings.max_per_team,
  ops_warn_ratio: settings.ops_warn_ratio, approve_team_goals: settings.approve_team_goals, loop_team: settings.loop_team,
});

export async function goal_list(input, deps) {
  const where = [];
  const project = input.project ?? deps.project ?? null;
  if (project !== null && project !== undefined && input.all_projects !== true) where.push(eq('project', project));
  if (input.level) where.push(eq('level', input.level));
  if (input.team) where.push(eq('team', input.team));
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
  const children = (await deps.store.query('goals', [eq('parent', goal.id)], { limit: 100 })).map(r => ({ id: r.id, level: r.level, team: r.team ?? '', title: r.title, status: r.status }));
  return { goal, checkins, children, rules: rulesView(deps.settings) };
}

/** The end of a cycle that starts on `start`: cycle_weeks weeks, last day included. */
export const cycleEnd = (start, weeks) => addDays(start, weeks * 7 - 1);

export async function goal_propose(input, deps) {
  const who = callerOf(deps.ctx);
  const level = input.level ?? (who.team && !who.person ? 'team' : undefined);
  if (!LEVELS.includes(level)) fail('goal_level', 'level is direction, cycle or team.');
  let team = input.team ?? '';
  if (who.team && !who.person) {
    if (level !== 'team') fail('forbidden', `A team proposes goals for itself only: level team, team ${who.team}. A direction or cycle goal is the person's or the Lead's.`);
    if (team && team !== who.team) fail('forbidden', `A team proposes goals for itself only (team ${who.team}).`);
    team = who.team;
  }
  const project = input.project ?? deps.project ?? '';
  const draft = merge({ title: '', why: '', area: '', project, parent: '', team, level, status: 'draft', metric: null, guardrails: [], start: '', end: '' }, { ...input, level, team, project, status: 'draft' });
  if (draft.start && !draft.end && level !== 'direction') draft.end = cycleEnd(draft.start, deps.settings.cycle_weeks);
  checkShape(draft);
  await checkRules(deps.store, draft, null, deps.settings);
  const id = await deps.store.insert('goals', { ...rowOf(draft), proposed_by: who.by, approved_by: null, revision: 1, last_checkin: null });
  return { goal: await loadGoal(deps.store, id), note: 'A draft: it becomes active only when it is approved (goal_approve).' };
}

const EDITABLE = ['title', 'why', 'area', 'project', 'parent', 'team', 'start', 'end', 'status', 'score', 'metric', 'guardrails'];

export async function goal_update(input, deps) {
  const who = callerOf(deps.ctx);
  const before = await loadGoal(deps.store, input.id);
  if (input.expect_revision !== undefined && Number(input.expect_revision) !== before.revision) fail('stale', `The goal changed since you read it (revision ${before.revision}): read it again.`);
  if (input.level !== undefined && input.level !== before.level) fail('goal_level_fixed', 'A goal keeps its level: drop it and propose a new one.');
  if (input.status === 'active' && before.status !== 'active') fail('goal_needs_approval', 'Only goal_approve makes a draft active.');
  if (input.status !== undefined && !STATUSES.includes(input.status)) fail('goal_status', 'status is draft, active, done or dropped.');
  if (who.team && !who.person) {
    if (before.level !== 'team' || before.team !== who.team) fail('forbidden', `A team changes only its own team goals (team ${who.team}); this one is ${before.level === 'team' ? `team ${before.team}'s` : `a ${before.level} goal`}. Ask the Lead.`);
    if (before.status !== 'draft') fail('forbidden', 'A team changes only its own drafts; an active goal is changed by the person or the Lead.');
    if (input.status !== undefined && !['draft', 'dropped'].includes(input.status)) fail('forbidden', 'A team keeps its draft a draft or drops it.');
    if ((input.team !== undefined && input.team !== before.team) || (input.project !== undefined && input.project !== before.project)) fail('forbidden', 'A team draft stays with its team and project.');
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
    if (e.code === 'conflict') fail('goal_direction_exists', 'This project already has an active direction.');
    throw e;
  }
  if (n === 0) fail('stale', 'The goal changed while you wrote: read it again.');
  const changes = before.status === 'active' ? materialChanges(before, after) : [];
  if (changes.length) await recordChange(deps, before, after, revision, changes, who);
  return { goal: await loadGoal(deps.store, before.id), changed: changes };
}

/** A material change, for goals_watch: it raises a card and wakes the loop team. A person's own change raises none. */
async function recordChange(deps, before, after, revision, changes, who) {
  await deps.store.insert('changes', { goal: before.id, revision, project: before.project, team: before.team || null, title: after.title, fields: changes, author: who.by, person: who.person, at: iso(deps.now) });
}

export async function goal_checkin(input, deps) {
  const who = callerOf(deps.ctx);
  const goal = await loadGoal(deps.store, input.id);
  if (goal.status !== 'active') fail('goal_not_active', 'A check-in goes on an active goal.');
  if (who.team && !who.person && !(goal.level === 'team' && goal.team === who.team)) fail('forbidden', `A team checks in on its own team goals only (team ${who.team}).`);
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
 * `approval` set. Without one (the person set the tool to run unasked, or a standing rule matched) it approves
 * only a team goal, only for a workspace-level caller, and only when APPROVE_TEAM_GOALS is lead.
 */
export async function goal_approve(input, deps) {
  const who = callerOf(deps.ctx);
  const goal = await loadGoal(deps.store, input.id);
  // `level` lets a standing rule (`when {level: team}`) see the level; it must be the goal's own.
  if (input.level !== undefined && input.level !== goal.level) fail('goal_level_mismatch', `Goal ${goal.id} is a ${goal.level} goal, not ${input.level}.`);
  if (goal.status !== 'draft') fail('goal_not_draft', `Only a draft is approved; this goal is ${goal.status}.`);
  if (!who.person) {
    const leadMay = goal.level === 'team' && deps.settings.approve_team_goals === 'lead' && !who.team;
    if (!leadMay) fail('approval_required', goal.level === 'team'
      ? 'A person approves this team goal in Cần bạn (APPROVE_TEAM_GOALS is person, or the caller is a team).'
      : `A person approves a ${goal.level} goal in Cần bạn.`);
  }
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
    if (e instanceof SbError && e.code === 'conflict') fail('goal_direction_exists', 'This project already has an active direction: finish or drop it first.');
    throw e;
  }
  if (n === 0) fail('stale', 'The goal changed while it was approved: read it again.');
  return { goal: await loadGoal(deps.store, goal.id) };
}
