// goals_import: the one-time move of the workspace goals into this plugin. Input is the JSON `soot goals list
// --json --limit 200` prints ({goals: [...], total}; page with --cursor and call once per page), passed whole or as its `goals` list, with optional `checkins`
// ([{goal, at, value, confidence, note, by}] by old goal id). Parents are imported before their children and
// every parent link is rewritten to the new id. A goal already imported (same old id) is kept and only mapped,
// so a second run changes nothing. The goals keep their status: the caps and the one-direction rule are not
// re-applied (the old layer enforced them), but each goal's shape is, and a refused goal is listed with its code.
import { SbError, eq, fail, iso } from './base.mjs';
import { LEVELS, STATUSES, checkShape, goalOf, openRails, rowOf } from './rules.mjs';

const MAX_GOALS = 500, MAX_CHECKINS = 5000;

const oldGoal = g => ({
  title: String(g.title ?? ''), why: String(g.why ?? ''), area: String(g.area ?? ''),
  // The goal's product was `product` before Soot 0.21, `project` after.
  project: String(g.project ?? g.product ?? ''), level: g.level, status: g.status, parent: String(g.parent ?? ''),
  team: g.level === 'team' ? String(g.team ?? '') : '',
  metric: g.metric && g.metric.ref ? { ref: String(g.metric.ref), good: g.metric.good ?? 'up', baseline: g.metric.baseline ?? null, target: g.metric.target ?? null, unit: g.metric.unit ?? '' } : null,
  guardrails: Array.isArray(g.guardrails) ? g.guardrails.map(r => ({ ref: String(r.ref ?? ''), good: r.good ?? 'up', limit: r.limit ?? null, ...(r.unit ? { unit: String(r.unit) } : {}) })) : [],
  start: String(g.start ?? ''), end: String(g.end ?? ''), score: typeof g.score === 'number' ? g.score : undefined,
});

/** Parents first: direction, cycle, team; inside a level, a goal after the goal it names as parent. */
function ordered(goals) {
  const byId = new Map(goals.map(g => [g.id, g]));
  const out = [], done = new Set(), visiting = new Set();
  const visit = g => {
    if (done.has(g.id) || visiting.has(g.id)) return;
    visiting.add(g.id);
    if (g.parent && byId.has(g.parent)) visit(byId.get(g.parent));
    visiting.delete(g.id); done.add(g.id); out.push(g);
  };
  for (const g of goals.slice().sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level))) visit(g);
  return out;
}

export async function goals_import(input, deps) {
  const { store } = deps;
  const list = Array.isArray(input.goals) ? input.goals : Array.isArray(input.export?.goals) ? input.export.goals : null;
  if (!list) fail('invalid_request', 'Pass the JSON `soot goals list --json` printed, or its goals list.');
  if (list.length > MAX_GOALS) fail('invalid_request', `At most ${MAX_GOALS} goals per import.`);
  const checkins = Array.isArray(input.checkins) ? input.checkins : Array.isArray(input.export?.checkins) ? input.export.checkins : [];
  if (checkins.length > MAX_CHECKINS) fail('invalid_request', `At most ${MAX_CHECKINS} check-ins per import.`);
  const map = {}, imported = [], kept = [], refused = [];
  for (const g of ordered(list.filter(g => g && typeof g.id === 'string' && g.id))) {
    const existing = await store.one('goals', [eq('old_id', g.id)]);
    if (existing) { map[g.id] = existing.id; kept.push(g.id); continue; }
    const goal = oldGoal(g);
    if (!LEVELS.includes(goal.level) || !STATUSES.includes(goal.status)) { refused.push({ id: g.id, code: 'goal_level', message: 'unknown level or status' }); continue; }
    if (goal.parent) {
      // A parent imported by an earlier call (one page of the export each) is found by its old id.
      if (!map[goal.parent]) { const done = await store.one('goals', [eq('old_id', goal.parent)]); if (done) map[goal.parent] = done.id; }
      if (!map[goal.parent]) { refused.push({ id: g.id, code: 'goal_parent_missing', message: `parent ${goal.parent} was not imported` }); continue; }
      goal.parent = map[goal.parent];
    }
    try { checkShape(goal, openRails(goal.guardrails)); } catch (e) { if (e instanceof SbError) { refused.push({ id: g.id, code: e.code, message: e.message }); continue; } throw e; }
    if (input.dry_run) { map[g.id] = `(new:${g.id})`; imported.push(g.id); continue; }
    try {
      const id = await store.insert('goals', {
        ...rowOf(goal), old_id: g.id, proposed_by: String(g.proposed_by ?? '') || null, approved_by: String(g.approved_by ?? '') || null,
        revision: Number.isInteger(g.revision) && g.revision > 0 ? g.revision : 1, last_checkin: g.last_checkin ?? null,
      });
      map[g.id] = id; imported.push(g.id);
    } catch (e) {
      if (e instanceof SbError && e.code === 'conflict') { refused.push({ id: g.id, code: 'goal_direction_exists', message: 'a second active direction for the same project' }); continue; }
      throw e;
    }
  }
  let checkinsImported = 0;
  if (!input.dry_run) {
    for (const c of checkins) {
      const goal = map[c?.goal];
      if (!goal || !Number.isInteger(c.confidence)) continue;
      const at = typeof c.at === 'string' && c.at ? c.at : iso(deps.now);
      if (await store.one('checkins', [eq('goal', goal), eq('at', at)])) continue;
      await store.insert('checkins', { goal, value: Number.isFinite(c.value) ? c.value : null, confidence: c.confidence, note: c.note ? String(c.note).slice(0, 1024) : null, author: String(c.by ?? '') || null, at });
      checkinsImported++;
    }
    // A goal's last check-in also becomes a row, so goal_get shows it in the history.
    for (const g of list) {
      const id = map[g?.id], last = g?.last_checkin;
      if (!id || !last || !Number.isInteger(last.confidence) || !last.at) continue;
      if (await store.one('checkins', [eq('goal', id), eq('at', last.at)])) continue;
      await store.insert('checkins', { goal: id, value: Number.isFinite(last.value) ? last.value : null, confidence: last.confidence, note: last.note || null, author: last.by || null, at: last.at });
      checkinsImported++;
    }
  }
  const goals = input.dry_run ? [] : (await Promise.all(imported.map(old => store.get('goals', map[old])))).map(goalOf);
  return { ...(input.dry_run ? { dry_run: true } : {}), map, imported: imported.length, kept: kept.length, refused, checkins: checkinsImported, goals: goals.map(g => ({ id: g.id, imported_from: g.imported_from, level: g.level, status: g.status, title: g.title })) };
}
