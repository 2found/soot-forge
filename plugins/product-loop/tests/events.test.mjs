// The server's half alone: a yes is a row and starts nothing, and the events of the machine that builds are folded once,
// in order, and never move what a person closed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { server, ITEM, DAY, PAGE } from './world.mjs';

const T1 = 'bs-tkt00001', T2 = 'bs-tkt00002', A1 = '2026-11-09T02:00:00Z';
const OTHER = { ...ITEM.product, title: 'Gợi ý đọc tiếp theo thể loại' };

test('server: a product Go records an approved handoff with requirement, product and target outcome, and writes and spawns nothing', async () => {
  const s = await server();
  const out = await s.go();
  assert.equal(out.handoff.state, 'approved');
  const h = s.w.rows('handoffs')[0];
  assert.equal(h.state, 'approved');
  assert.deepEqual([h.product, h.target_outcome, h.opportunity, h.repo], ['shop', 'support_handoffs', s.ref, null]);
  assert.match(h.requirement, new RegExp(`^# REQ-${s.ref}: Hoàn tiền tự động`));
  assert.match(h.requirement, /approved by the owner at/);
  assert.equal(s.w.rows('decisions').filter(d => d.decision === 'go').length, 1);
});

test('handoff_events_apply folds in order, each event once, treats released as final, skips strangers and replays safely', async () => {
  const s = await server();
  await s.go();
  const ev = (state, extra = {}) => s.w.store.insert('handoff_events', { handoff: s.ref, state, ticket: T1, at: new Date(s.w.now).toISOString(), ...extra });
  await ev('started');
  await ev('progress', { note: 'Đang dựng và tự kiểm (review, QA).' });
  await s.w.store.insert('handoff_events', { handoff: 'OP-FFFFFFFF', state: 'started' });
  await s.w.store.insert('handoff_events', { handoff: s.ref, state: 'exploded' });
  await s.w.store.insert('handoff_events', { handoff: s.ref, state: 'started', product: 'someone-else' });
  const first = await s.w.call('handoff_events_apply');
  assert.deepEqual(first.changed.map(c => c.state), ['spawned', 'building']);
  assert.deepEqual(first.skipped.map(x => x.why).sort(), ['bad_state', 'other_product', 'unknown_handoff']);
  assert.equal(first.notify, false);
  const h = () => s.w.rows('handoffs')[0];
  assert.deepEqual([h().detail, h().ticket], ['Đang dựng và tự kiểm (review, QA).', T1]);
  // A replay (the events at the cursor are read again) changes nothing.
  assert.equal((await s.w.call('handoff_events_apply')).done, true);
  assert.equal(h().state, 'building');
  // What an older build wrote for a team that broke still reads as a stopped build, with one card.
  await ev('failed', { note: 'release_failed p1' });
  const failed = await s.w.call('handoff_events_apply');
  assert.deepEqual([h().state, h().detail], ['blocked', 'Phiên dựng báo lỗi: release_failed p1']);
  assert.deepEqual(failed.raise.map(c => c.id), [`sb:blocked:${s.ref}`]);
  // An event of the bbs:team days (it names a team) folds the same.
  await ev('started', { team_id: 'loop-x' });
  await s.w.call('handoff_events_apply');
  assert.equal(h().state, 'spawned', 'a session started again');
  s.w.now += DAY;
  await ev('shipped');
  const shipped = await s.w.call('handoff_events_apply');
  assert.deepEqual([shipped.changed[0].state, shipped.notify, shipped.outcomes.length], ['released', true, 1]);
  assert.equal(h().released_at, new Date(s.w.now).toISOString());
  await ev('progress');
  await ev('shipped');
  assert.equal((await s.w.call('handoff_events_apply')).done, true, 'released is final');
  assert.equal(h().state, 'released');
  assert.equal(s.w.rows('topics').filter(t => t.kind === 'launch').length, 1);
});

test('events never move a handoff that is with a person, released or dropped', async () => {
  const s = await server({}, [ITEM.product, OTHER, { ...ITEM.product, title: 'Nhắc nạp lại khi ví gần hết' }]);
  const [task, released, dropped] = s.refs;
  for (const ref of s.refs) await s.go(ref);
  const row = ref => s.w.rows('handoffs').find(h => h.opportunity === ref);
  const act = (op, ref) => s.w.call('overview_action', { op, id: ref}, PAGE);
  await act('to_person', task);
  await act('to_person', released);
  await act('task_done', released);
  await s.w.store.insert('handoff_events', { handoff: dropped, state: 'dropped', ticket: T1 });
  await s.w.call('handoff_events_apply');
  assert.deepEqual(s.refs.map(r => row(r).state), ['task', 'released', 'dropped']);
  const stamp = row(released).released_at;
  for (const ref of s.refs) for (const state of ['started', 'progress', 'asking', 'stopped', 'handover', 'shipped', 'dropped']) await s.w.store.insert('handoff_events', { handoff: ref, state, ticket: T2, asked: A1, note: 'x' });
  const out = await s.w.call('handoff_events_apply');
  assert.deepEqual(out, { done: true });
  assert.deepEqual(s.refs.map(r => [row(r).state, row(r).ticket]), [['task', null], ['released', null], ['dropped', T1]]);
  assert.equal(row(released).released_at, stamp);
  assert.equal(s.w.rows('topics').filter(t => t.kind === 'launch').length, 0, 'a shipped event for a closed handoff records nothing');
});
