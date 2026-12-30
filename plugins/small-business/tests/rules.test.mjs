// The goal rules this plugin's tools enforce: shape, parent links, the cap of active cycle goals, one active
// direction, and who may write what.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world, PERSON, team } from './fake-store.mjs';
import { breaks } from '../tools/lib/rules.mjs';

const rail = [{ ref: 'small-business:refunds', good: 'down', limit: 5 }];
const cycle = (title, more = {}) => ({ level: 'cycle', title, guardrails: rail, start: '2026-12-21', ...more });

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

test('an unset setting falls back to its default (6 weeks, 3 goals)', async () => {
  const w = world();
  const { goal } = await w.tool('goal_propose', cycle('A'));
  assert.equal(goal.end, '2027-01-31');
  assert.deepEqual((await w.tool('goal_list', {})).rules, { cycle_weeks: 6, max_active_goals: 3, ops_warn_ratio: 0.3 });
});

test('a cycle goal needs a guardrail; a closed one does not', async () => {
  const w = world();
  assert.equal(await w.code('goal_propose', cycle('No rail', { guardrails: [] })), 'goal_guardrail_required');
  const { goal } = await w.tool('goal_propose', cycle('Has rail'));
  assert.equal(await w.code('goal_update', { id: goal.id, guardrails: [] }), 'goal_guardrail_required');
  assert.equal((await w.tool('goal_update', { id: goal.id, guardrails: [], status: 'dropped' })).goal.status, 'dropped');
});

test('shape errors carry their codes', async () => {
  const w = world();
  const cases = [
    [{ ...cycle(''), title: '' }, 'goal_title'],
    [cycle('x'.repeat(121)), 'goal_title'],
    [cycle('Why', { why: 'é'.repeat(600) }), 'goal_why'],
    [cycle('Dates', { start: '2026-12-21', end: '2026-12-01' }), 'goal_dates'],
    [cycle('Bad date', { start: '2026-02-30' }), 'goal_dates'],
    [cycle('Metric', { metric: { ref: 'small-business:paid', good: 'sideways' } }), 'goal_metric'],
    [cycle('Rails', { guardrails: Array(9).fill(rail[0]) }), 'goal_guardrail'],
    [{ level: 'galaxy', title: 'Level' }, 'goal_level'],
  ];
  for (const [input, code] of cases) assert.equal(await w.code('goal_propose', input), code, JSON.stringify(input).slice(0, 80));
});

test('parent links: a cycle goal under a direction or nothing, a direction under nothing', async () => {
  const w = world();
  const dir = await active(w, { level: 'direction', title: 'Be the shop people trust' });
  const c = await active(w, cycle('Repeat buyers', { parent: dir.id }));
  assert.equal(c.parent, dir.id);
  assert.equal(await w.code('goal_propose', { level: 'direction', title: 'D2', parent: dir.id }), 'goal_parent');
  assert.equal(await w.code('goal_propose', cycle('Under a cycle', { parent: c.id })), 'goal_parent');
  assert.equal(await w.code('goal_propose', cycle('Under nothing known', { parent: 'r_404' })), 'goal_parent');
});

test('one active direction, checked at approval and held by the table', async () => {
  const w = world();
  await active(w, { level: 'direction', title: 'First' });
  const second = (await w.tool('goal_propose', { level: 'direction', title: 'Second' })).goal;
  assert.equal(second.status, 'draft', 'a second direction may wait as a draft');
  assert.equal(await w.code('goal_approve', { id: second.id }, PERSON), 'goal_direction_exists');
  // The unique column refuses even if two writers passed the read check at once.
  const first = w.store.data.goals.find(r => r.title === 'First');
  await assert.rejects(w.store.insert('goals', { level: 'direction', status: 'active', title: 'Race', revision: 1, active_direction: first.active_direction }), e => e.code === 'conflict');
  // Dropping the first frees the slot.
  await w.tool('goal_update', { id: first.id, status: 'dropped' });
  assert.equal((await w.tool('goal_approve', { id: second.id }, PERSON)).goal.status, 'active');
});

test('the cap counts active cycle goals in overlapping dates', async () => {
  const w = world({ settings: { MAX_ACTIVE_GOALS: '2' } });
  await active(w, { level: 'direction', title: 'Not counted' });
  await active(w, cycle('One'));
  await active(w, cycle('Two'));
  const third = (await w.tool('goal_propose', cycle('Three'))).goal;
  assert.equal(await w.code('goal_approve', { id: third.id }, PERSON), 'goal_cap');
  // A goal in a later cycle does not overlap.
  const later = (await w.tool('goal_propose', cycle('Next cycle', { start: '2027-03-01' }))).goal;
  assert.equal((await w.tool('goal_approve', { id: later.id }, PERSON)).goal.status, 'active');
  // An open-ended goal overlaps everything.
  const open = (await w.tool('goal_propose', cycle('Open', { start: '' }))).goal;
  assert.equal(await w.code('goal_approve', { id: open.id }, PERSON), 'goal_cap');
});

test('the team proposes, edits its drafts and checks in; an active goal is changed by the person or the Lead', async () => {
  const w = world(), growth = team('growth');
  const mine = (await w.tool('goal_propose', { title: 'Ours', guardrails: rail }, growth)).goal;
  assert.deepEqual([mine.level, mine.status, mine.proposed_by], ['cycle', 'draft', 'growth-coordinator']);
  assert.equal((await w.tool('goal_update', { id: mine.id, title: 'Ours, sharper' }, growth)).goal.title, 'Ours, sharper');
  assert.equal(await w.code('goal_update', { id: mine.id, status: 'done' }, growth), 'forbidden');
  assert.equal(await w.code('goal_approve', { id: mine.id }, growth), 'approval_required');
  await w.tool('goal_approve', { id: mine.id }, PERSON);
  assert.equal(await w.code('goal_update', { id: mine.id, title: 'Late edit' }, growth), 'forbidden');
  assert.equal((await w.tool('goal_checkin', { id: mine.id, value: 12, confidence: 6, note: 'Two promos landed.' }, growth)).goal.last_checkin.confidence, 6);
  assert.equal((await w.tool('goal_update', { id: mine.id, title: 'By the Lead' })).goal.title, 'By the Lead');
});

test('a stored guardrail with no limit never counts as broken and lets the goal be edited and closed; a new one needs its limit', async () => {
  const w = world(), open = [{ ref: 'small-business:refunds', good: 'down', limit: null }];
  const id = await w.store.insert('goals', { level: 'cycle', status: 'active', title: 'First buyers', guardrails: open, revision: 1 });
  assert.equal(breaks(open[0], 3), false);
  assert.equal((await w.tool('goal_update', { id, why: 'So it has a reason' }, PERSON)).goal.guardrails[0].limit, null);
  assert.equal(await w.code('goal_update', { id, guardrails: [...open, { ref: 'small-business:nps', good: 'up', limit: null }] }, PERSON), 'goal_guardrail');
  assert.equal(await w.code('goal_propose', { level: 'cycle', title: 'New', guardrails: open }, PERSON), 'goal_guardrail');
  assert.equal((await w.tool('goal_update', { id, status: 'done' }, PERSON)).goal.status, 'done');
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

test('goal_list filters by level and status, the open goals by default, the direction first', async () => {
  const w = world();
  await active(w, cycle('Running'));
  await w.tool('goal_propose', { level: 'direction', title: 'Direction' });
  const dropped = (await w.tool('goal_propose', cycle('Dropped'))).goal;
  await w.tool('goal_update', { id: dropped.id, status: 'dropped' });
  const titles = async input => (await w.tool('goal_list', input)).goals.map(g => g.title);
  assert.deepEqual(await titles({}), ['Direction', 'Running']);
  assert.deepEqual(await titles({ level: 'cycle' }), ['Running']);
  assert.deepEqual(await titles({ status: 'dropped' }), ['Dropped']);
  assert.equal((await titles({ include_closed: true })).length, 3);
});
