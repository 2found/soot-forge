// goals_watch raises the drafts card and the goal-changed cards with stable ids, settles what is gone, and says
// notify once per change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world, PERSON, page } from './fake-store.mjs';

const rail = [{ ref: 'shop:refunds', good: 'down', limit: 5 }];
const cycle = (title, more = {}) => ({ level: 'cycle', title, project: 'shop', guardrails: rail, start: '2026-12-21', ...more });
const ids = out => (out.raise ?? []).map(c => c.id);

test('drafts: one card per project, the same id on a repeat run, settled when none waits', async () => {
  const w = world();
  assert.deepEqual(await w.tool('goals_watch'), { done: true, summary: '0 mục tiêu nháp ở 0 dự án; 0 thay đổi mới', changes: [], notify: false, wake: false });
  const a = (await w.tool('goal_propose', cycle('A'))).goal;
  await w.tool('goal_propose', cycle('Blog', { project: 'blog' }));
  const first = await w.tool('goals_watch');
  assert.equal(first.raise.length, 2);
  assert.deepEqual(first.raise.map(c => c.group).sort(), ['sb:goal-drafts:blog', 'sb:goal-drafts:shop']);
  assert.equal(first.done, true, 'drafts wake no model');
  assert.equal(first.notify, false);
  for (const c of first.raise) {
    assert.match(c.id, /^[A-Za-z0-9][A-Za-z0-9:._@-]{0,127}$/);
    assert.ok(c.title.length <= 200 && c.why.length <= 1500 && c.options.length <= 6);
    assert.equal(c.link, 'nest://miniapp/overview');
    assert.match(c.why, /\n- /, 'one draft per line');
  }
  const again = await w.tool('goals_watch');
  assert.deepEqual(ids(again), ids(first), 'the runtime dedups by id: nothing new');
  assert.equal(again.settle, undefined);
  // A new draft in shop replaces the shop card (same group, new id).
  await w.tool('goal_propose', cycle('B'));
  const third = await w.tool('goals_watch');
  const shop = third.raise.find(c => c.group === 'sb:goal-drafts:shop');
  assert.notEqual(shop.id, first.raise.find(c => c.group === 'sb:goal-drafts:shop').id);
  // Approving every shop draft settles the shop group.
  for (const g of w.store.data.goals.filter(r => r.project === 'shop')) await w.tool('goal_approve', { id: g.id }, PERSON);
  const fourth = await w.tool('goals_watch');
  assert.deepEqual(fourth.settle, ['sb:goal-drafts:shop']);
  assert.deepEqual(fourth.raise.map(c => c.group), ['sb:goal-drafts:blog']);
  assert.equal((await w.tool('goals_watch')).settle, undefined, 'settled once');
  void a;
});

test('a Soot\'s material change raises one card and notifies once; a person\'s change notifies without a card', async () => {
  const w = world();
  const g = (await w.tool('goal_propose', cycle('Paying', { metric: { ref: 'shop:paid', good: 'up', baseline: 10, target: 20 } }))).goal;
  await w.tool('goal_approve', { id: g.id }, PERSON);
  assert.equal((await w.tool('goals_watch')).notify, false, 'approval is not a change');
  // A wording change is not material.
  await w.tool('goal_update', { id: g.id, why: 'Clearer' });
  assert.equal((await w.tool('goals_watch')).notify, false);
  w.now += 60_000;
  const changed = await w.tool('goal_update', { id: g.id, metric: { ref: 'shop:paid', good: 'up', baseline: 10, target: 30 } });
  assert.deepEqual(changed.changed, [{ field: 'target', from: 20, to: 30 }]);
  w.now += 60_000;
  const first = await w.tool('goals_watch');
  assert.equal(first.notify, true);
  assert.equal(first.wake, true);
  assert.equal(first.done, undefined);
  assert.deepEqual(ids(first), [`sb:goal-changed:${g.id}:4`]);
  assert.deepEqual(first.raise[0].options, [{ id: 'ack', label: 'Đã biết', recommended: true }]);
  assert.match(first.raise[0].why, /chỉ tiêu: 20 → 30/);
  assert.deepEqual(first.changes.map(c => [c.goal, c.revision, c.by]), [[g.id, 4, 'lead']]);
  const again = await w.tool('goals_watch');
  assert.equal(again.notify, false, 'one wake per change');
  assert.deepEqual(ids(again), ids(first), 'the same card id: the runtime files it once');
  // The person drops it on the page: no card, but the loop team is told.
  w.now += 60_000;
  await w.tool('overview_action', { op: 'goal_drop', id: g.id }, page);
  w.now += 60_000;
  const dropped = await w.tool('goals_watch');
  assert.equal(dropped.notify, true);
  assert.deepEqual(ids(dropped), ids(first), 'no new card for the person\'s own change');
  assert.equal(dropped.changes[0].person, true);
  // After a week the change leaves the window.
  w.now += 8 * 86_400_000;
  assert.equal((await w.tool('goals_watch')).raise, undefined);
});

test('dry_run reads and writes no state', async () => {
  const w = world();
  await w.tool('goal_propose', cycle('A'));
  const out = await w.tool('goals_watch', { dry_run: true });
  assert.equal(out.dry_run, true);
  assert.equal(w.store.data.state.length, 0);
});
