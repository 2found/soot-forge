// The two pages run over the plugin's own tools: what a person reads after a press, and that nothing is a dead end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world, page as CTX } from './fake-store.mjs';
import { open } from './page-dom.mjs';

const script = { exports: {} };
new Function('module', readFileSync(new URL('../business/values.js', import.meta.url), 'utf8'))(script);
const values = script.exports;
const overview = (w, more) => open('page', { view: args => w.tool('overview_view', args, CTX), act: i => w.tool('overview_action', i, CTX), ...more });
const profile = (w, more) => open('business', { view: () => w.tool('business_view', {}, CTX), act: i => w.tool('business_action', i, CTX), ...more });
const REF = 'OP-00000001';
const opp = (w, state = 'proposed', ref = REF) => w.store.insert('opportunities', { ref, kind: 'product', title: 'Đổi cỡ giày', state, evidence_refs: ['x'], signal_count: 1, est_effort: 'M', est_value: 'high', confidence: 0.5, target_outcome: 'signups', expected_delta: 5, check_after_days: 30 });
const goal = (w, title, more) => w.store.insert('goals', { title, level: 'cycle', status: 'active', revision: 1, metric_ref: 'small-business:signups', good: 'up', guardrails: [{ ref: 'small-business:refunds', good: 'down', limit: 1 }], starts: '2027-01-04', ends: '2027-02-14', ...more });
const DIRECTION = { level: 'direction', guardrails: [], starts: null, ends: null };
async function chosen(state, more = {}) {
  const w = world();
  await w.store.insert('handoff_events', { handoff: 'OP-0000000F', state: 'started', at: new Date(w.now).toISOString() });
  await opp(w); await w.tool('overview_action', { op: 'go', id: REF }, CTX);
  await w.store.update('handoffs', [{ column: 'opportunity', op: 'eq', value: REF }], { state, ...more });
  await w.tool('handoff_events_apply');
  return w;
}

test('money, days and people are read as people type them; what is not certain is refused, never guessed', () => {
  for (const [typed, want] of [['15 triệu', 15e6], ['15tr', 15e6], ['15tr5', 15.5e6], ['1,5 tỷ', 1.5e9], ['12.5 triệu đồng', 12.5e6], ['20,000,000', 2e7], ['20.000.000', 2e7], ['20 000 000 đ', 2e7], ['15000000', 15e6], ['500 nghìn', 5e5], ['0', 0], ['', null]]) assert.deepEqual(values.money(typed), { value: want }, typed);
  for (const typed of ['15', '15.000', '20.000,000', '1.500 triệu', '15-20 triệu', 'khoảng 15 triệu', '15 triệu rưỡi', '-5 triệu', '2.000.00', 'mười lăm triệu', 'đ']) assert.ok(values.money(typed).error, typed);
  for (const [typed, want] of [['10', 10], ['mùng 10', 10], ['Ngày mùng 5', 5], ['ngày 25 hàng tháng', 25], ['', null]]) assert.deepEqual(values.payday(typed), { value: want }, typed);
  for (const typed of ['45', '0', 'cuối tháng', '10/1', '5 và 20', '5.5']) assert.ok(values.payday(typed).error, typed);
  assert.deepEqual([values.staff('3 người'), values.staff('')], [{ value: 3 }, { value: null }]);
  for (const typed of ['3-5', 'vài', '900']) assert.ok(values.staff(typed).error, typed);
});

test('Hồ sơ: what a save or a refusal said stays, and a refused value stays in its field', async () => {
  const PAYROLL = 'Quỹ lương tháng (đ, bạn nói)', PAYDAY = 'Ngày trả lương (trong tháng)', w = world(), row = () => w.store.data.business[0];
  await w.tool('business_save', { patch: { name: 'Tiệm', what: 'giày', payday: 5, payroll_monthly: 9e6 } });
  const p = await profile(w, { old: true });
  const type = async (field, text) => { if (!p.input()) await p.press('Sửa', field); p.input().value = text; await p.press('Lưu'); };
  await type(PAYROLL, 'khoảng 15');
  assert.match(p.text('state'), /Chưa rõ là bao nhiêu tiền/);
  assert.equal(row().payroll_monthly, 9e6);
  await p.reload();
  assert.match(p.text('state'), /Chưa rõ là bao nhiêu tiền/, 'the live re-read does not wipe it');
  await type(PAYROLL, '15 triệu');
  assert.deepEqual([p.text('state'), row().payroll_monthly], ['Đã lưu.', 15e6]);
  await type(PAYDAY, 'cuối tháng');
  assert.equal(row().payday, 5, 'never erased by words');
  await p.press('Thôi');
  await type('Tên', 'Tiệm 0912345678');
  assert.match(p.text('state'), /^Hồ sơ không giữ số CCCD/);
  assert.equal(p.input().value, 'Tiệm 0912345678');
  await p.press('Thôi');
  await type('Bán gì', '');
  assert.deepEqual([p.text('state'), row().what], ['Đã lưu.', null]);
});

test('a refusal is said in the page\'s words, in an app of before and in one that hands over the code', async () => {
  for (const old of [true, false]) {
    const w = world();
    for (const n of [1, 2, 3]) await goal(w, `Mục tiêu ${n}`);
    await goal(w, 'Nháp', { status: 'draft' });
    const p = await overview(w, { old });
    await p.press('Duyệt');
    assert.match(p.text('state'), /^Đã đủ số mục tiêu/, `old ${old}`);
    // One that has not begun takes a place too, so it can be dropped here.
    assert.deepEqual(p.buttons('goals').filter(b => b === 'Bỏ').length, 3);
    assert.ok(!p.buttons('goals').includes('Xong mục tiêu này'));
  }
});

test('an approved direction is closed on the page, and then the next one can be approved', async () => {
  const w = world();
  const first = await goal(w, 'Hướng cũ', DIRECTION), next = await goal(w, 'Hướng mới', { ...DIRECTION, status: 'draft' });
  const p = await overview(w, { old: true }), status = id => w.store.data.goals.find(g => g.id === id).status;
  await p.press('Duyệt');
  assert.match(p.text('state'), /đóng hướng đi cũ trước/);
  await p.press('Xong hướng đi này');
  await p.press('Duyệt');
  assert.deepEqual([status(first), status(next)], ['done', 'active']);
});

test('chosen work nobody is doing can be given up: built, stopped or with a person; kept in the log and opened again', async () => {
  for (const state of ['delivered', 'blocked', 'task']) {
    const w = await chosen(state), p = await overview(w), h = () => w.store.data.handoffs[0];
    await p.press('Thôi không làm');
    assert.match(p.text('state'), /^Đã thôi việc này/, state);
    assert.deepEqual([p.text('waiting'), h().state, h().released_at, w.store.data.opportunities[0].state], ['', 'dropped', null, 'drop'], state);
    assert.deepEqual(w.store.data.decisions.map(d => d.decision), ['go', 'drop']);
    const settled = (await w.tool('handoff_events_apply')).settle;
    assert.deepEqual(settled, { delivered: [`sb:handover:${REF}`], blocked: [`sb:blocked:${REF}`] }[state], 'its card in Cần bạn goes too');
    assert.deepEqual(await w.tool('handoff_events_apply'), { done: true });
    w.now += 60 * 86_400_000;
    assert.equal((await w.tool('review')).waiting, 0, 'nothing waits to measure it');
    const v = await w.tool('overview_view', { history: true }, CTX);
    assert.deepEqual([v.results.items, v.running, v.history.map(x => [x.decision, x.reopen])], [[], [], [['drop', true], ['go', false]]]);
    await p.press('Xem mọi việc đã quyết'); await p.press('Mở lại'); await p.press('Làm');
    assert.deepEqual([w.store.data.opportunities[0].state, h().state, h().answer], ['go', 'approved', null], state);
  }
});

test('work being done or already out is not given up from under anyone', async () => {
  for (const [state, more] of [['building', {}], ['released', { released_at: '2026-12-20T00:00:00Z' }], ['delivered', { released_at: '2026-12-20T00:00:00Z' }]]) {
    const w = world(); await opp(w, 'go'); await w.store.insert('handoffs', { opportunity: REF, state, ...more });
    assert.equal(await w.code('overview_action', { op: 'drop', id: REF }, CTX), 'invalid_request', state);
    assert.equal(w.store.data.handoffs[0].state, state);
  }
});

test('a press cut off half way is finished by the next one', async () => {
  const w = await chosen('delivered');
  await w.store.update('opportunities', w.store.data.opportunities[0].id, { state: 'drop' });
  await w.tool('overview_action', { op: 'drop', id: REF }, CTX);
  assert.equal(w.store.data.handoffs[0].state, 'dropped');
});

test('a build waiting to go out has the link to see it, only when it is a web address', async () => {
  const p = await overview(await chosen('delivered', { url: 'https://example.com/xem-thu' }));
  await p.press('Xem bản dựng');
  assert.deepEqual(p.links, ['https://example.com/xem-thu']);
  assert.ok(!(await overview(await chosen('delivered', { url: '/tmp/x' }))).buttons('waiting').includes('Xem bản dựng'));
});

test('the only opportunity, dropped, can be opened again; a save is never told as failed because the list was not read', async () => {
  const w = world(); await opp(w); await opp(w, 'proposed', 'OP-00000002');
  let deaf = false;
  const p = await overview(w, { view: args => { if (deaf && args.history) throw Object.assign(new Error('busy'), { code: 'busy' }); return w.tool('overview_view', args, CTX); } });
  await p.press('Bỏ');
  await p.press('Xem mọi việc đã quyết');
  deaf = true;
  await p.press('Để sau');
  assert.deepEqual([p.text('state'), p.text('waiting')], ['Đã để sau.', '']);
  deaf = false;
  await p.press('Xem mọi việc đã quyết');
  assert.equal(p.buttons('history').filter(b => b === 'Mở lại').length, 2);
});
