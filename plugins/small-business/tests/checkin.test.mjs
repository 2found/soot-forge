// goals_checkin: the product's scoreboard (contract version 1) into its active goals, once per period; a
// breached guardrail wakes the team once per period and is no card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world, PERSON, page } from './fake-store.mjs';

const NOW = Date.parse('2026-12-21T02:00:00Z'); // Monday 09:00 ICT: the window is 2026-12-14..2026-12-20.
function board(metrics, seen = []) {
  return async (url, opts) => {
    seen.push({ url, key: opts.headers['X-API-Key'] });
    const u = new URL(url);
    return new Response(JSON.stringify({ version: 1, range: { from: u.searchParams.get('from'), to: u.searchParams.get('to') }, metrics }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
}
/** The chain of scoreboard-weekly: read the address into the stored board, then check in from it. */
const step = async (w, input = {}, project = 'shop') => {
  const sync = await w.tool('scoreboard_sync', { for_digest: true }, { project });
  assert.deepEqual([sync.done, sync.skipped], [undefined, undefined], 'the first step never ends the chain');
  return w.tool('goals_checkin', input, { project });
};
const setup = async (metrics, { seen, project = 'shop' } = {}) => {
  const w = world({ now: NOW, settings: { SCOREBOARD_URL: 'https://shop.example/admin/scoreboard' }, env: { SCOREBOARD_KEY: 'k-test' }, fetchImpl: board(metrics, seen) });
  const g = (await w.tool('goal_propose', { level: 'cycle', title: 'Paying', project, start: '2026-12-01', metric: { ref: 'shop:paid', good: 'up', baseline: 10, target: 20 }, guardrails: [{ ref: 'small-business:refunds', good: 'down', limit: 5 }] })).goal;
  await w.tool('goal_approve', { id: g.id }, PERSON);
  return { w, g, run: (input = {}) => step(w, input, project) };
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

test('a breached guardrail wakes the team once per period, and asks the owner nothing', async () => {
  const { g, run } = await setup({ paid: { value: 14 }, refunds: { value: 9 } });
  const first = await run();
  assert.equal(first.notify, true);
  assert.equal(first.done, undefined);
  assert.deepEqual(first.guardrails, [{ goal: g.id, ref: 'small-business:refunds', value: 9, limit: 5, breached: true }]);
  assert.equal(first.raise, undefined);
  assert.deepEqual(first.settle, [`sb:guardrail:${g.id}:small-business:refunds`], 'a card of an older version closes');
  const again = await run();
  assert.equal(again.notify, false, 'woken once per period');
});

test('quiet skips: no goal, no numbers, a number the board lacks, a board that is too old', async () => {
  const w = world({ now: NOW });
  const none = await step(w);
  assert.deepEqual([none.done, none.checked, none.notify], [true, [], false], 'no goal: nothing to do');
  const g = (await w.tool('goal_propose', { level: 'cycle', title: 'Paying', project: 'shop', metric: { ref: 'shop:paid', good: 'up' }, guardrails: [{ ref: 'shop:refunds', good: 'down', limit: 5 }] })).goal;
  await w.tool('goal_approve', { id: g.id }, PERSON);
  const blank = await step(w);
  assert.deepEqual([blank.skipped, blank.reason_code, blank.notify], [true, 'no_numbers_for_product', false]);
  const { run, w: live } = await setup({ visits: { value: 100 } });
  const missing = await run();
  assert.deepEqual([missing.skipped, missing.reason_code], [true, 'metric_not_in_board']);
  await live.tool('metrics_record', { product: 'shop', period: { from: '2026-12-14', to: '2026-12-20' }, metrics: [{ key: 'paid', value: 3 }] });
  live.now += 30 * 86_400_000;
  assert.equal((await live.tool('goals_checkin', {}, { project: 'shop' })).reason_code, 'board_stale', 'an old number is never this week\'s check-in');
});

test('the older ref spelling company-loop:<key> reads the goal\'s own product, like small-business:<key>', async () => {
  const { w } = await setup({ paid: { value: 14 }, refunds: { value: 2 }, visits: { value: 90 } });
  const live = await w.store.insert('goals', { level: 'cycle', status: 'active', project: 'shop', title: 'Từ trước', metric_ref: 'company-loop:visits', good: 'up', baseline: 50, target: 100, guardrails: [{ ref: 'company-loop:refunds', good: 'down', limit: 1 }], starts: '2026-12-01', ends: '2027-01-11', revision: 1 });
  const out = await step(w);
  assert.deepEqual(out.checked.find(c => c.goal === live), { goal: live, ref: 'company-loop:visits', value: 90, period: '2026-12-14..2026-12-20' });
  assert.ok(out.guardrails.some(r => r.goal === live && r.ref === 'company-loop:refunds' && r.breached));
  const view = await w.tool('overview_view', { project: 'shop' }, page);
  assert.deepEqual(view.products[0].goals.find(x => x.id === live).key, 'visits');
});

test('a ref of another product is not this board\'s', async () => {
  const { w, run } = await setup({ paid: { value: 3 } });
  const other = (await w.tool('goal_propose', { level: 'cycle', title: 'Other', project: 'shop', metric: { ref: 'blog:paid', good: 'up' }, guardrails: [{ ref: 'shop:refunds', good: 'down', limit: 5 }] })).goal;
  await w.tool('goal_approve', { id: other.id }, PERSON);
  const out = await run({ dry_run: true });
  assert.deepEqual((out.skipped_goals ?? out.skipped).find(s => s.goal === other.id), { goal: other.id, why: 'not_scoreboard_ref' });
  assert.equal(out.checked[0].dry_run, true);
});

test('board_read: the last 7 full days by default, a chosen period, read only, key only in the header', async () => {
  const seen = [];
  const metrics = { revenue_vnd: { label: 'Doanh thu', unit: 'vnd', value: 5200000, previous: 4800000 }, payers: { value: 41, previous: 38, good: 'up' }, 'Bad Key': { value: 1 } };
  const w = world({ now: NOW, settings: { SCOREBOARD_URL: 'https://shop.example/admin/scoreboard' }, env: { SCOREBOARD_KEY: 'k-test' }, fetchImpl: board(metrics, seen) });
  const out = await w.tool('board_read', {}, { project: 'shop' });
  assert.equal(out.available, true);
  assert.deepEqual([out.from, out.to, out.source], ['2026-12-14', '2026-12-20', 'scoreboard']);
  assert.deepEqual(out.metrics.revenue_vnd, { value: 5200000, previous: 4800000, label: 'Doanh thu', unit: 'vnd' });
  assert.deepEqual(Object.keys(out.metrics).sort(), ['payers', 'revenue_vnd']);
  assert.equal(seen[0].key, 'k-test');
  assert.ok(!JSON.stringify(out).includes('k-test'));
  const month = await w.tool('board_read', { from: '2026-11-01', to: '2026-11-30' }, { project: 'shop' });
  assert.deepEqual([month.from, month.to, month.stale], ['2026-11-01', '2026-11-30', true]);
  assert.equal(seen[1].url, 'https://shop.example/admin/scoreboard?from=2026-11-01&to=2026-11-30');
  assert.equal(await w.code('board_read', { from: '2026-11-30', to: '2026-11-01' }, { project: 'shop' }), 'invalid_request');
  assert.equal(await w.code('board_read', { from: '2026-01-01', to: '2026-12-01' }, { project: 'shop' }), 'invalid_request');
  assert.equal(await w.code('board_read', { from: '2026-02-30', to: '2026-03-01' }, { project: 'shop' }), 'invalid_request');
  assert.equal(await w.code('board_read', {}, {}), 'needs_product');
  assert.deepEqual(Object.values(w.store.data).flat(), [], 'nothing written');
});

test('board_read: no address is a quiet "not available"; a refused key says so', async () => {
  const none = world({ now: NOW });
  const out = await none.tool('board_read', {}, { project: 'shop' });
  assert.deepEqual([out.available, out.reason_code], [false, 'optional_setting']);
  const refused = world({ now: NOW, settings: { SCOREBOARD_URL: 'https://shop.example/admin/scoreboard' }, fetchImpl: async () => new Response('{}', { status: 403 }) });
  const no = await refused.tool('board_read', {}, { project: 'shop' });
  assert.deepEqual([no.available, no.reason_code], [false, 'board_forbidden']);
});

test('a goal whose last day the numbers cover is closed with its score, and the page keeps it as just ended', async () => {
  const w = world({ now: NOW, settings: { SCOREBOARD_URL: 'https://shop.example/admin/scoreboard' }, env: { SCOREBOARD_KEY: 'k-test' }, fetchImpl: board({ paid: { value: 16 }, visits: { value: 90 } }) });
  const goal = async (title, end, ref = 'shop:paid') => {
    const g = (await w.tool('goal_propose', { level: 'cycle', title, project: 'shop', start: '2026-11-01', end, metric: { ref, good: 'up', baseline: 10, target: 20 }, guardrails: [{ ref: 'shop:refunds', good: 'down', limit: 5 }] })).goal;
    await w.tool('goal_approve', { id: g.id }, PERSON);
    return g.id;
  };
  const over = await goal('Kỳ cũ', '2026-12-20'), open = await goal('Kỳ này', '2027-01-31'), apart = await goal('Không ở bảng', '2026-12-20', 'other:paid');
  const dry = await step(w, { dry_run: true });
  assert.equal(dry.closed, undefined);
  assert.equal((await w.tool('goal_get', { id: over })).goal.status, 'active', 'a dry run closes nothing');
  const out = await step(w);
  assert.deepEqual(out.closed, [{ goal: over, title: 'Kỳ cũ', value: 16, score: 0.6 }]);
  assert.equal(out.notify, false, 'a goal that ended on time wakes nobody');
  const status = async id => (await w.tool('goal_get', { id })).goal;
  assert.deepEqual([(await status(over)).status, (await status(over)).score], ['done', 0.6]);
  assert.equal((await status(open)).status, 'active');
  assert.equal((await status(apart)).status, 'active', 'a goal no scoreboard measures waits for a person');
  const shown = (await w.tool('overview_view', { project: 'shop' }, page)).products.find(p => p.id === 'shop');
  assert.ok(!shown.goals.some(g => g.id === over));
  assert.deepEqual(shown.ended.map(g => [g.title, g.value, g.target, g.score, g.end]), [['Kỳ cũ', 16, 20, 0.6, '2026-12-20']]);
  const packet = await w.tool('signals', {}, { project: 'shop' });
  assert.match(JSON.stringify(packet), /"ended":\[\{"t":"Kỳ cũ","v":16,"to":20,"s":0\.6\}\]/);
});

test('a goal waits for the numbers of its last day before it is closed', async () => {
  const w = world({ now: NOW, settings: { SCOREBOARD_URL: 'https://shop.example/admin/scoreboard' }, env: { SCOREBOARD_KEY: 'k-test' }, fetchImpl: board({ paid: { value: 16 } }) });
  const g = (await w.tool('goal_propose', { level: 'cycle', title: 'Hết hôm nay', project: 'shop', start: '2026-11-01', end: '2026-12-21', metric: { ref: 'shop:paid', good: 'up', baseline: 10, target: 20 }, guardrails: [{ ref: 'shop:refunds', good: 'down', limit: 5 }] })).goal;
  await w.tool('goal_approve', { id: g.id }, PERSON);
  assert.equal((await step(w)).closed, undefined);
  w.now += 86_400_000; // Tuesday: the day is past, the stored week still ends on the 20th.
  assert.equal((await w.tool('goals_checkin', {}, { project: 'shop' })).closed, undefined);
  w.now += 6 * 86_400_000;
  assert.equal((await step(w)).closed.length, 1);
});
