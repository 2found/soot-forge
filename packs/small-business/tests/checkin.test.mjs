// goals_checkin: the product's scoreboard (contract version 1) into its active goals, once per period; a
// breached guardrail raises a card per period and notifies once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world, PERSON } from './fake-store.mjs';

const NOW = Date.parse('2026-12-21T02:00:00Z'); // Monday 09:00 ICT: the window is 2026-12-14..2026-12-20.
function board(metrics, seen = []) {
  return async (url, opts) => {
    seen.push({ url, key: opts.headers['X-API-Key'] });
    const u = new URL(url);
    return new Response(JSON.stringify({ version: 1, range: { from: u.searchParams.get('from'), to: u.searchParams.get('to') }, metrics }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
}
const setup = async (metrics, { seen, project = 'shop' } = {}) => {
  const w = world({ now: NOW, settings: { SCOREBOARD_URL: 'https://shop.example/admin/scoreboard' }, env: { SCOREBOARD_KEY: 'k-test' }, fetchImpl: board(metrics, seen) });
  const g = (await w.tool('goal_propose', { level: 'cycle', title: 'Paying', project, start: '2026-12-01', metric: { ref: 'shop:paid', good: 'up', baseline: 10, target: 20 }, guardrails: [{ ref: 'small-business:refunds', good: 'down', limit: 5 }] })).goal;
  await w.tool('goal_approve', { id: g.id }, PERSON);
  return { w, g, run: (input = {}) => w.tool('goals_checkin', input, { project }) };
};

test('checks in a scoreboard number once per period, with the key only in the header', async () => {
  const seen = [];
  const { w, g, run } = await setup({ paid: { value: 14, previous: 12 }, refunds: { value: 2 } }, { seen });
  const out = await run();
  assert.equal(out.done, true);
  assert.equal(out.notify, false);
  assert.deepEqual(out.checked, [{ goal: g.id, ref: 'shop:paid', value: 14, period: '2026-12-14..2026-12-20' }]);
  assert.deepEqual(out.settle, [`sb:guardrail:${g.id}:small-business:refunds`]);
  assert.equal(seen[0].url, 'https://shop.example/admin/scoreboard?from=2026-12-14&to=2026-12-20');
  assert.equal(seen[0].key, 'k-test');
  const got = await w.tool('goal_get', { id: g.id });
  assert.deepEqual([got.goal.last_checkin.value, got.goal.last_checkin.confidence, got.goal.last_checkin.by], [14, 5, 'scoreboard']);
  assert.match(got.goal.last_checkin.note, /^bảng số shop 2026-12-14\.\.2026-12-20: 14 \(kỳ trước 12\)$/);
  const again = await run();
  assert.deepEqual(again.skipped, [{ goal: g.id, ref: 'shop:paid', why: 'already_checked_in' }]);
  assert.equal((await w.tool('goal_get', { id: g.id })).checkins.length, 1);
});

test('a breached guardrail raises one card per period and notifies once', async () => {
  const { g, run } = await setup({ paid: { value: 14 }, refunds: { value: 9 } });
  const first = await run();
  assert.equal(first.notify, true);
  assert.equal(first.done, undefined);
  assert.equal(first.raise[0].id, `sb:guardrail:${g.id}:small-business:refunds:2026-12-14..2026-12-20`);
  assert.match(first.raise[0].title, /vượt trần: 9 \(giới hạn 5\)/);
  const again = await run();
  assert.equal(again.notify, false, 'woken once per period');
  assert.equal(again.raise[0].id, first.raise[0].id);
});

test('quiet skips: no address, no product, a number the board lacks', async () => {
  const w = world({ now: NOW });
  const out = await w.tool('goals_checkin', {}, { project: 'shop' });
  assert.deepEqual([out.skipped, out.reason_code, out.notify], [true, 'optional_setting', false]);
  assert.equal(await w.code('goals_checkin', {}), 'needs_product');
  const { run } = await setup({ visits: { value: 100 } });
  const missing = await run();
  assert.deepEqual([missing.skipped, missing.reason_code], [true, 'metric_not_in_board']);
});

test('a ref of another product is not this board\'s', async () => {
  const { w, run } = await setup({ paid: { value: 3 } });
  const other = (await w.tool('goal_propose', { level: 'cycle', title: 'Other', project: 'shop', metric: { ref: 'blog:paid', good: 'up' }, guardrails: [{ ref: 'shop:refunds', good: 'down', limit: 5 }] })).goal;
  await w.tool('goal_approve', { id: other.id }, PERSON);
  const out = await run({ dry_run: true });
  assert.deepEqual(out.skipped.find(s => s.goal === other.id), { goal: other.id, why: 'not_scoreboard_ref' });
  assert.equal(out.checked[0].dry_run, true);
});
