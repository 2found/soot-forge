// Items that need a person are worded from the host's codes, in the binding's
// language.
import assert from 'node:assert/strict';
import test from 'node:test';
import {wordItem, wordToast} from '../core/words.mjs';

const vi = {binding: {}};
const en = {binding: {language: 'en'}};
const attention = a => ({kind: 'attention', attention: {item: 'att_1', urgent: true, choices: [], ...a}});

test('Vietnamese words, item by item', () => {
  const cases = [
    [{kind: 'approval', subject: 'Gửi email', actor: 'Soot CSKH', preview: 'to: a@b'}, '**Cần bạn duyệt:** Gửi email\nSoot CSKH đang chờ.\n\nto: a@b'],
    [{kind: 'unknown_outcome', subject: 'Nạp tiền'}, '**Chưa rõ kết quả:** Nạp tiền. Cần kiểm tra trước khi thử lại.'],
    [{kind: 'question', subject: 'Màu nào?'}, '**Câu hỏi:** Màu nào?'],
    [{kind: 'decision', subject: 'Hoàn tiền?', actor: 'Soot CSKH'}, '**Cần quyết định (Soot CSKH):** Hoàn tiền?'],
    [{kind: 'handoff', subject: 'Khách giận', stage: 'waiting_human'}, '**Cần bạn tiếp nhận:** Khách giận'],
    [{kind: 'handoff', subject: 'Khách giận', stage: 'blocked', actor: 'Bot'}, '**Cần xử lý (Bot):** Khách giận'],
    [{kind: 'improve_proposal', subject: 'Đề xuất A', why: 'Vì B'}, '**Đề xuất A**\nVì B'],
  ];
  for (const [a, want] of cases) assert.equal(wordItem(attention(a), vi).text, want, a.kind);
  const choices = [{action: 'approve', token: 'tok00001'}, {action: 'open_nest_option', value: 'Sửa'}, {action: 'answer', value: 'Màu đỏ'}, {action: 'future_code', value: 'Khác'}];
  const worded = wordItem(attention({kind: 'question', subject: 's', choices}), vi).attention.choices.map(c => c.label);
  assert.deepEqual(worded, ['Duyệt và chạy', '→ Sửa trong ứng dụng', 'Màu đỏ', 'Khác']);
});

test('English words; an item without a subject; settled items', () => {
  assert.equal(wordItem(attention({kind: 'question', subject: ''}), en).text, '**Question:** A task is waiting for you');
  assert.equal(wordItem(attention({kind: 'grant', subject: 'Gmail'}), en).text, '**Needs your permission:** Gmail');
  assert.equal(wordItem(attention({kind: 'approval', subject: 'Send', actor: 'Ops', choices: [{action: 'approve'}]}), en).attention.choices[0].label, 'Approve and run');
  const settled = resolved => ({kind: 'attention_resolved', resolved: {item: 'a', by: 'channel', kind: 'approval', title: 'Gửi email', edit: [], ...resolved}});
  assert.equal(wordItem(settled({action: 'approve', name: 'Lan'}), vi).text, 'Đã xử lý · Duyệt và chạy (Lan)\nGửi email');
  assert.equal(wordItem(settled({action: 'approve', name: 'Lan'}), en).text, 'Handled · Approve and run (Lan)\nGửi email');
  assert.equal(wordItem(settled({kind: 'question', action: 'answer', value: 'Zalo'}), vi).text, 'Đã trả lời · Zalo\nGửi email');
  assert.equal(wordItem(settled({by: 'nest'}), vi).text, 'Đã xử lý trong ứng dụng\nGửi email');
  assert.equal(wordItem(settled({by: 'nest', action: 'approve'}), en).text, 'Handled · Approve and run (in the app)\nGửi email');
  const notice = {kind: 'notice', text: 'host', notice: {reason: 'dm_pointer'}};
  assert.equal(wordItem(notice, vi), notice, 'a sentence of the host is posted as it is');
});

test('what a presser is told: the applied action, the refusal code, or nothing', () => {
  assert.equal(wordToast(200, {result: 'applied', action: 'approve', actor: 'Soot CSKH'}, vi), 'Đã duyệt. Soot CSKH chạy tiếp.');
  assert.equal(wordToast(200, {result: 'applied', action: 'choose', value: 'Hoàn tiền'}, en), 'Chose: Hoàn tiền.');
  assert.equal(wordToast(403, {code: 'not_allowed', reason: 'not_asker'}, en), 'Only the person who asked can answer this.');
  assert.equal(wordToast(409, {code: 'already_resolved', resolution: {by: 'nest', action: 'approve'}}, vi), 'Đã được xử lý trong ứng dụng: Duyệt và chạy.');
  assert.equal(wordToast(409, {code: 'already_resolved', resolution: {by: 'channel', action: 'answer', value: 'Zalo'}}, vi), 'Mục này đã được xử lý: Zalo.');
  assert.equal(wordToast(403, {code: 'blocked'}, vi), null);
});
