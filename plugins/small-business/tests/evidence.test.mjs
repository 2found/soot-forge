// The same problem again is new evidence on the opportunity already there, and the same search phrase is one topic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world, ITEM, DAY, PAGE } from './loop-world.mjs';
import { samePhrase } from '../tools/lib/topics.mjs';

const put = async w => { await w.call('digest_save', { opportunities: [ITEM.product] }); return w.rows('opportunities')[0].ref; };

test('more_evidence: a put-off opportunity comes back when its signals doubled, a smaller rise only updates it', async () => {
  const w = world();
  const ref = await put(w); // 5 signals
  await w.call('overview_action', { op: 'later', id: ref }, PAGE);
  const small = await w.call('digest_save', { opportunities: [], more_evidence: [{ ref, evidence_refs: ['feedback:bug'], signal_count: 7 }] });
  assert.deepEqual(small.updated.map(u => [u.state, u.signal_count, u.reopened]), [['later', 7, undefined]]);
  assert.deepEqual(w.rows('opportunities')[0].evidence_refs, ['feedback:bug', 'reason:refund', 'gap:hoan-tien']);
  const big = await w.call('digest_save', { opportunities: [], more_evidence: [{ ref, evidence_refs: ['feedback:bug'], signal_count: 14 }] });
  assert.deepEqual(big.updated.map(u => [u.state, u.signal_count, u.reopened]), [['proposed', 14, true]]);
  assert.equal(big.waiting, 1);
  assert.equal(w.rows('opportunities').length, 1);
});

test('more_evidence non-happy: unknown, dropped, repeated or of another product, and nothing at all, change nothing', async () => {
  const w = world();
  const ref = await put(w);
  const e = { ref, evidence_refs: ['x'], signal_count: 9 };
  const refused = (input, re) => assert.rejects(w.call('digest_save', input), x => x.code === 'invalid_request' && re.test(x.message));
  await refused({ opportunities: [], more_evidence: [e, { ...e, ref: 'OP-00000000' }] }, /không có cơ hội/);
  await refused({ opportunities: [], more_evidence: [e, e] }, /lặp lại/);
  await refused({ opportunities: [], more_evidence: [e], product: 'beta' }, /thuộc sản phẩm shop/);
  await refused({ opportunities: [] }, /1–5/);
  assert.equal(w.rows('opportunities')[0].signal_count, 5);
  await w.call('overview_action', { op: 'drop', id: ref }, PAGE);
  await refused({ opportunities: [], more_evidence: [e] }, /đã bỏ/);
});

test('a content item whose phrase a topic already covers is skipped; another product, another phrase or an old topic is not', async () => {
  const w = world();
  const item = (title, query, product = 'shop') => ({ ...ITEM.content, title, query, product });
  await w.call('digest_save', { opportunities: [item('Một', 'cách dịch truyện tiếng Trung sang tiếng Việt')] });
  const out = await w.call('digest_save', { opportunities: [item('Hai', 'cách dịch truyện Trung sang tiếng Việt'), item('Bài ba', 'giá dịch truyện theo chương'), item('Bốn', 'cách dịch truyện tiếng Trung sang tiếng Việt', 'beta')] });
  assert.deepEqual(out.skipped.map(s => [s.title, s.why]), [['Hai', 'đã có chủ đề "cách dịch truyện tiếng Trung sang tiếng Việt"']]);
  assert.deepEqual(out.saved.map(s => s.title), ['Bài ba', 'Bốn']);
  w.now += 200 * DAY;
  assert.equal((await w.call('digest_save', { opportunities: [item('Năm', 'cách dịch truyện Trung sang tiếng Việt')] })).saved.length, 1);
});

test('samePhrase compares words, not order, accents or case', () => {
  assert.ok(samePhrase('Cách đọc truyện Trung khi không biết tiếng', 'cách đọc truyện tiếng Trung khi không biết tiếng'));
  assert.ok(!samePhrase('app nghe truyện audio', 'app đọc truyện chữ'));
  assert.ok(!samePhrase('', ''));
});

test('a shipped fix with no search phrase makes no launch post', async () => {
  const w = world();
  const { query, ...fix } = ITEM.product;
  await w.call('digest_save', { opportunities: [fix] });
  const ref = w.rows('opportunities')[0].ref;
  await w.call('overview_action', { op: 'go', id: ref }, PAGE);
  const out = await w.call('overview_action', { op: 'task_done', id: ref }, PAGE);
  assert.ok(out);
  assert.equal(w.rows('topics').length, 0);
});
