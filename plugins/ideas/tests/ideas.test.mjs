// Run: node --test plugins/ideas/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BRIEF, DAY, PAGE, PERSON, world } from './world.mjs';

const no = code => err => err.code === code;
const paid = { id: 'quote', ref: 'PAY-1', amount: 99000, currency: 'VND', what: 'Một mẫu báo giá, thấy trong sao kê' };

test('three ideas are on trial, a fourth waits for a place', async () => {
  const w = world();
  for (const id of ['aa', 'bb', 'cc']) await w.add(id, { state: 'trying' });
  await assert.rejects(w.add('dd', { state: 'trying' }), no('too_many'));
  await w.call('idea', { id: 'aa', state: 'dropped', learned: 'Không ai hỏi giá.' });
  await w.add('dd', { state: 'trying' });
  const b = await w.call('board');
  assert.deepEqual([b.trying.length, b.may_start, b.dropped[0].learned], [3, 0, 'Không ai hỏi giá.']);
});

test('a Soot sets the limits once, within the bounds, and never raises them', async () => {
  const w = world();
  await assert.rejects(w.add('aa', { state: 'trying', days: 31 }), no('invalid_request'));
  await assert.rejects(w.add('aa', { state: 'trying', tokens: 3_000_001 }), no('invalid_request'));
  await w.add('aa', { state: 'trying', days: 5 });
  await assert.rejects(w.call('idea', { id: 'aa', tokens: 3_000_000 }), no('limits_fixed'));
  await assert.rejects(w.call('idea', { id: 'aa', state: 'trying', days: 30 }), no('limits_fixed'));
  await assert.rejects(w.call('press', { id: 'aa', op: 'more' }), no('person_required'));
  await assert.rejects(w.call('press', { id: 'aa', op: 'more' }, { ...PAGE, viewer: { kind: 'member' } }), no('person_required'));
});

test('the last day stops an idea, and the person gives it more', async () => {
  const w = world();
  await w.add('aa', { state: 'trying', days: 2 });
  w.now += 2 * DAY;
  assert.equal((await w.call('board')).trying[0].must_stop, 'time');
  assert.equal((await w.call('step', { id: 'aa', did: 'Hỏi thêm 3 người', next: 'Hỏi tiếp' })).must_stop, 'time');
  await w.call('press', { id: 'aa', op: 'more' }, PAGE);
  const [i] = (await w.call('board')).trying;
  assert.deepEqual([i.must_stop, i.days_left, i.token_limit], [undefined, 7, 3_000_000]);
});

test('the steps of one run share what it took, and the share outlives the record of runs', async () => {
  const w = world();
  await w.add('aa', { state: 'trying', tokens: 1_000_000 }); await w.add('bb', { state: 'trying' });
  for (const id of ['aa', 'bb']) await w.call('step', { id, did: 'Đọc 14 bài', next: 'Dựng trang' });
  w.ran(1_200_000); w.ran(9_000_000, { soot: 'someone-else' });
  assert.deepEqual((await w.call('board')).trying.map(i => i.tokens_used), [600_000, 600_000]);
  w.now += DAY;
  await w.call('step', { id: 'aa', did: 'Dựng trang', next: 'Đưa link' });
  w.runs = []; w.now += 1000;
  assert.equal((await w.call('board')).trying.find(i => i.id === 'aa').tokens_used, 600_000);
  w.now += 1000; w.ran(500_000); w.runs[0].started = new Date(w.now - 120_000).toISOString(); w.runs[0].duration_ms = 300_000; w.runs[0].state = 'running';
  const aa = (await w.call('board')).trying.find(i => i.id === 'aa');
  assert.deepEqual([aa.tokens_used, aa.must_stop], [1_100_000, 'tokens']);
});

test('runs that cannot be read are said, and stop nothing', async () => {
  const w = world();
  await w.add('aa', { state: 'trying' }); await w.call('step', { id: 'aa', did: 'Đọc', next: 'Hỏi' });
  w.runs = null;
  const b = await w.call('board');
  assert.deepEqual([b.tokens_known, b.trying[0].must_stop], [false, undefined]);
});

test('money is written once, after a person saw it, and makes the idea sold', async () => {
  const w = world();
  await w.add('quote', { state: 'trying' });
  await assert.rejects(w.call('sale', paid), no('person_required'));
  assert.equal((await w.call('sale', paid, PERSON)).state, 'sold');
  assert.equal((await w.call('sale', paid, PERSON)).reason_code, 'kept_already');
  const b = await w.call('board');
  assert.deepEqual([b.sold[0].sales, b.sold[0].paid, b.may_start], [1, [{ currency: 'VND', amount: 99000 }], 3]);
});

test('only a sold idea with its handover written is handed over, by the person, and it can be opened again', async () => {
  const w = world();
  await w.add('quote', { state: 'trying' });
  await assert.rejects(w.call('handover', { id: 'quote', ...BRIEF }), no('no_sale'));
  await assert.rejects(w.call('press', { id: 'quote', op: 'hand' }, PAGE), no('changed'));
  await w.call('sale', paid, PERSON);
  await assert.rejects(w.call('press', { id: 'quote', op: 'hand' }, PAGE), no('no_brief'));
  await w.call('handover', { id: 'quote', ...BRIEF });
  await assert.rejects(w.call('press', { id: 'quote', op: 'hand' }), no('person_required'));
  for (let i = 0; i < 2; i++) assert.deepEqual((await w.call('press', { id: 'quote', op: 'hand' }, PAGE)).brief, BRIEF);
  assert.equal((await w.call('board')).handed.length, 1);
  await assert.rejects(w.call('idea', { id: 'quote', name: 'Khác' }), no('closed'));
});

test('no customer is named in the ledger, and a link is a public one', async () => {
  const w = world();
  await assert.rejects(w.add('aa', { why: 'Chị Lan, lan@example.com, muốn mua' }), no('personal_data'));
  await assert.rejects(w.add('aa', { why: 'Gọi 0912 345 678 đã hỏi giá' }), no('personal_data'));
  await assert.rejects(w.add('aa', { url: 'http://localhost:3000' }), no('invalid_request'));
  await w.add('aa', { why: 'Đọc 14 bài ngày 2026-12-30, giá 1.200.000 đ, 9 người hỏi.' });
});
