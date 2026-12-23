// goals_import: the JSON `soot goals list --json` printed becomes this plugin's goals, parents first, with every
// old id mapped to its new one; a second run changes nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world, PERSON } from './fake-store.mjs';
import { breaks } from '../tools/lib/rules.mjs';

const rail = [{ ref: 'shop:refunds', good: 'down', limit: 5 }];
// Children before parents on purpose, and the pre-0.21 `product` key on one goal.
const exported = {
  total: 6,
  goals: [
    { id: 'g_team', project: 'shop', level: 'team', parent: 'g_cycle', team: 'growth', title: 'Email lapsed buyers', status: 'active', metric: { ref: 'shop:repeat', good: 'up', baseline: 10, target: 15, unit: '%' }, guardrails: [], start: '2026-11-02', end: '2026-12-13', revision: 3, proposed_by: 'growth-coordinator', approved_by: 'operator', last_checkin: { at: '2026-12-11T09:00:00Z', value: 12, confidence: 6, note: 'halfway', by: 'growth-coordinator' } },
    { id: 'g_cycle', project: 'shop', level: 'cycle', parent: 'g_dir', title: 'Repeat buyers', status: 'active', guardrails: rail, start: '2026-11-02', end: '2026-12-13', revision: 2 },
    { id: 'g_dir', product: 'shop', level: 'direction', title: 'The shop people trust', status: 'active', revision: 1 },
    { id: 'g_old', project: 'shop', level: 'cycle', title: 'Old cycle with no guardrail', status: 'done', score: 0.6, guardrails: [] },
    { id: 'g_bad', project: 'shop', level: 'cycle', title: 'Active cycle with no guardrail', status: 'active', guardrails: [] },
    { id: 'g_orphan', project: 'shop', level: 'team', team: 'growth', parent: 'g_missing', title: 'Orphan', status: 'draft' },
  ],
};

test('import maps old ids to new ids, parents first, and keeps status, revision and last check-in', async () => {
  const w = world();
  const out = await w.tool('goals_import', { export: exported, checkins: [{ goal: 'g_team', at: '2026-12-04T09:00:00Z', value: 11, confidence: 5, note: 'week 5', by: 'growth-coordinator' }] }, PERSON);
  assert.equal(out.imported, 4);
  assert.deepEqual(out.refused.map(r => [r.id, r.code]), [['g_bad', 'goal_guardrail_required'], ['g_orphan', 'goal_parent_missing']]);
  assert.deepEqual(Object.keys(out.map).sort(), ['g_cycle', 'g_dir', 'g_old', 'g_team']);
  for (const id of Object.values(out.map)) assert.match(id, /^r_/);
  const get = async old => (await w.tool('goal_get', { id: out.map[old] })).goal;
  const [dir, cyc, tm, old] = [await get('g_dir'), await get('g_cycle'), await get('g_team'), await get('g_old')];
  assert.equal(dir.project, 'shop', 'the old product key becomes project');
  assert.equal(cyc.parent, out.map.g_dir, 'parent rewritten');
  assert.equal(tm.parent, out.map.g_cycle, 'parent rewritten');
  assert.deepEqual([tm.status, tm.revision, tm.team, tm.metric.target, tm.imported_from, tm.approved_by], ['active', 3, 'growth', 15, 'g_team', 'operator']);
  assert.equal(tm.last_checkin.value, 12);
  assert.deepEqual([old.status, old.score], ['done', 0.6]);
  // The imported direction holds the project's direction slot.
  assert.equal(w.store.data.goals.filter(r => r.active_direction === 'dir:shop').length, 1);
  // Check-ins: the passed one and the goal's last one.
  assert.equal(out.checkins, 2);
  assert.deepEqual((await w.tool('goal_get', { id: out.map.g_team })).checkins.map(c => c.value), [12, 11]);
});

test('a second import changes nothing and answers the same map', async () => {
  const w = world();
  const first = await w.tool('goals_import', { export: exported }, PERSON);
  const rows = w.store.data.goals.length;
  const second = await w.tool('goals_import', exported, PERSON);
  assert.equal(second.imported, 0);
  assert.equal(second.kept, 4);
  assert.deepEqual(second.map, first.map);
  assert.equal(w.store.data.goals.length, rows);
  assert.equal(second.checkins, 0);
});

test('a later page finds parents imported by an earlier one', async () => {
  const w = world();
  const pages = [exported.goals.filter(g => ['g_dir', 'g_cycle'].includes(g.id)), exported.goals.filter(g => g.id === 'g_team')];
  const a = await w.tool('goals_import', { goals: pages[0] }, PERSON);
  const b = await w.tool('goals_import', { goals: pages[1] }, PERSON);
  assert.equal(b.imported, 1);
  assert.equal((await w.tool('goal_get', { id: b.map.g_team })).goal.parent, a.map.g_cycle);
});

test('dry_run checks and maps without writing', async () => {
  const w = world();
  const out = await w.tool('goals_import', { export: exported, dry_run: true }, PERSON);
  assert.equal(out.dry_run, true);
  assert.equal(out.imported, 4);
  assert.equal(w.store.data.goals.length, 0);
  assert.equal(await w.code('goals_import', {}, PERSON), 'invalid_request');
});

test('an old guardrail with no limit comes over, never counts as broken, and lets the goal be edited and closed; a new one needs its limit', async () => {
  const w = world(), open = [{ ref: 'shop:refunds', good: 'down', limit: null }];
  const out = await w.tool('goals_import', { goals: [{ id: 'g_open', project: 'shop', level: 'cycle', title: 'First buyers', status: 'active', guardrails: open }] }, PERSON), id = out.map.g_open;
  assert.deepEqual([out.imported, out.refused], [1, []]);
  assert.equal(breaks(open[0], 3), false);
  assert.equal((await w.tool('goal_update', { id, why: 'So it has a reason' }, PERSON)).goal.guardrails[0].limit, null);
  assert.equal(await w.code('goal_update', { id, guardrails: [...open, { ref: 'shop:nps', good: 'up', limit: null }] }, PERSON), 'goal_guardrail');
  assert.equal(await w.code('goal_propose', { project: 'shop', level: 'cycle', title: 'New', guardrails: open }, PERSON), 'goal_guardrail');
  assert.equal((await w.tool('goal_update', { id, status: 'done' }, PERSON)).goal.status, 'done');
});
