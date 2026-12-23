// paceOf at its edges: the dates first, then the target, then the straight line with a tenth of the way as slack.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paceOf, byState } from '../tools/lib/pace.mjs';

const goal = (metric, dates = {}) => ({ start: '2026-12-01', end: '2026-12-21', metric: { good: 'up', baseline: 0, target: 100, ...metric }, ...dates });
const state = (g, value, today = '2026-12-11') => paceOf(g, value, today).state;

test('behind only when worse than the line by more than 10% of the way, in either direction', () => {
  // Half of the time is gone: 50 is expected, 40 is the last value on track.
  assert.deepEqual([40, 39.9, 50, 99.9].map(v => state(goal(), v)), ['on_track', 'behind', 'on_track', 'on_track']);
  const down = goal({ good: 'down', baseline: 100, target: 0 });
  assert.deepEqual([60, 60.1, 50].map(v => state(down, v)), ['on_track', 'behind', 'on_track']);
  assert.equal(state(goal({ baseline: 0.1, target: 0.3 }), 0.18), 'on_track', 'a decimal exactly on the edge');
  assert.equal(state(goal(), -20), 'behind', 'worse than where it began');
});

test('the first day asks for nothing yet; the last day still counts', () => {
  assert.deepEqual([state(goal(), 0, '2026-12-01'), state(goal(), 0, '2026-11-30')], ['on_track', 'upcoming']);
  assert.deepEqual([state(goal(), 89, '2026-12-21'), state(goal(), 90, '2026-12-21'), state(goal(), 100, '2026-12-22')], ['behind', 'on_track', 'ended']);
  assert.deepEqual([paceOf(goal(), 5, '2026-12-21').days_left, paceOf(goal(), 5, '2026-12-25').days_left], [0, 0]);
});

test('reached at the target or past it, before the end; an ended goal says how far it came', () => {
  assert.deepEqual([state(goal(), 100), state(goal(), 140), state(goal({ good: 'down', baseline: 9, target: 3 }), 2)], ['reached', 'reached', 'reached']);
  assert.deepEqual(paceOf(goal(), 70, '2027-01-01'), { state: 'ended', progress: 0.7, days_left: 0 });
  assert.equal(paceOf(goal(), 140, '2026-12-11').progress, 1);
  assert.equal(paceOf(goal(), -20, '2026-12-11').progress, 0);
});

test('what is not known is unknown, never a guess', () => {
  assert.deepEqual(paceOf(goal(), null, '2026-12-11'), { state: 'unknown', progress: null, days_left: 10 });
  assert.equal(state(goal({ baseline: undefined }), 40), 'unknown');
  assert.equal(state(goal({ baseline: undefined }), 120), 'reached', 'the target alone is enough to say it is met');
  assert.equal(state(goal({ target: undefined }), 40), 'unknown');
  assert.equal(state(goal({}, { end: '' }), 40), 'unknown');
  assert.equal(state({ start: '', end: '', metric: null }, null), 'unknown');
  assert.equal(state(goal({ baseline: 100 }), 90), 'behind', 'a goal to hold a number: below it is behind');
});

test('goals read behind, on track, reached, unknown, upcoming, ended, the nearest end first', () => {
  const list = [['ended', 'a'], ['unknown', 'a'], ['behind', '2027-02-01'], ['behind', '2027-01-01'], ['upcoming', 'a'], ['reached', 'a'], ['on_track', 'a']].map(([s, end]) => ({ state: s, end }));
  assert.deepEqual(list.sort(byState).map(g => g.state), ['behind', 'behind', 'on_track', 'reached', 'unknown', 'upcoming', 'ended']);
  assert.equal(list[0].end, '2027-01-01');
});
