// overview_view and overview_action over seeded tables: the page's contract, its fixture, order, size and who may act.
// UPDATE_FIXTURE=1 node --test tests/overview.test.mjs rewrites tests/fixtures/overview.json from the code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { world, ITEM, DAY, PAGE } from './loop-world.mjs';
import { seed, NOW } from './overview-seed.mjs';
import { MAX_BYTES, STAGES, SOURCE_ERRORS, VERDICTS, WAITING_ORDER } from '../tools/lib/overview.mjs';
import { STATE_ORDER } from '../tools/lib/pace.mjs';

// A plain script of the page (no module of this repo): run it with a `module` of our own.
const script = { exports: {} };
new Function('module', readFileSync(new URL('../page/words.js', import.meta.url), 'utf8'))(script);
const words = script.exports;
const FIXTURE = new URL('fixtures/overview.json', import.meta.url);
const all = w => w.call('overview_view', { history: true }, PAGE);
const of = (v, kind) => v.waiting.filter(x => x.kind === kind);

test('the page fixture is what the code answers over the seeded tables', async () => {
  const view = JSON.parse(JSON.stringify(await all(await seed())));
  if (process.env.UPDATE_FIXTURE) writeFileSync(FIXTURE, `${JSON.stringify(view, null, 2)}\n`);
  assert.deepEqual(view, JSON.parse(readFileSync(FIXTURE, 'utf8')));
});

test('the seed shows every waiting kind, goal state, stage and verdict, and each code has its word on the page', async () => {
  const v = await all(await seed());
  assert.deepEqual([...new Set(v.waiting.map(x => x.kind))], WAITING_ORDER, 'in the order a person answers');
  assert.deepEqual([...new Set(v.goals.map(g => g.state))].sort(), [...STATE_ORDER].sort());
  assert.deepEqual([...new Set(v.running.map(x => x.stage))].sort(), [...STAGES].sort());
  assert.deepEqual([...new Set(v.results.items.map(x => x.verdict))].sort(), [...VERDICTS].sort());
  for (const s of STATE_ORDER) assert.ok(words.GOAL[s], s);
  for (const s of STAGES) assert.ok(words.STAGE[s], s);
  for (const s of VERDICTS) assert.ok(words.VERDICT[s], s);
  for (const s of SOURCE_ERRORS) assert.ok(words.SOURCE[s], s);
  for (const s of ['goal', 'numbers']) assert.ok(words.ASK[s], s);
  for (const s of ['go', 'later', 'drop']) assert.ok(words.DECISION[s], s);
  for (const s of ['direction', 'cycle']) assert.ok(words.LEVEL[s], s);
  for (const s of ['goal_cap', 'goal_direction_exists', 'goal_guardrail_required', 'stale', 'forbidden']) assert.ok(words.REFUSED[s], s);
});

test('a question: the owner\'s words apart from the raw text; raw agent text alone gives no question', async () => {
  const [said, raw] = of(await all(await seed()), 'question');
  assert.equal(said.text, 'Khách được đổi cỡ miễn phí mấy lần cho một đơn? Đề xuất: một lần.');
  assert.match(said.raw, /ExchangePolicy/);
  assert.equal(raw.text, null);
  assert.match(raw.raw, /Confirm the spec/);
});

test('goals: behind first, guardrails with their limit, no invented number', async () => {
  const shoe = await all(await seed());
  assert.deepEqual(shoe.goals.map(g => g.state), ['behind', 'on_track', 'reached', 'unknown', 'upcoming', 'ended']);
  assert.deepEqual(shoe.goals[0].guardrails.map(r => [r.label, r.value, r.breached]), [['Tỉ lệ hoàn hàng', 3.2, true], ['Doanh thu', 48_600_000, false]]);
  assert.deepEqual([shoe.goals[3].value, shoe.goals[3].progress], [null, null]);
  assert.equal(shoe.direction.title, 'Khách mua đôi thứ hai trong ba tháng');
  assert.ok(!shoe.numbers.some(n => shoe.goals.some(g => g.key === n.key)), 'a number shown as a goal is not shown twice');
  assert.deepEqual([shoe.period, shoe.stale, shoe.has_source, shoe.source_error], [{ from: '2026-12-14', to: '2026-12-20' }, false, true, null]);
});

test('an address that refuses its key and numbers over a week old are both said, with the last numbers kept', async () => {
  const w = world();
  w.now = NOW;
  await w.store.insert('state', { key: 'sync', value: { at: new Date(NOW).toISOString(), ok: false, code: 'forbidden' } });
  await w.call('metrics_record', { period: { from: '2026-11-30', to: '2026-12-06' }, metrics: [{ key: 'revenue_vnd', value: 12_400_000 }] });
  const v = await all(w);
  assert.deepEqual([v.source_error, v.stale, v.numbers.map(n => n.value)], ['forbidden', true, [12_400_000]]);
});

test('history: only the newest decision of a put-off or dropped opportunity can be taken back', async () => {
  const w = await seed(), v = await all(w);
  assert.deepEqual(v.history.filter(h => h.reopen).map(h => [h.title, h.decision]), [['Bán thêm tất và lót giày', 'later'], ['Tư vấn cỡ giày qua video', 'drop']]);
  assert.ok(v.history.some(h => h.title === 'Tư vấn cỡ giày qua video' && h.decision === 'later' && !h.reopen));
  assert.equal((await w.call('overview_view', {}, PAGE)).history, undefined, 'read only when asked');
  const { id } = v.history.find(h => h.reopen);
  await w.call('overview_action', { op: 'reopen', id }, PAGE);
  const after = await all(w);
  assert.ok(of(after, 'opportunity').some(o => o.id === id));
  assert.ok(!after.history.some(h => h.id === id && h.reopen));
});

test('a member reads the page and cannot act; a Soot is refused every action', async () => {
  const w = await seed(), member = { ...PAGE, viewer: { kind: 'member', id: 'm-1' } };
  assert.equal((await w.call('overview_view', {}, member)).can_act, false);
  const id = of(await all(w), 'opportunity')[0].id, before = JSON.stringify(w.store.data);
  for (const op of ['go', 'later', 'drop', 'reopen', 'answer', 'shipped', 'task_done', 'to_person', 'retry_build', 'goal_approve', 'goal_done', 'goal_drop', 'sync']) {
    for (const ctx of [member, {}, { soot: 'lead' }]) await assert.rejects(w.call('overview_action', { op, id }, ctx), e => e.code === 'forbidden', op);
  }
  assert.equal(JSON.stringify(w.store.data), before, 'nothing written');
});

test('a draft goal is read in the person\'s words: its unit, and the name the assistant gave a safety limit', async () => {
  const w = world();
  await w.call('goal_propose', { level: 'cycle', title: '30 đơn mỗi tuần', metric: { ref: 'small-business:orders', baseline: 12, target: 30, unit: 'đơn' }, guardrails: [{ ref: 'small-business:refund_rate', good: 'down', limit: 3, unit: '%', label: 'tỉ lệ hoàn tiền' }], start: '2026-12-31' });
  const draft = of(await all(w), 'goal_draft')[0];
  assert.deepEqual([draft.unit, draft.guardrails[0].label], ['đơn', 'tỉ lệ hoàn tiền']);
});

test('the page approves and closes goals; a stale revision is refused', async () => {
  const w = await seed(), act = input => w.call('overview_action', input, PAGE), draft = of(await all(w), 'goal_draft')[0];
  await assert.rejects(act({ op: 'goal_approve', id: draft.id, revision: draft.revision }), e => e.code === 'goal_cap', 'the seed runs more than three at once');
  w.args = ['MAX_ACTIVE_GOALS=9'];
  await assert.rejects(act({ op: 'goal_approve', id: draft.id, revision: draft.revision + 1 }), e => e.code === 'stale');
  assert.equal((await act({ op: 'goal_approve', id: draft.id, revision: draft.revision })).goal.status, 'active');
  assert.equal(of(await all(w), 'goal_draft').length, 0);
  await act({ op: 'goal_drop', id: draft.id, revision: draft.revision + 1 });
  assert.ok(!(await all(w)).goals.some(g => g.id === draft.id));
});

test('a build moves through the page: answered, shipped, given to a person', async () => {
  const w = await seed(), act = input => w.call('overview_action', input, PAGE);
  const v = await all(w), release = of(v, 'release')[0], task = of(v, 'task')[0], [theirs] = of(v, 'question').filter(q => q.in_needs), [question] = of(v, 'question').filter(q => !q.in_needs);
  await assert.rejects(act({ op: 'answer', id: theirs.id, action: 'approve' }), /Cần bạn/);
  await act({ op: 'answer', id: question.id, action: 'approve' });
  await act({ op: 'shipped', id: release.id });
  await act({ op: 'task_done', id: task.id });
  const after = await all(w), stage = id => after.running.find(r => r.id === id)?.stage;
  assert.deepEqual([stage(question.id), stage(release.id), stage(task.id)], ['answered', 'measuring', 'measuring']);
  assert.ok(![release.id, task.id, question.id].some(id => after.waiting.some(x => x.id === id)));
});

test('an empty team answers an empty page, never an error', async () => {
  const v = await world().call('overview_view', {}, PAGE);
  assert.deepEqual([v.period, v.has_source, v.direction, v.goals, v.ended, v.numbers, v.waiting, v.running, v.results], [null, false, null, [], [], [], [], [], { hits: 0, measured: 0, next_check_at: null, items: [] }]);
});

test('a live-sized business stays under 40 KB with its history: every item kept, long texts shortened', async () => {
  const w = world();
  w.now = NOW;
  const long = 'Khách nhắn nhiều lần vì không tìm thấy chỗ đổi cỡ, cửa hàng phải trả lời tay và mất đơn. ';
  for (let i = 0; i < 52; i++) {
    const ref = `OP-${String(i).padStart(8, '0')}`, state = i < 12 ? 'proposed' : ['go', 'later', 'drop'][i % 3];
    await w.store.insert('opportunities', { ...ITEM.product, query: undefined, ref, title: `Cơ hội số ${i}: ${long.slice(0, 80)}`, summary: long.repeat(4), pain: long.repeat(2), state });
    if (i >= 12) await w.store.insert('decisions', { at: new Date(NOW - i * 3_600_000).toISOString(), stage: 'gate', opportunity_ref: ref, decision: state, by: 'person', note: long, target_outcome: 'signups', expected_delta: 5, check_after_days: 30 });
    if (state === 'go') await w.store.insert('handoffs', { opportunity: ref, state: ['asking', 'blocked', 'delivered', 'building', 'task'][i % 5], detail: long.repeat(8), note: long.repeat(4), requirement: long.repeat(40) });
  }
  for (let i = 0; i < 13; i++) await w.store.insert('goals', { level: 'cycle', status: i % 4 ? 'active' : 'draft', title: `Mục tiêu ${i} ${long.slice(0, 60)}`, why: long.repeat(3), metric_ref: 'small-business:signups', good: 'up', baseline: 1, target: 9, starts: '2026-12-01', ends: '2027-01-11', guardrails: [{ ref: 'small-business:refunds', good: 'down', limit: 5 }], revision: 1 });
  for (let i = 0; i < 21; i++) await w.store.insert('topics', { query: `chủ đề ${i}`, kind: 'content', state: i % 2 ? 'queued' : 'written' });
  const v = await w.call('overview_view', { history: true }, PAGE);
  assert.ok(Buffer.byteLength(JSON.stringify(v)) < MAX_BYTES, `${Buffer.byteLength(JSON.stringify(v))} bytes`);
  assert.deepEqual([of(v, 'opportunity').length, of(v, 'goal_draft').length, v.goals.length, v.history.length], [12, 4, 9, 40]);
  assert.ok(!JSON.stringify(v).includes(long.repeat(20)), 'the requirement never travels to the page');
});

test('the page sends only ops the tool takes, and has buttons and words for every waiting kind', () => {
  const app = readFileSync(new URL('../page/app.js', import.meta.url), 'utf8');
  const tool = readFileSync(new URL('../tools/lib/overview-action.mjs', import.meta.url), 'utf8');
  const taken = new Set([...tool.matchAll(/^ {2}(?:async )?([a-z_]+)(?:\(|:|,$)/gm)].map(m => m[1]));
  const sent = new Set([...app.matchAll(/\bop: '([a-z_]+)'/g)].map(m => m[1]));
  assert.ok(sent.size >= 10, 'the page acts');
  for (const op of sent) assert.ok(taken.has(op), op);
  assert.ok(!/el\('form'|'submit'/.test(app), 'the frame of a mini app blocks a form submit: a button must send');
  for (const kind of WAITING_ORDER) assert.ok(app.includes(`case '${kind}':`), kind);
});

test('asking to reword a goal: the owner\'s words for the team\'s talk, the id only in the data', () => {
  const ask = words.REVISE('Thêm 20 khách mới', 'GL-00000001', 'đích 15 thôi');
  assert.equal(ask.text, 'Sửa mục tiêu “Thêm 20 khách mới”: đích 15 thôi');
  assert.equal(ask.data.goal, 'GL-00000001');
  assert.match(ask.data.instruction, /\(GL-00000001\): đích 15 thôi\nGiữ nguyên phần còn lại/);
});

test('decisions carry their verdict: hit, waiting for the release, then waiting for its check day', async () => {
  const w = world();
  await w.call('metrics_record', { metrics: [{ key: 'signups', value: 1 }] });
  const at = new Date(w.now - 10 * DAY).toISOString(), view = () => w.call('overview_view', { history: true }, PAGE);
  const released = day => w.store.update('handoffs', [{ column: 'opportunity', op: 'eq', value: 'OP-00000002' }], { released_at: new Date(day).toISOString() });
  await w.store.insert('opportunities', { ref: 'OP-00000001', title: 'Trúng', kind: 'content', state: 'go' });
  await w.store.insert('opportunities', { ref: 'OP-00000002', title: 'Chờ phát hành', kind: 'product', state: 'go' });
  await w.store.insert('decisions', { at, opportunity_ref: 'OP-00000001', decision: 'go', by: 'soot', expected_delta: 10, actual_delta: 6, check_after_days: 7, reviewed_at: at });
  await w.store.insert('decisions', { at, opportunity_ref: 'OP-00000002', decision: 'go', by: 'person', expected_delta: 10, check_after_days: 30 });
  await w.store.insert('handoffs', { opportunity: 'OP-00000002', state: 'building' });
  const before = await view();
  assert.deepEqual(before.history.map(x => [x.id, x.verdict]), [['OP-00000002', null], ['OP-00000001', 'hit']]);
  assert.deepEqual(before.results.items.map(x => [x.id, x.verdict, x.expected, x.actual]), [['OP-00000001', 'hit', 10, 6]]);
  assert.deepEqual([before.results.hits, before.results.measured, before.results.next_check_at], [1, 1, null], 'an unreleased build has no measuring day');
  assert.deepEqual(before.running.map(r => [r.id, r.stage]), [['OP-00000002', 'building']]);
  await released(w.now);
  assert.deepEqual((await view()).running.map(r => [r.id, r.stage, r.check_at]), [['OP-00000002', 'measuring', new Date(w.now + 30 * DAY).toISOString()]]);
  await released(w.now - 40 * DAY);
  const late = await view();
  assert.deepEqual([late.running.length, late.results.next_check_at], [1, null], 'a day that has passed is never the next measuring day');
});
