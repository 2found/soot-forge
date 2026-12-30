// The owner's side of a build, with no machine in sight: what a machine reported (rows of handoff_events) becomes cards and
// states on the page, and what the owner says waits on the handoff row. The other side, and the two together, are
// product-loop's tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world, ITEM, PAGE } from './loop-world.mjs';

const T1 = 'bs-tkt00001';
async function ready(items = [ITEM.product]) {
  const w = world();
  await w.call('digest_save', { opportunities: items });
  const refs = w.rows('opportunities').map(o => o.ref), h = (ref = refs[0]) => w.rows('handoffs').find(x => x.opportunity === ref);
  const page = (op, extra = {}, ref = refs[0]) => w.call('overview_action', { op, id: ref, ...extra }, PAGE);
  /** One event of the machine that builds, then the fold. */
  const told = async (state, more = {}, ref = refs[0]) => {
    await w.store.insert('handoff_events', { handoff: ref, state, product: 'shop', ticket: T1, at: new Date(w.now).toISOString(), ...more });
    return w.call('handoff_events_apply');
  };
  return { w, ref: refs[0], refs, h, page, told, view: () => w.call('overview_view', {}, PAGE) };
}

test('walk: Go, a question, its answer, a second one, built, released by the owner, measured once', async () => {
  const p = await ready(), { ref } = p;
  assert.equal((await p.view()).waiting[0].can_build, false, 'no machine has reported here yet');
  assert.equal((await p.page('go')).handoff.state, 'approved');
  assert.deepEqual((await p.told('started')).changed, [{ ref, state: 'spawned' }]);
  const A = '2026-11-09T02:00:00Z';
  const asked = await p.told('asking', { asked: A, note: 'Hỏi chủ: Khách trả một phần đơn thì có hoàn tiền một phần không? Chi tiết: Confirm the spec: /t/requirement.md.' });
  assert.deepEqual([asked.raise.map(c => c.id), asked.notify, asked.wake], [[`sb:ask:${ref}:${A}`], false, false]);
  assert.deepEqual((await p.view()).waiting.map(x => [x.kind, x.text]), [['question', 'Khách trả một phần đơn thì có hoàn tiền một phần không?']]);
  await assert.rejects(p.page('answer', { action: 'redirect' }), /Góp ý cần nói rõ/);
  assert.equal((await p.page('answer', { action: 'redirect', note: ' Chỉ hoàn toàn bộ ' })).handoff.state, 'answered');
  assert.deepEqual([p.h().answer, p.h().answer_note, p.h().answer_for], ['redirect', 'Chỉ hoàn toàn bộ', A]);
  await assert.rejects(p.page('answer', { action: 'approve' }), /Không có câu hỏi nào/);
  assert.deepEqual((await p.w.call('handoff_events_apply')).settle, [`sb:ask:${ref}`]);
  await p.told('progress', { note: 'Đang dựng.' });
  const built = await p.told('handover');
  assert.deepEqual([built.raise[0].id, built.outcomes], [`sb:handover:${ref}`, undefined], 'built is not shipped');
  assert.match(built.raise[0].why, /Đã phát hành[^]*ticket bs-tkt00001/);
  await p.page('shipped');
  const out = await p.w.call('handoff_events_apply');
  assert.deepEqual([out.changed, out.outcomes, out.settle, out.notify], [[{ ref, state: 'released' }], [{ id: 'requirement_shipped', count: 1, ref: `req:${ref}` }], [`sb:handover:${ref}`], true]);
  assert.equal(p.w.rows('topics').filter(t => t.kind === 'launch').length, 1);
  assert.deepEqual(await p.w.call('handoff_events_apply'), { done: true });
  await assert.rejects(p.page('shipped'), /Không có bản dựng/);
});

test('a stopped build is one card; Thử lại sends it back with its ticket, Tôi tự làm gives it to a person whom no event moves', async () => {
  const p = await ready(), { ref } = p;
  await p.page('go');
  assert.deepEqual((await p.told('stopped')).raise.map(c => c.id), [`sb:blocked:${ref}`]);
  await assert.rejects(p.page('answer', { action: 'approve' }), /Không có câu hỏi nào/);
  assert.equal((await p.page('retry_build')).handoff.state, 'approved');
  assert.equal(p.h().ticket, T1, 'the next try continues the same ticket');
  await assert.rejects((await p.told('started'), p.page('to_person')), /Không có bản dựng nào đang dừng/);
  await p.told('stopped');
  assert.match((await p.page('to_person')).handoff.note, /còn nằm chưa commit trong kho mã trên máy dựng \(ticket bs-tkt00001\)/);
  await p.told('shipped');
  assert.equal(p.h().state, 'task');
  await p.page('task_done');
  assert.equal(p.h().state, 'released');
});

test('the factory: its question is shown here and answered in Cần bạn, with no second card; stopped says why, and what it left is in its room', async () => {
  const p = await ready(), ticket = 'task:t-1', asked = 'needs:t-1:q';
  await p.page('go');
  await p.told('started', { ticket });
  assert.equal((await p.told('asking', { ticket, asked, note: 'Hỏi chủ: Hoàn tới mức nào?' })).raise, undefined);
  assert.deepEqual((await p.view()).waiting.map(x => [x.kind, x.in_needs, x.text]), [['question', true, 'Hoàn tới mức nào?']]);
  await assert.rejects(p.page('answer', { action: 'approve' }), /trả lời ở Cần bạn/);
  assert.equal(p.h().state, 'asking');
  const why = (await p.told('stopped', { ticket, note: 'Máy dựng thiếu đội xưởng.' })).raise[0].why;
  assert.match(why, /^Máy dựng thiếu đội xưởng\.[^]*việc t-1 ở đội xưởng/);
  assert.match((await p.page('to_person')).handoff.note, /Phần đội xưởng đã làm còn ở việc đó/);
});

test('Go: giao người làm is a task from the start, and can go back to Soot', async () => {
  const p = await ready();
  const out = await p.page('go', { build: 'person' });
  assert.equal(out.handoff.state, 'task');
  assert.match(out.handoff.note, /Bạn chọn giao việc này cho người/);
  assert.deepEqual((await p.view()).waiting.map(x => x.kind), ['task']);
  assert.equal((await p.page('retry_build')).handoff.state, 'approved');
});

test('a build started here by an older version (its handoff has a repo) is still answered, shipped and measured', async () => {
  const p = await ready(), { ref } = p;
  await p.page('go');
  await p.w.store.update('handoffs', p.h().id, { state: 'asking', repo: '/src/shop', ticket: T1, asked: 'x', detail: 'Câu hỏi' });
  assert.deepEqual((await p.w.call('handoff_events_apply')).raise.map(c => c.id), [`sb:ask:${ref}:x`]);
  assert.equal((await p.page('answer', { action: 'approve' })).handoff.state, 'answered');
  await p.page('shipped');
  assert.equal((await p.w.call('handoff_events_apply')).outcomes[0].id, 'requirement_shipped');
});

test('only the owner\'s tap on the page decides: a model call is refused', async () => {
  const p = await ready();
  for (const op of ['go', 'answer', 'shipped', 'retry_build']) await assert.rejects(p.w.call('overview_action', { op, id: p.ref }), e => e.code === 'forbidden');
  assert.equal(p.w.rows('handoffs').length, 0);
});
