// The goal rules the workspace goal layer enforced in core, now enforced by this plugin's tools: shape, parent
// links, the caps per project and per team, one active direction per project, and who may write what.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world, PERSON, team } from './fake-store.mjs';

const rail = [{ ref: 'shop:refunds', good: 'down', limit: 5 }];
const cycle = (title, more = {}) => ({ level: 'cycle', title, project: 'shop', guardrails: rail, start: '2026-12-21', ...more });

async function active(w, input) {
  const { goal } = await w.tool('goal_propose', input);
  return (await w.tool('goal_approve', { id: goal.id }, PERSON)).goal;
}

test('a proposal is always a draft, and a cycle goal with a start lasts one cycle', async () => {
  const w = world({ settings: { CYCLE_WEEKS: '4' } });
  const { goal } = await w.tool('goal_propose', { ...cycle('More paying customers'), status: 'active' });
  assert.equal(goal.status, 'draft');
  assert.equal(goal.end, '2027-01-17', '4 weeks from 2026-12-21, last day included');
  assert.equal(goal.revision, 1);
  assert.equal(goal.proposed_by, 'lead');
});

test('an unset setting falls back to its default (6 weeks, caps 3)', async () => {
  const w = world();
  const { goal, } = await w.tool('goal_propose', cycle('A'));
  assert.equal(goal.end, '2027-01-31');
  assert.deepEqual((await w.tool('goal_list', {})).rules, { cycle_weeks: 6, max_per_project: 3, max_per_team: 3, ops_warn_ratio: 0.3, approve_team_goals: 'person', loop_team: '' });
});

test('a cycle goal needs a guardrail; a closed one does not', async () => {
  const w = world();
  assert.equal(await w.code('goal_propose', cycle('No rail', { guardrails: [] })), 'goal_guardrail_required');
  const { goal } = await w.tool('goal_propose', cycle('Has rail'));
  assert.equal(await w.code('goal_update', { id: goal.id, guardrails: [] }), 'goal_guardrail_required');
  assert.equal((await w.tool('goal_update', { id: goal.id, guardrails: [], status: 'dropped' })).goal.status, 'dropped');
});

test('shape errors carry the core codes', async () => {
  const w = world();
  const cases = [
    [{ ...cycle(''), title: '' }, 'goal_title'],
    [cycle('x'.repeat(121)), 'goal_title'],
    [cycle('Why', { why: 'é'.repeat(600) }), 'goal_why'],
    [cycle('Dates', { start: '2026-12-21', end: '2026-12-01' }), 'goal_dates'],
    [cycle('Bad date', { start: '2026-02-30' }), 'goal_dates'],
    [cycle('Metric', { metric: { ref: 'shop:paid', good: 'sideways' } }), 'goal_metric'],
    [cycle('Rails', { guardrails: Array(9).fill(rail[0]) }), 'goal_guardrail'],
    [{ level: 'team', title: 'No team', project: 'shop' }, 'goal_team_required'],
    [{ level: 'team', title: 'No parent', project: 'shop', team: 'growth' }, 'goal_parent_required'],
    [{ level: 'galaxy', title: 'Level' }, 'goal_level'],
  ];
  for (const [input, code] of cases) assert.equal(await w.code('goal_propose', input), code, JSON.stringify(input).slice(0, 80));
});

test('parent links: a team goal under a cycle goal of the same project, a direction under nothing', async () => {
  const w = world();
  const dir = await active(w, { level: 'direction', title: 'Be the shop people trust', project: 'shop' });
  const c = await active(w, cycle('Repeat buyers', { parent: dir.id }));
  assert.equal(await w.code('goal_propose', { level: 'team', title: 'T', project: 'shop', team: 'growth', parent: dir.id }), 'goal_parent');
  assert.equal(await w.code('goal_propose', { level: 'team', title: 'T', project: 'other', team: 'growth', parent: c.id }), 'goal_parent');
  assert.equal(await w.code('goal_propose', { level: 'direction', title: 'D2', project: 'shop', parent: dir.id }), 'goal_parent');
  assert.equal(await w.code('goal_propose', cycle('Under a cycle', { parent: c.id })), 'goal_parent');
  const t = (await w.tool('goal_propose', { level: 'team', title: 'Email the lapsed', project: 'shop', team: 'growth', parent: c.id })).goal;
  assert.equal(t.parent, c.id);
  assert.equal(t.team, 'growth');
});

test('one active direction per project, checked at approval and held by the table', async () => {
  const w = world();
  await active(w, { level: 'direction', title: 'First', project: 'shop' });
  const second = (await w.tool('goal_propose', { level: 'direction', title: 'Second', project: 'shop' })).goal;
  assert.equal(second.status, 'draft', 'a second direction may wait as a draft');
  assert.equal(await w.code('goal_approve', { id: second.id }, PERSON), 'goal_direction_exists');
  // Another project has its own direction.
  assert.equal((await active(w, { level: 'direction', title: 'Other', project: 'blog' })).status, 'active');
  // The unique column refuses even if two writers passed the read check at once.
  const rows = w.store.data.goals.filter(r => r.active_direction);
  assert.deepEqual(rows.map(r => r.active_direction).sort(), ['dir:blog', 'dir:shop']);
  await assert.rejects(w.store.insert('goals', { level: 'direction', status: 'active', project: 'shop', title: 'Race', revision: 1, active_direction: 'dir:shop' }), e => e.code === 'conflict');
  // Dropping the first frees the slot.
  const first = w.store.data.goals.find(r => r.title === 'First');
  await w.tool('goal_update', { id: first.id, status: 'dropped' });
  assert.equal((await w.tool('goal_approve', { id: second.id }, PERSON)).goal.status, 'active');
});

test('the project cap counts active cycle goals in overlapping dates', async () => {
  const w = world({ settings: { MAX_PER_PROJECT: '2' } });
  await active(w, cycle('One'));
  await active(w, cycle('Two'));
  const third = (await w.tool('goal_propose', cycle('Three'))).goal;
  assert.equal(await w.code('goal_approve', { id: third.id }, PERSON), 'goal_cap_project');
  // A goal in a later cycle does not overlap.
  const later = (await w.tool('goal_propose', cycle('Next cycle', { start: '2027-03-01' }))).goal;
  assert.equal((await w.tool('goal_approve', { id: later.id }, PERSON)).goal.status, 'active');
  // Another project is counted apart; an open-ended goal overlaps everything.
  assert.equal((await active(w, cycle('Blog', { project: 'blog' }))).status, 'active');
  const open = (await w.tool('goal_propose', cycle('Open', { start: '' }))).goal;
  assert.equal(await w.code('goal_approve', { id: open.id }, PERSON), 'goal_cap_project');
});

test('the team cap counts active goals of one team in one project', async () => {
  const w = world({ settings: { MAX_PER_TEAM: '1' } });
  const c = await active(w, cycle('Cycle'));
  const t = input => ({ level: 'team', project: 'shop', team: 'growth', parent: c.id, start: '2026-12-21', ...input });
  await active(w, t({ title: 'Growth one' }));
  const two = (await w.tool('goal_propose', t({ title: 'Growth two' }))).goal;
  assert.equal(await w.code('goal_approve', { id: two.id }, PERSON), 'goal_cap_team');
  assert.equal((await active(w, t({ title: 'Support one', team: 'support' }))).status, 'active', 'another team has its own cap');
});

test('a team proposes, edits and checks in only for itself', async () => {
  const w = world();
  const c = await active(w, cycle('Cycle'));
  const growth = team('growth');
  assert.equal(await w.code('goal_propose', cycle('Team writes a cycle goal'), growth), 'forbidden');
  assert.equal(await w.code('goal_propose', { title: 'Other team', project: 'shop', team: 'support', parent: c.id }, growth), 'forbidden');
  const mine = (await w.tool('goal_propose', { title: 'Ours', project: 'shop', parent: c.id }, growth)).goal;
  assert.equal(mine.level, 'team'); assert.equal(mine.team, 'growth'); assert.equal(mine.proposed_by, 'growth-coordinator');
  assert.equal((await w.tool('goal_update', { id: mine.id, title: 'Ours, sharper' }, growth)).goal.title, 'Ours, sharper');
  assert.equal(await w.code('goal_update', { id: mine.id, team: 'support' }, growth), 'forbidden');
  assert.equal(await w.code('goal_update', { id: mine.id, status: 'done' }, growth), 'forbidden');
  assert.equal(await w.code('goal_update', { id: c.id, title: 'Hijack' }, growth), 'forbidden');
  assert.equal(await w.code('goal_update', { id: mine.id, title: 'x' }, team('support')), 'forbidden');
  // Once active it is no longer the team's to edit, but it checks in on it.
  await w.tool('goal_approve', { id: mine.id }, PERSON);
  assert.equal(await w.code('goal_update', { id: mine.id, title: 'Late edit' }, growth), 'forbidden');
  assert.equal((await w.tool('goal_checkin', { id: mine.id, value: 12, confidence: 6, note: 'Two promos landed.' }, growth)).goal.last_checkin.confidence, 6);
  assert.equal(await w.code('goal_checkin', { id: c.id, confidence: 5 }, growth), 'forbidden');
  assert.equal(await w.code('goal_checkin', { id: mine.id, confidence: 5 }, team('support')), 'forbidden');
});

test('update never activates, never changes the level, and refuses a stale revision', async () => {
  const w = world();
  const { goal } = await w.tool('goal_propose', cycle('Draft'));
  assert.equal(await w.code('goal_update', { id: goal.id, status: 'active' }), 'goal_needs_approval');
  assert.equal(await w.code('goal_update', { id: goal.id, status: 'active' }, PERSON), 'goal_needs_approval');
  assert.equal(await w.code('goal_update', { id: goal.id, level: 'direction' }), 'goal_level_fixed');
  const next = (await w.tool('goal_update', { id: goal.id, why: 'Because', expect_revision: 1 })).goal;
  assert.equal(next.revision, 2);
  assert.equal(await w.code('goal_update', { id: goal.id, why: 'Again', expect_revision: 1 }), 'stale');
  assert.equal(await w.code('goal_update', { id: goal.id, score: 2 }), 'goal_score');
});

test('a check-in goes on an active goal with a whole confidence 0 to 10', async () => {
  const w = world();
  const { goal } = await w.tool('goal_propose', cycle('Draft'));
  assert.equal(await w.code('goal_checkin', { id: goal.id, confidence: 5 }), 'goal_not_active');
  await w.tool('goal_approve', { id: goal.id }, PERSON);
  assert.equal(await w.code('goal_checkin', { id: goal.id, confidence: 11 }), 'goal_confidence');
  assert.equal(await w.code('goal_checkin', { id: goal.id, confidence: 4.5 }), 'goal_confidence');
  await w.tool('goal_checkin', { id: goal.id, value: 40, confidence: 7, note: 'On track.' });
  const got = await w.tool('goal_get', { id: goal.id });
  assert.equal(got.checkins.length, 1);
  assert.deepEqual([got.checkins[0].value, got.checkins[0].confidence, got.checkins[0].by], [40, 7, 'lead']);
  assert.equal(got.goal.last_checkin.value, 40);
});

test('goal_list filters by the run project, level, team and status', async () => {
  const w = world();
  const c = await active(w, cycle('Shop cycle'));
  await w.tool('goal_propose', cycle('Blog cycle', { project: 'blog' }));
  await w.tool('goal_propose', { level: 'team', title: 'Growth', project: 'shop', team: 'growth', parent: c.id });
  const dropped = (await w.tool('goal_propose', cycle('Dropped'))).goal;
  await w.tool('goal_update', { id: dropped.id, status: 'dropped' });
  assert.deepEqual((await w.tool('goal_list', {}, { project: 'shop' })).goals.map(g => g.title), ['Shop cycle', 'Growth']);
  assert.equal((await w.tool('goal_list', {})).total, 3, 'no project: every project');
  assert.deepEqual((await w.tool('goal_list', { team: 'growth' })).goals.map(g => g.title), ['Growth']);
  assert.deepEqual((await w.tool('goal_list', { status: 'dropped' })).goals.map(g => g.title), ['Dropped']);
  assert.equal((await w.tool('goal_list', { include_closed: true, project: 'shop' })).total, 3);
});
