// The goal model and its rules, the same ones the workspace goal layer enforced in Soot core before the
// small-business plugin took them over: three levels (direction, cycle, team), four statuses, parent links,
// a metric and guardrails, a cap of active goals per project and per team in overlapping dates, and one
// active direction per project. Only this plugin's tools write its tables, so these checks are the only gate.
import { SbError, bytes, eq, runes, validDate } from './base.mjs';

export const LEVELS = ['direction', 'cycle', 'team'];
export const STATUSES = ['draft', 'active', 'done', 'dropped'];
export const OPEN = ['draft', 'active'];
const ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const MAX_TITLE = 120, MAX_WHY = 1024, MAX_AREA = 64, MAX_REF = 128, MAX_UNIT = 32, MAX_GUARDRAILS = 8;

const goalErr = (code, message) => new SbError(code, message);
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const numOrNull = v => (v === null || v === undefined || v === '' ? null : Number(v));

/** A storage row as the goal object the tools answer with (the shape `soot goals list --json` printed). */
export function goalOf(row) {
  if (!row) return null;
  const metric = row.metric_ref ? { ref: row.metric_ref, good: row.good ?? 'up', ...(isNum(row.baseline) ? { baseline: row.baseline } : {}), ...(isNum(row.target) ? { target: row.target } : {}), ...(row.unit ? { unit: row.unit } : {}) } : null;
  return {
    id: row.id, project: row.project ?? '', level: row.level, parent: row.parent ?? '', team: row.team ?? '', area: row.area ?? '',
    title: row.title, why: row.why ?? '', metric, guardrails: Array.isArray(row.guardrails) ? row.guardrails : [],
    start: row.starts ?? '', end: row.ends ?? '', status: row.status, ...(isNum(row.score) ? { score: row.score } : {}),
    proposed_by: row.proposed_by ?? '', approved_by: row.approved_by ?? '', revision: row.revision ?? 1,
    ...(row.last_checkin ? { last_checkin: row.last_checkin } : {}), ...(row.old_id ? { imported_from: row.old_id } : {}),
    created_at: row.created_at, updated_at: row.updated_at,
  };
}

/** The storage columns of a goal object (no id, no timestamps). */
export function rowOf(g) {
  return {
    level: g.level, status: g.status, project: g.project ?? '', team: g.level === 'team' ? (g.team || null) : null, parent: g.parent || null,
    area: g.area || null, title: g.title, why: g.why || null,
    metric_ref: g.metric?.ref ?? null, good: g.metric ? (g.metric.good ?? 'up') : null,
    baseline: isNum(g.metric?.baseline) ? g.metric.baseline : null, target: isNum(g.metric?.target) ? g.metric.target : null, unit: g.metric?.unit || null,
    guardrails: g.guardrails ?? [], starts: g.start || null, ends: g.end || null, score: isNum(g.score) ? g.score : null,
    // One active direction per project, held by the table itself: a unique column set only while it is active.
    active_direction: g.level === 'direction' && g.status === 'active' ? `dir:${g.project ?? ''}` : null,
  };
}

/** The editable fields of an input, merged over a goal. Unknown keys are ignored; the schema refuses them first. */
export function merge(base, input) {
  const g = structuredClone(base);
  for (const k of ['title', 'why', 'area', 'project', 'parent', 'team', 'start', 'end', 'status', 'level']) {
    if (input[k] !== undefined) g[k] = input[k] === null ? '' : String(input[k]);
  }
  if (input.score !== undefined) g.score = input.score === null ? undefined : Number(input.score);
  if (input.metric !== undefined) g.metric = input.metric === null ? null : normalizeMetric(input.metric);
  if (input.guardrails !== undefined) g.guardrails = (input.guardrails ?? []).map(normalizeGuardrail);
  if (g.level !== 'team') g.team = '';
  return g;
}

function normalizeMetric(m) {
  if (!m || typeof m !== 'object') return m;
  return { ref: String(m.ref ?? '').trim(), good: m.good ?? 'up', baseline: numOrNull(m.baseline), target: numOrNull(m.target), unit: m.unit ? String(m.unit) : '' };
}
function normalizeGuardrail(r) {
  if (!r || typeof r !== 'object') return r;
  return { ref: String(r.ref ?? '').trim(), good: r.good ?? 'up', limit: numOrNull(r.limit), ...(r.unit ? { unit: String(r.unit) } : {}) };
}

/** The shape of one goal, before any rule that needs the other goals. Throws SbError with core's codes. */
/** Refs of the guardrails that have no number yet. Goals from before this plugin may hold one; a new guardrail may not. */
export const openRails = rails => (rails ?? []).filter(r => r?.limit === null || r?.limit === undefined).map(r => r?.ref);
/** A guardrail past its limit. No number on either side is never a breach. */
export const breaks = (r, value) => isNum(r.limit) && isNum(value) && (r.good === 'down' ? value > r.limit : value < r.limit);

/** `open` names the guardrails allowed to stay without a limit (openRails of the goal as it was). */
export function checkShape(g, open = []) {
  const title = String(g.title ?? '').trim();
  if (!title || runes(title) > MAX_TITLE) throw goalErr('goal_title', `A goal needs a title of at most ${MAX_TITLE} characters.`);
  if (bytes(g.why) > MAX_WHY) throw goalErr('goal_why', `The reason (why) is at most ${MAX_WHY} bytes.`);
  if (!LEVELS.includes(g.level)) throw goalErr('goal_level', 'level is direction, cycle or team.');
  if (!STATUSES.includes(g.status)) throw goalErr('goal_status', 'status is draft, active, done or dropped.');
  if (g.project && !ID.test(g.project)) throw goalErr('goal_project_unknown', `project ${g.project} is not a project id.`);
  if (runes(g.area) > MAX_AREA) throw goalErr('goal_area', `area is at most ${MAX_AREA} characters.`);
  if ((g.start && !validDate(g.start)) || (g.end && !validDate(g.end)) || (g.start && g.end && g.end < g.start)) throw goalErr('goal_dates', 'start and end are dates YYYY-MM-DD, and end is not before start.');
  if (g.metric) {
    const m = g.metric;
    if (!m.ref || bytes(m.ref) > MAX_REF || !['up', 'down'].includes(m.good) || [m.baseline, m.target].some(v => v !== null && v !== undefined && !isNum(v)) || runes(m.unit) > MAX_UNIT)
      throw goalErr('goal_metric', `A metric needs a ref (at most ${MAX_REF} bytes), good up or down, numbers for baseline and target and a unit of at most ${MAX_UNIT} characters.`);
  }
  const rails = g.guardrails ?? [];
  if (!Array.isArray(rails) || rails.length > MAX_GUARDRAILS) throw goalErr('goal_guardrail', `A goal has at most ${MAX_GUARDRAILS} guardrails.`);
  for (const r of rails) {
    if (!r || !r.ref || bytes(r.ref) > MAX_REF || !['up', 'down'].includes(r.good) || !(isNum(r.limit) || open.includes(r.ref)) || runes(r.unit) > MAX_UNIT)
      throw goalErr('goal_guardrail', 'A guardrail needs a ref, good up or down and a number limit.');
  }
  const closed = g.status === 'done' || g.status === 'dropped';
  if (g.level === 'cycle' && !rails.length && !closed) throw goalErr('goal_guardrail_required', 'A cycle goal needs at least one guardrail: what must not get worse while the goal is pushed.');
  if (g.level === 'team') {
    if (!g.team) throw goalErr('goal_team_required', 'A team goal names its team.');
    if (!ID.test(g.team)) throw goalErr('goal_team_unknown', `team ${g.team} is not a team id.`);
    if (!g.parent) throw goalErr('goal_parent_required', 'A team goal hangs under a cycle goal (parent).');
  }
  if (g.level === 'direction' && g.parent) throw goalErr('goal_parent', 'A direction has no parent.');
}

/** An empty date is open-ended on that side. */
export const overlaps = (a, b) => (!a.end || !b.start || a.end >= b.start) && (!b.end || !a.start || b.end >= a.start);

/** The goals of one project, as goal objects. */
export async function projectGoals(store, project) {
  return (await store.query('goals', [eq('project', project ?? '')], { limit: 500 })).map(goalOf);
}

/**
 * The rules that need the other goals: the parent link, and for an active goal the one-direction rule and the
 * caps. `g` is the goal as it would be stored; `self` its id (null for a new one). Closed goals skip them.
 */
export async function checkRules(store, g, self, settings) {
  if (g.status === 'done' || g.status === 'dropped') return;
  const others = (await projectGoals(store, g.project)).filter(o => o.id !== self);
  if (g.parent) {
    const parent = (await store.get('goals', g.parent).catch(() => null));
    const p = parent ? goalOf(parent) : null;
    if (g.level === 'team' && (!p || p.level !== 'cycle' || !OPEN.includes(p.status) || p.project !== g.project))
      throw goalErr('goal_parent', 'A team goal hangs under an active or draft cycle goal of the same project.');
    if (g.level === 'cycle' && (!p || p.level !== 'direction' || p.project !== g.project))
      throw goalErr('goal_parent', 'A cycle goal hangs under a direction of the same project, or under nothing.');
  }
  if (g.status !== 'active') return;
  if (g.level === 'direction' && others.some(o => o.level === 'direction' && o.status === 'active'))
    throw goalErr('goal_direction_exists', 'This project already has an active direction: finish or drop it first.');
  if (g.level === 'cycle') {
    const n = others.filter(o => o.level === 'cycle' && o.status === 'active' && overlaps(o, g)).length;
    if (n >= settings.max_per_project) throw goalErr('goal_cap_project', `This project already has ${n} active cycle goals in these dates (the limit is ${settings.max_per_project}).`);
  }
  if (g.level === 'team') {
    const n = others.filter(o => o.level === 'team' && o.status === 'active' && o.team === g.team && overlaps(o, g)).length;
    if (n >= settings.max_per_team) throw goalErr('goal_cap_team', `Team ${g.team} already has ${n} active goals for this project in these dates (the limit is ${settings.max_per_team}).`);
  }
}

/** What a change did to a goal that matters to the teams working on it: status, end date, metric target. */
export function materialChanges(a, b) {
  const out = [];
  if (a.status !== b.status) out.push({ field: 'status', from: a.status, to: b.status });
  if ((a.end || '') !== (b.end || '')) out.push({ field: 'end', from: a.end || '', to: b.end || '' });
  const ta = a.metric?.target ?? null, tb = b.metric?.target ?? null;
  if (ta !== tb) out.push({ field: 'target', from: ta, to: tb });
  // Approval (draft → active) is the goal starting, not a change to the work.
  if (a.status === 'draft' && b.status === 'active') return out.filter(c => c.field !== 'status');
  return out;
}
