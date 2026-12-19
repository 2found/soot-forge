// The "Mục tiêu" team tab. goal_page_view reads the goals of the project Nest has chosen (or every project) as
// one compact view model: codes and numbers, the words are the page's. goal_page_action is the person acting
// on the page: the host sets `piece` and an operator `viewer`, so the person approves, finishes or drops a goal
// here directly (the same rules as goal_approve and goal_update). A member viewer, or any call without a page,
// is refused.
import { eq, fail, inList, callerOf } from './base.mjs';
import { LEVELS, goalOf } from './rules.mjs';
import { activate, goal_update, loadGoal, rulesView } from './goals.mjs';

const PROJECT = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const row = g => ({
  id: g.id, level: g.level, status: g.status, project: g.project, team: g.team, parent: g.parent, title: g.title, why: g.why,
  metric: g.metric, guardrails: g.guardrails, start: g.start, end: g.end, revision: g.revision,
  ...(g.last_checkin ? { last: { at: g.last_checkin.at, value: g.last_checkin.value ?? null, confidence: g.last_checkin.confidence, note: g.last_checkin.note ?? '' } } : {}),
  ...(g.score !== undefined ? { score: g.score } : {}),
});

export async function goal_page_view(input, deps) {
  const where = [];
  const project = typeof input.project === 'string' && PROJECT.test(input.project) ? input.project : null;
  if (project) where.push(eq('project', project));
  where.push(inList('status', input.closed ? ['done', 'dropped'] : ['draft', 'active']));
  const goals = (await deps.store.query('goals', where, { limit: 500 })).map(goalOf);
  goals.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || String(a.team).localeCompare(String(b.team)) || String(a.created_at).localeCompare(String(b.created_at)));
  const who = callerOf(deps.ctx);
  const teams = Array.isArray(deps.ctx?.piece?.teams) ? deps.ctx.piece.teams.filter(t => typeof t === 'string') : [];
  return {
    project, can_act: who.onPage, teams, rules: rulesView(deps.settings),
    drafts: goals.filter(g => g.status === 'draft').length,
    goals: goals.map(row),
  };
}

export async function goal_page_action(input, deps) {
  const who = callerOf(deps.ctx);
  if (!who.onPage) fail('forbidden', 'Only the person, on the Mục tiêu page, acts here.');
  const goal = await loadGoal(deps.store, input.id);
  if (input.revision !== undefined && Number(input.revision) !== goal.revision) fail('stale', 'The goal changed since the page read it.');
  switch (input.op) {
    case 'approve':
      if (goal.status !== 'draft') fail('goal_not_draft', `Only a draft is approved; this goal is ${goal.status}.`);
      return activate(deps, goal, 'person');
    case 'done':
    case 'dropped':
      return goal_update({ id: goal.id, status: input.op, ...(input.op === 'done' && input.score !== undefined ? { score: input.score } : {}) }, deps);
    default:
      return fail('invalid_request', 'op is approve, done or dropped.');
  }
}
