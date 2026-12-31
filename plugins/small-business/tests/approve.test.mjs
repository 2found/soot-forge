// goal_approve always waits for a person; the page approves for the person directly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world, PERSON, team, page } from './fake-store.mjs';

const plugin = JSON.parse(readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8'));
const tool = name => plugin.tools.find(t => t.name === name);
const rail = [{ ref: 'small-business:refunds', good: 'down', limit: 5 }];

async function setup() {
  const w = world();
  const d = (await w.tool('goal_propose', { level: 'direction', title: 'Direction' })).goal;
  const c = (await w.tool('goal_propose', { level: 'cycle', title: 'Cycle', guardrails: rail })).goal;
  return { w, c, d };
}

test('the approval grant: goal_approve asks by default, every other tool runs unasked', () => {
  assert.equal(tool('goal_approve').default, 'ask');
  for (const t of plugin.tools.filter(t => t.name !== 'goal_approve')) assert.equal(t.default, undefined, t.name);
  // A mini app tool may not need approval, and no role hands out the approval tool.
  for (const p of plugin.interface.miniapps) for (const { tool: name } of [...Object.values(p.data.queries), ...Object.values(p.data.actions)].filter(q => q.tool)) assert.equal(tool(name).default, undefined, name);
  for (const [name, role] of Object.entries(plugin.roles)) for (const t of ['goal_approve', 'decide']) assert.ok(!role.tools.includes(t), `${name}: ${t}`);
});

test('a person-approved call activates any draft, once', async () => {
  const { w, c, d } = await setup();
  const out = await w.tool('goal_approve', { id: c.id }, PERSON);
  assert.deepEqual([out.goal.status, out.goal.approved_by, out.goal.revision], ['active', 'person', 2]);
  assert.equal((await w.tool('goal_approve', { id: d.id }, PERSON)).goal.status, 'active');
  assert.equal(await w.code('goal_approve', { id: d.id }, PERSON), 'goal_not_draft');
});

test('without a person nothing is approved, by the Lead or by the team', async () => {
  const { w, c, d } = await setup();
  for (const { id } of [c, d]) for (const ctx of [{}, team('growth')]) assert.equal(await w.code('goal_approve', { id }, ctx), 'approval_required');
  assert.equal(w.store.data.goals.filter(r => r.status === 'active').length, 0);
});

test('the page: the person approves, finishes or drops; a member or a model cannot', async () => {
  const { w, c } = await setup();
  assert.equal(await w.code('overview_action', { op: 'goal_approve', id: c.id }), 'forbidden');
  assert.equal(await w.code('overview_action', { op: 'goal_approve', id: c.id }, { ...page, viewer: { kind: 'member', id: 'm' } }), 'forbidden');
  const view = await w.tool('overview_view', {}, page);
  assert.equal(view.can_act, true);
  assert.deepEqual(view.waiting.map(x => [x.kind, x.level]), [['goal_draft', 'direction'], ['goal_draft', 'cycle']]);
  assert.equal(await w.code('overview_action', { op: 'goal_approve', id: c.id, revision: 9 }, page), 'stale');
  assert.equal((await w.tool('overview_action', { op: 'goal_approve', id: c.id, revision: 1 }, page)).goal.status, 'active');
  assert.equal((await w.tool('overview_action', { op: 'goal_done', id: c.id, score: 0.7 }, page)).goal.score, 0.7);
  assert.equal((await w.tool('overview_view', {}, { ...page, viewer: { kind: 'member', id: 'm' } })).can_act, false);
});
