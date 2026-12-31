// The map of how the product runs: what a Soot may save, what the page makes of it beside the team's live repeats, and
// what the owner reads and presses. The shop here is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world, team, page as CTX } from './fake-store.mjs';
import { open } from './page-dom.mjs';

const load = name => { const m = { exports: {} }; new Function('module', readFileSync(new URL(`../flow/${name}.js`, import.meta.url), 'utf8'))(m); return m.exports; };
const words = load('words'), model = load('model');

const lan = { kind: 'soot', id: 'lan', name: 'Lan' }, me = { kind: 'person' };
const STAGES = [{ id: 'co-hang', name: 'Có hàng' }, { id: 'ban', name: 'Bán', about: 'Khách hỏi tới khi nhận hàng.' }];
const order = { id: 'don-hang', stage: 'ban', name: 'Khách đặt một đôi giày', start: { kind: 'customer', text: 'Nhắn cỡ và mẫu' },
  steps: [{ who: lan, do: 'Kiểm còn hàng, báo giá', repeats: ['t-orders'] }, { who: me, do: 'Duyệt đơn giảm giá', when: 'chỉ khi quá 10%' }], end: { text: 'Đơn được gửi đi', where: ['Zalo'] }, gap: 'Đơn hủy chưa ai ghi lại.' };
const stock = { id: 'nhap-hang', stage: 'co-hang', name: 'Nhập thêm hàng', start: { kind: 'clock', text: 'Sáng thứ Hai', repeats: ['t-stock'] }, steps: [{ who: lan, do: 'Đếm hàng sắp hết' }], end: { text: 'Kho đủ cỡ' }, next: ['don-hang'] };
const MAP = { title: 'Tiệm giày vận hành thế nào', stages: STAGES, loop: 'Mẫu bán chạy quyết định lần nhập sau', flows: [order, stock] };
const copy = v => structuredClone(v);
const drawn = async (map = MAP) => { const w = world(); await w.tool('flow_save', copy(map), team('growth')); return w; };
const refuses = (run, code, about) => assert.rejects(run, e => { assert.equal(e.code, code, e.message); if (about) assert.match(e.message, about); return true; });

test('a map is saved in stage order and read back; nothing is there before', async () => {
  const w = world();
  assert.deepEqual(await w.tool('flow_get'), { exists: false, revision: 0, at: null, by: null, map: null });
  const out = await w.tool('flow_save', copy(MAP), team('growth'));
  assert.deepEqual([out.revision, out.stages, out.flows, out.flows_with_a_person, out.gaps], [1, 2, 2, 1, 1]);
  const got = await w.tool('flow_get');
  assert.deepEqual(got.map.flows, [stock, order]);
  assert.equal(got.map.loop, MAP.loop);
});

test('a save changes only what it names, and a flow taken away takes the arrows to it', async () => {
  const w = await drawn();
  await w.tool('flow_save', { flows: [{ ...copy(stock), name: 'Nhập hàng mỗi tuần' }] }, team('growth'));
  let map = (await w.tool('flow_get')).map;
  assert.deepEqual(map.flows.map(f => f.name), ['Nhập hàng mỗi tuần', order.name]);
  assert.equal(map.title, MAP.title);
  await w.tool('flow_save', { remove: ['don-hang'] }, team('growth'));
  map = (await w.tool('flow_get')).map;
  assert.deepEqual(map.flows.map(f => [f.id, f.next]), [['nhap-hang', undefined]]);
});

test('what does not hold together is refused by the name of the field, and nothing is saved', async () => {
  const w = world(), save = change => { const m = copy(MAP); change(m); return w.tool('flow_save', m, team('growth')); };
  await refuses(() => save(m => { m.flows[0].stage = 'kho'; }), 'invalid_request', /don-hang\.stage.*co-hang, ban/);
  await refuses(() => save(m => { m.flows[1].next = ['mat']; }), 'invalid_request', /nhap-hang\.next/);
  await refuses(() => save(m => { m.flows[1].next = ['nhap-hang']; }), 'invalid_request', /next/);
  await refuses(() => save(m => { m.flows[0].steps[0].owner = 'Lan'; }), 'invalid_request', /steps\[0\]\.owner: unknown field/);
  await refuses(() => save(m => { delete m.flows[0].steps[0].who.id; }), 'invalid_request', /who\.id/);
  await refuses(() => save(m => { m.flows[0].steps = []; }), 'invalid_request', /steps/);
  await refuses(() => save(m => { m.flows[0].name = 'x'.repeat(61); }), 'invalid_request', /61 characters, at most 60/);
  await refuses(() => save(m => { m.flows.push(copy(m.flows[0])); }), 'invalid_request', /twice/);
  await refuses(() => save(m => { delete m.stages; }), 'invalid_request', /stages/);
  await refuses(() => w.tool('flow_save', { remove: ['la'] }, team('growth')), 'invalid_request');
  assert.equal((await w.tool('flow_get')).exists, false);
});

test('a phone number in the words is refused; the long id of a repeat is not one', async () => {
  const w = world(), m = copy(MAP);
  m.flows[0].steps[0].repeats = ['0912345678901234'];
  await w.tool('flow_save', m, team('growth'));
  await refuses(() => w.tool('flow_save', { flows: [{ ...copy(order), gap: 'Gọi 0912345678 khi đơn hủy' }] }, team('growth')), 'personal_data');
});

test('two writers: the one who read an older map is refused', async () => {
  const w = await drawn();
  await w.tool('flow_save', { title: 'Một', expect_revision: 1 }, team('growth'));
  await refuses(() => w.tool('flow_save', { title: 'Hai', expect_revision: 1 }, team('growth')), 'stale');
  assert.equal((await w.tool('flow_get')).map.title, 'Một');
});

test('the person puts an earlier map back as a new one; a Soot cannot press for them; twenty are kept', async () => {
  const w = await drawn();
  await w.tool('flow_save', { title: 'Bản hai' }, team('growth'));
  await refuses(() => w.tool('flow_action', { op: 'restore', revision: 1 }, team('growth')), 'forbidden');
  await refuses(() => w.tool('flow_action', { op: 'restore', revision: 9 }, CTX), 'not_found');
  const back = await w.tool('flow_action', { op: 'restore', revision: 1, expect_revision: 2 }, CTX);
  assert.deepEqual([back.revision, back.map.title, back.by], [3, MAP.title, 'person']);
  for (let i = 0; i < 22; i++) await w.tool('flow_save', { title: `Bản ${i}` }, team('growth'));
  const view = await w.tool('flow_view', {}, CTX);
  assert.deepEqual([view.revision, view.history.length, view.history[0].revision], [25, 20, 24]);
});

test('a rhythm is said in plain words, and one that is not plain is never guessed', () => {
  for (const [r, said] of [[{ cron: '*/10 * * * *' }, 'Mỗi 10 phút'], [{ cron: '7,37 * * * *' }, '2 lần mỗi giờ'], [{ cron: '20 * * * *' }, 'Mỗi giờ'], [{ cron: '40 */2 * * *' }, 'Mỗi 2 giờ'], [{ cron: '15 7-23/4 * * *' }, 'Mỗi 4 giờ, 7–23 giờ'],
    [{ cron: '10 8,14,20 * * *' }, 'Mỗi ngày, 08:10, 14:10, 20:10'], [{ cron: '0 10 * * 1,3,5' }, 'Thứ Hai, Tư, Sáu, 10:00'], [{ cron: '0 6 * * 0' }, 'Chủ Nhật, 06:00'], [{ cron: '0 9 1 * *' }, 'Ngày 1 mỗi tháng, 09:00'],
    [{ every: '24h', at: '06:45' }, 'Mỗi ngày, 06:45'], [{ every: '168h' }, 'Mỗi tuần'], [{ every: '90m' }, 'Mỗi 90 phút'], [{ cron: '0 9 1-7 * 1' }, 'Theo lịch riêng'], [{ cron: '0 9 * 6 *' }, 'Theo lịch riêng'], [{ cron: 'mỗi sáng' }, 'Theo lịch riêng'], [{}, 'Theo lịch riêng']])
    assert.equal(words.rhythm(r), said, JSON.stringify(r));
});

const RUNS = { team: 'growth', name: 'Tiệm giày', members: [{ id: 'lan', name: 'Lan' }], ways: [{ id: 'zalo', name: 'Zalo', soot: 'lan' }], repeats: [
  { id: 't-orders', title: 'Xem đơn mới', soot: 'lan', state: 'active', every: '10m', last: '2026-12-21T01:50:00Z', last_status: 'failed', fires_7d: 900, woke_7d: 3, failed_7d: 1 },
  { id: 't-stock', title: 'Đếm kho', soot: 'lan', state: 'active', cron: '0 8 * * 1', last: '2026-12-21T01:00:00Z', last_status: 'ok', fires_7d: 1, woke_7d: 0, failed_7d: 0 },
  { id: 't-review', title: 'Đọc đánh giá', soot: 'lan', state: 'active', every: '24h', fires_7d: 0, woke_7d: 0, failed_7d: 0 }] };
const NOW = { items: [{ id: 'a', soot: 'lan' }, { id: 'b', soot: 'lan' }], total: 3, runs: RUNS };

test('the live state of a flow is the worst of its repeats, and what is not on the map is named', () => {
  const m = model.build(copy(MAP), NOW), flow = id => m.stages.flatMap(s => s.flows).find(f => f.id === id);
  assert.deepEqual([flow('don-hang').state, flow('nhap-hang').state], ['failed', 'ok']);
  assert.deepEqual(m.missing.map(r => r.id), ['t-review']);
  assert.deepEqual(flow('don-hang').waits, [{ soot: 'lan', name: 'Lan', n: 2 }]);
  const fewer = model.build(copy(MAP), { ...NOW, runs: { ...RUNS, repeats: RUNS.repeats.slice(1) } });
  assert.deepEqual(fewer.gone.map(f => f.id), ['don-hang']);
});

test('an app that does not tell what runs: the map stands, with no state and nothing called missing', () => {
  const m = model.build(copy(MAP), { items: [], total: 0 });
  assert.deepEqual(m.stages.flatMap(s => s.flows.map(f => f.state)), [null, null]);
  assert.deepEqual([m.missing, m.gone], [[], []]);
});

const shown = (w, more = {}) => open('flow', { view: () => w.tool('flow_view', {}, CTX), act: i => w.tool('flow_action', i, CTX), now: async () => NOW, ...more });
const chip = (p, name) => p.body.all.find(n => n.className === 'chip' && n['aria-label'].startsWith(name));
const tap = async (p, n) => { for (const f of n.on.click) f({ currentTarget: n }); await p.settle(); };

test('the page opens on the flow that is wrong; another is one press away, and a step says what it uses', async () => {
  const p = await shown(await drawn());
  assert.match(p.text('board'), /Có hàng.*Nhập thêm hàng.*Bán.*Khách đặt một đôi giày/s);
  assert.match(p.text('stages'), /Duyệt đơn giảm giá.*chỉ khi quá 10%.*Đơn hủy chưa ai ghi lại/s);
  assert.match(p.text('notes'), /3 việc đang chờ bạn.*1 việc lặp lại chưa có trên bản đồ/s);
  await tap(p, chip(p, 'Nhập thêm hàng'));
  assert.match(p.text('stages'), /Kho đủ cỡ/);
  assert.doesNotMatch(p.text('stages'), /Duyệt đơn/);
  await p.press('Xem mọi bước');
  assert.match(p.text('stages'), /Kho đủ cỡ.*Duyệt đơn giảm giá/s);
  await p.press('Mở Cần bạn');
  assert.deepEqual(p.links, ['soot://needs']);
});

test('on a phone a flow opens under its stage and closes with the same press', async () => {
  const p = await shown(await drawn(), { width: 390 });
  assert.equal(p.text('stages'), '');
  assert.doesNotMatch(p.text('board'), /Kho đủ cỡ/);
  await tap(p, chip(p, 'Nhập thêm hàng'));
  assert.match(p.text('board'), /Kho đủ cỡ.*Bán/s);
  await tap(p, chip(p, 'Nhập thêm hàng'));
  assert.doesNotMatch(p.text('board'), /Kho đủ cỡ/);
});

test('no map yet: what already runs is listed, and one press asks the team to draw it', async () => {
  const w = world(), asked = [];
  const p = await shown(w, { ask: async m => { asked.push(m); await w.tool('flow_save', copy(MAP), team('growth')); return { reply: { text: 'Đã vẽ 2 luồng.' } }; } });
  assert.match(p.text('first'), /Đang tự chạy.*Lan.*Trả lời người nhắn ở Zalo/s);
  await p.press('Nhờ đội vẽ');
  assert.deepEqual(asked.map(m => m.data.skill), ['flow-map']);
  assert.equal(p.text('first'), '');
  assert.match(p.text('board'), /Khách đặt một đôi giày/);
});

test('changing how a flow runs is asked of the team with the owner\'s words; a failure leaves a way on', async () => {
  const asked = [];
  const p = await shown(await drawn(), { ask: async m => { asked.push(m); throw Object.assign(new Error('x'), { code: 'unavailable' }); } });
  await p.press('Đổi cách làm');
  p.body.all.find(n => n.tag === 'textarea').value = 'Báo mình mọi đơn trên 2 đôi';
  await p.press('Nhờ đội đổi');
  assert.equal(asked[0].data.flow, 'don-hang');
  assert.match(asked[0].text, /Khách đặt một đôi giày.*Báo mình mọi đơn trên 2 đôi/);
  assert.match(p.text('stages'), /Đội chưa làm được/);
  await p.press('Mở trò chuyện');
  assert.deepEqual(p.links, ['soot://team']);
});

test('what runs cannot be read: the map is drawn and the page says so', async () => {
  const p = await shown(await drawn(), { now: async () => { throw new Error('down'); } });
  assert.match(p.text('board'), /Nhập thêm hàng/);
  assert.match(p.text('state'), /Bản đồ vẫn đúng/);
});

test('an earlier map is put back from the page', async () => {
  const w = await drawn();
  await w.tool('flow_save', { title: 'Bản hai' }, team('growth'));
  const p = await shown(w);
  await p.press('Các bản trước');
  await p.press('Dùng lại bản này');
  assert.match(p.text('head'), /Tiệm giày vận hành thế nào/);
  assert.equal((await w.tool('flow_get')).revision, 3);
});
