// headline: the business in one line for the team's row on the app's first page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world, PAGE, DAY, T0 } from './loop-world.mjs';

const day = at => new Date(at).toISOString().slice(0, 10);
const WEEK = { period_from: day(T0 - 7 * DAY), period_to: day(T0 - DAY) };
const goal = (title, ref, baseline, target, more = {}) => ({ title, level: 'cycle', status: 'active', starts: day(T0 - 14 * DAY), ends: day(T0 + 14 * DAY), metric_ref: `small-business:${ref}`, good: 'up', baseline, target, revision: 1, ...more });
async function shop({ metrics, period = WEEK, goals = [] }) {
  const w = world();
  if (metrics) await w.store.insert('scoreboard', { ...period, metrics, key: 'week', fetched_at: new Date(T0).toISOString() });
  for (const g of goals) await w.store.insert('goals', g);
  return w.call('headline', {}, PAGE);
}
const money = (value, previous) => ({ revenue_vnd: { value, previous }, signups: { value: 50, previous: 40 } });

test('the leading number with its change, then the goals that are behind', async () => {
  const slow = goal('Doanh thu', 'revenue_vnd', 14e6, 20e6), fine = goal('Đăng ký', 'signups', 10, 60);
  assert.deepEqual(await shop({ metrics: money(11_530_000, 14_200_000), goals: [slow, fine] }), { line: { vi: 'Doanh thu tuần qua 11,5 triệu ₫, giảm 19% · 1/2 mục tiêu đang chậm' }, tone: 'warn' });
  assert.equal((await shop({ metrics: money(11_530_000, 14_200_000), goals: [slow, { ...slow, title: 'B' }] })).line.vi, 'Doanh thu tuần qua 11,5 triệu ₫, giảm 19% · cả 2 mục tiêu đang chậm');
  assert.deepEqual(await shop({ metrics: money(19_000, 0) }), { line: { vi: 'Doanh thu tuần qua 19.000 ₫' } });
});

test('nothing to say is no line; a goal that has not begun is not counted; numbers that stopped say so', async () => {
  assert.deepEqual(await shop({}), { line: null });
  assert.deepEqual(await shop({ goals: [goal('Sau', 'revenue_vnd', 0, 5, { starts: day(T0 + DAY) })] }), { line: null });
  const old = { period_from: day(T0 - 20 * DAY), period_to: day(T0 - 14 * DAY) };
  assert.deepEqual(await shop({ metrics: money(5, 4), period: old }), { line: { vi: 'Số dừng ở ngày 26/10' }, tone: 'warn' });
});
