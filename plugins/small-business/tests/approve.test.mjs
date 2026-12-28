// goal_approve asks a person by default; the Lead holds the grant for team goals only when the company says so.
// The page approves for the person directly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world, PERSON, team, page } from './fake-store.mjs';

const plugin = JSON.parse(readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8'));
const tool = name => plugin.tools.find(t => t.name === name);
const rail = [{ ref: 'shop:refunds', good: 'down', limit: 5 }];

async function setup(settings) {
  const w = world({ settings });
  const c = (await w.tool('goal_propose', { level: 'cycle', title: 'Cycle', project: 'shop', guardrails: rail })).goal;
  const t = (await w.tool('goal_propose', { level: 'team', title: 'Team goal', project: 'shop', team: 'growth', parent: c.id })).goal;
  return { w, c, t };
}

test('the approval grant: goal_approve and the two imports ask by default, every other tool runs unasked', () => {
  assert.equal(tool('goal_approve').default, 'ask');
  assert.equal(tool('goals_import').default, 'ask');
  assert.equal(tool('history_import').default, 'ask');
  for (const t of plugin.tools.filter(t => !['goal_approve', 'goals_import', 'history_import'].includes(t.name))) assert.equal(t.default, undefined, t.name);
  // A mini app tool may not need approval, and no role hands out the approval tool.
  for (const p of plugin.interface.miniapps) for (const { tool: name } of [...Object.values(p.data.queries), ...Object.values(p.data.actions)]) assert.equal(tool(name).default, undefined, name);
  for (const [name, role] of Object.entries(plugin.roles)) for (const t of ['goal_approve', 'goals_import', 'history_import', 'decide']) assert.ok(!role.tools.includes(t), `${name}: ${t}`);
});

test('a person-approved call activates any draft', async () => {
  const { w, c, t } = await setup();
  const out = await w.tool('goal_approve', { id: c.id }, PERSON);
  assert.equal(out.goal.status, 'active');
  assert.equal(out.goal.approved_by, 'person');
  assert.equal(out.goal.revision, 2);
  assert.equal((await w.tool('goal_approve', { id: t.id, level: 'team' }, PERSON)).goal.status, 'active');
  assert.equal(await w.code('goal_approve', { id: t.id }, PERSON), 'goal_not_draft');
});

test('without a person, APPROVE_TEAM_GOALS=person approves nothing', async () => {
  const { w, c, t } = await setup({ APPROVE_TEAM_GOALS: 'person' });
  assert.equal(await w.code('goal_approve', { id: c.id }), 'approval_required');
  assert.equal(await w.code('goal_approve', { id: t.id }), 'approval_required');
  assert.equal(w.store.data.goals.filter(r => r.status === 'active').length, 0);
});

test('APPROVE_TEAM_GOALS=lead: the Lead approves team goals only, a team never', async () => {
  const { w, c, t } = await setup({ APPROVE_TEAM_GOALS: 'lead' });
  assert.equal(await w.code('goal_approve', { id: c.id }), 'approval_required', 'a cycle goal is the person\'s');
  assert.equal(await w.code('goal_approve', { id: t.id }, team('growth')), 'approval_required', 'a team does not approve its own goal');
  assert.equal(await w.code('goal_approve', { id: t.id, level: 'cycle' }), 'goal_level_mismatch', 'a standing rule on level sees the real level');
  const out = await w.tool('goal_approve', { id: t.id, level: 'team' });
  assert.equal(out.goal.status, 'active');
  assert.equal(out.goal.approved_by, 'lead');
});

test('an unset APPROVE_TEAM_GOALS is person', async () => {
  const { w, t } = await setup({ APPROVE_TEAM_GOALS: '${user_config.APPROVE_TEAM_GOALS}' });
  assert.equal(await w.code('goal_approve', { id: t.id }), 'approval_required');
});

test('the page: the person approves, finishes or drops; a member or a model cannot', async () => {
  const { w, c } = await setup();
  assert.equal(await w.code('overview_action', { op: 'goal_approve', id: c.id }), 'forbidden');
  assert.equal(await w.code('overview_action', { op: 'goal_approve', id: c.id }, { ...page, viewer: { kind: 'member', id: 'm' } }), 'forbidden');
  const view = await w.tool('overview_view', { project: 'shop' }, page);
  assert.equal(view.can_act, true);
  assert.deepEqual(view.waiting.map(x => [x.kind, x.level]), [['goal_draft', 'cycle'], ['goal_draft', 'team']]);
  assert.equal(await w.code('overview_action', { op: 'goal_approve', id: c.id, revision: 9 }, page), 'stale');
  assert.equal((await w.tool('overview_action', { op: 'goal_approve', id: c.id, revision: 1 }, page)).goal.status, 'active');
  assert.equal((await w.tool('overview_action', { op: 'goal_done', id: c.id, score: 0.7 }, page)).goal.score, 0.7);
  assert.equal((await w.tool('overview_view', { project: 'shop' }, { ...page, viewer: { kind: 'member', id: 'm' } })).can_act, false);
});
