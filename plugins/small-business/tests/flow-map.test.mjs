// How the product runs, in rows: what a Soot may save, what the page makes of it beside the team's live repeats, and
// what the owner reads and presses. The shop here is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world, team, page as CTX } from './fake-store.mjs';
import { open } from './page-dom.mjs';

const load = name => { const m = { exports: {} }; new Function('module', readFileSync(new URL(`../flow/${name}.js`, import.meta.url), 'utf8'))(m); return m.exports; };
const words = load('words'), model = load('model');

const lan = { kind: 'soot', id: 'lan', name: 'Lan' }, me = { kind: 'person' };
const order = { id: 'don-hang', name: 'Khách đặt một đôi giày', group: 'Bán', when: { kind: 'customer', text: 'Khách nhắn cỡ và mẫu' }, does: 'Kiểm còn hàng, báo giá, tạo đơn', you: 'Duyệt khi giảm quá 10%', result: 'Đơn được gửi đi', by: [lan],
  steps: [{ who: lan, do: 'kiểm còn hàng, báo giá' }, { who: me, do: 'duyệt nếu giảm quá 10%' }], repeats: ['t-orders'], gap: 'Đơn hủy chưa ai ghi lại.' };
const stock = { id: 'nhap-hang', name: 'Nhập thêm hàng', group: 'Có hàng', when: { kind: 'clock', text: 'Sáng thứ Hai' }, does: 'Đếm hàng sắp hết', result: 'Kho đủ cỡ', by: [lan], repeats: ['t-stock'] };
const MAP = { title: 'Tiệm giày vận hành thế nào', flows: [stock, order] };
const copy = v => structuredClone(v);
const drawn = async (map = MAP) => { const w = world(); await w.tool('flow_save', copy(map), team('growth')); return w; };
const refuses = (run, code, about) => assert.rejects(run, e => { assert.equal(e.code, code, e.message); if (about) assert.match(e.message, about); return true; });

test('rows are saved and read back; nothing is there before', async () => {
  const w = world();
  assert.deepEqual(await w.tool('flow_get'), { exists: false, revision: 0, at: null, by: null, map: null });
  const out = await w.tool('flow_save', copy(MAP), team('growth'));
  assert.deepEqual([out.revision, out.flows, out.owner_decides, out.gaps], [1, 2, 1, 1]);
  assert.deepEqual((await w.tool('flow_get')).map.flows, [stock, order]);
});

test('a save changes only what it names; rows of one group stay together', async () => {
  const w = await drawn(), names = async () => (await w.tool('flow_get')).map.flows.map(f => f.name);
  await w.tool('flow_save', { flows: [{ ...copy(stock), name: 'Nhập hàng mỗi tuần' }] }, team('growth'));
  assert.deepEqual(await names(), ['Nhập hàng mỗi tuần', order.name]);
  await w.tool('flow_save', { flows: [{ ...copy(stock), id: 'hang-dong', name: 'Đẩy mẫu nằm lâu' }] }, team('growth'));
  assert.deepEqual(await names(), ['Nhập hàng mỗi tuần', 'Đẩy mẫu nằm lâu', order.name]);
  await w.tool('flow_save', { remove: ['don-hang'] }, team('growth'));
  assert.equal((await w.tool('flow_get')).map.title, MAP.title);
  assert.deepEqual(await names(), ['Nhập hàng mỗi tuần', 'Đẩy mẫu nằm lâu']);
});

test('what is missing or too long is refused by the name of the field, and nothing is saved', async () => {
  const w = world(), save = change => { const m = copy(MAP); change(m.flows[1], m); return w.tool('flow_save', m, team('growth')); };
  await refuses(() => save(f => { delete f.when; }), 'invalid_request', /flows\[1\]\.when.*required/);
  await refuses(() => save(f => { f.by = []; }), 'invalid_request', /flows\[1\]\.by/);
  await refuses(() => save(f => { delete f.result; }), 'invalid_request', /result/);
  await refuses(() => save(f => { f.steps[0].owner = 'Lan'; }), 'invalid_request', /steps\[0\]\.owner: unknown field/);
  await refuses(() => save(f => { delete f.by[0].id; }), 'invalid_request', /by\[0\]\.id/);
  await refuses(() => save(f => { f.screen = 'https://example.com'; }), 'invalid_request', /screen/);
  await refuses(() => save(f => { f.name = 'x'.repeat(61); }), 'invalid_request', /61 characters, at most 60/);
  await refuses(() => save((f, m) => { m.flows.push(copy(f)); }), 'invalid_request', /twice/);
  await refuses(() => save((f, m) => { m.flows = Array.from({ length: 25 }, (_, i) => ({ ...copy(f), id: `f${i}` })); }), 'invalid_request', /24/);
  await refuses(() => w.tool('flow_save', { flows: [copy(stock)] }, team('growth')), 'invalid_request', /title/);
  assert.equal((await w.tool('flow_get')).exists, false);
  await w.tool('flow_save', copy(MAP), team('growth'));
  await refuses(() => w.tool('flow_save', { remove: ['la'] }, team('growth')), 'not_found');
  await refuses(() => w.tool('flow_save', { remove: ['don-hang', 'nhap-hang'] }, team('growth')), 'invalid_request', /at least one/);
});

test('a phone number in the words is refused; the long id of a repeat is not one', async () => {
  const w = world(), m = copy(MAP);
  m.flows[0].repeats = ['0912345678901234'];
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

const flowOf = (m, id) => m.flows.find(f => f.id === id);

test('the live state of a flow is the worst of its repeats, and what is not written down is named', () => {
  const m = model.build(copy(MAP), NOW);
  assert.deepEqual([flowOf(m, 'don-hang').state, flowOf(m, 'nhap-hang').state], ['failed', 'ok']);
  assert.deepEqual([m.missing.map(r => r.id), m.wrong.map(f => f.id), flowOf(m, 'don-hang').waits], [['t-review'], ['don-hang'], 2]);
  const fewer = model.build(copy(MAP), { ...NOW, runs: { ...RUNS, repeats: RUNS.repeats.slice(1) } });
  assert.deepEqual(fewer.gone.map(f => f.id), ['don-hang']);
});

test('an app that does not tell what runs: the rows stand, with no state and nothing called missing', () => {
  const m = model.build(copy(MAP), { items: [], total: 0 });
  assert.deepEqual([m.flows.map(f => f.state), m.missing, m.gone, m.wrong], [[null, null], [], [], []]);
});

const WORK = [
  { soot: 'lan', from: 'channel', way: 'zalo', runs: 40, last: '2026-12-21T01:00:00Z', touches: [{ place: 'customer', how: 'send', calls: 38 }, { place: 'plugin', how: 'send', plugin: 'shop', name: 'Cửa hàng', does: ['Tạo đơn'], calls: 7 }, { place: 'memory', how: 'write', calls: 2 }] },
  { soot: 'lan', from: 'app', runs: 3, last: '2026-12-21T01:00:00Z', touches: [{ place: 'web', how: 'read', calls: 9 }] }];
const withWork = { ...NOW, runs: { ...RUNS, work: WORK, repeats: RUNS.repeats.map(r => (r.id === 't-stock' ? { ...r, touches: [{ place: 'data', how: 'use' }] } : r)) } };

test('what a flow reaches is counted from its own runs, and what the team adds stands with it', () => {
  const map = copy(MAP); map.product = { name: 'Tiệm giày', plugins: ['shop'] };
  map.flows[0].touches = [{ place: 'connection', how: 'send', name: 'Email' }];
  const m = model.build(map, withWork), short = id => flowOf(m, id).touches.map(t => [t.place, t.name ?? '', t.how, t.calls, t.said]);
  assert.deepEqual(short('don-hang'), [['customer', '', 'send', 38, false], ['product', 'Tiệm giày', 'send', 7, false], ['memory', '', 'write', 2, false]]);
  assert.deepEqual(short('nhap-hang'), [['data', '', 'use', 0, false], ['connection', 'Email', 'send', 0, true]]);
  assert.equal(words.began(flowOf(m, 'don-hang').began, m.ways), '40 lượt qua Zalo trong 14 ngày');
});

test('runs that could be of two flows stand at both and are said to be shared', () => {
  const map = copy(MAP); map.flows.push({ ...copy(order), id: 'doi-tra', name: 'Đổi cỡ' });
  const m = model.build(map, withWork);
  assert.deepEqual(['don-hang', 'doi-tra'].map(id => [flowOf(m, id).touches.length, flowOf(m, id).shared]), [[3, { name: 'Lan', flows: 2 }], [3, { name: 'Lan', flows: 2 }]]);
});

test('the facts sent with an ask fit in one message', () => {
  const runs = { ...RUNS, work: WORK, repeats: Array.from({ length: 128 }, (_, i) => ({ ...RUNS.repeats[0], id: `t-${i}`, title: 'Một việc lặp lại có tên khá dài để thử' })) };
  const facts = model.facts(runs);
  assert.ok(Buffer.byteLength(JSON.stringify(facts)) < 5700);
  assert.ok(facts.work.length === 2 && facts.repeats.length > 20 && facts.repeats.length < 128);
  assert.equal(model.facts(undefined), undefined);
});

test('a connection or the product is named, and a touch nobody knows is refused', async () => {
  const w = world(), save = touch => { const m = copy(MAP); m.flows[0].touches = [touch]; return w.tool('flow_save', m, team('growth')); };
  await refuses(() => save({ place: 'connection', how: 'send' }), 'invalid_request', /touches\[0\]\.name/);
  await refuses(() => save({ place: 'plugin', how: 'send' }), 'invalid_request', /place/);
  await save({ place: 'connection', how: 'send', name: 'Zalo OA' });
});

const shown = (w, more = {}) => open('flow', { view: () => w.tool('flow_view', {}, CTX), act: i => w.tool('flow_action', i, CTX), now: async () => NOW, ...more });

test('a flow reads as one sentence, and its name opens the steps and what it reaches', async () => {
  const p = await shown(await drawn(), { now: async () => withWork });
  assert.match(p.text('flows'), /Khi.*Đội làm.*Bạn quyết.*Kết quả/s);
  assert.match(p.text('flows'), /Khách nhắn cỡ và mẫu.*Lan: Kiểm còn hàng.*Duyệt khi giảm quá 10%.*2 đang chờ.*Đơn được gửi đi/s);
  assert.doesNotMatch(p.text('flows'), /Đơn hủy chưa ai ghi lại|38 lần/);
  await p.press(order.name);
  assert.match(p.text('flows'), /Đơn hủy chưa ai ghi lại.*Bạn duyệt nếu giảm quá 10%.*Gửi ra ngoài.*Khách \(38 lần\).*40 lượt qua Zalo.*Xem đơn mới/s);
  await p.press(order.name);
  assert.doesNotMatch(p.text('flows'), /38 lần/);
});

test('only what is wrong, only what is missing; what waits opens Cần bạn', async () => {
  const p = await shown(await drawn());
  await p.press('1 vừa bị lỗi');
  assert.match(p.text('flows'), /Khách đặt một đôi giày/);
  assert.doesNotMatch(p.text('flows'), /Nhập thêm hàng/);
  await p.press('Cả 2 luồng');
  assert.match(p.text('flows'), /Nhập thêm hàng/);
  assert.match(p.text('notes'), /1 việc lặp lại chưa có ở đây/);
  await p.press('3 việc chờ bạn');
  assert.deepEqual(p.links, ['soot://needs']);
});

test('a team adds its own lines and its own page to a flow, and the owner asks for more from here', async () => {
  const map = copy(MAP), asked = [];
  Object.assign(map.flows[1], { more: [{ label: 'Chi phí', text: 'Phí giao tính vào giá' }], screen: 'ui/don-hang' });
  const p = await shown(await drawn(map), { ask: async m => { asked.push(m); return { reply: { text: 'Đã thêm.' } }; } });
  await p.press(order.name);
  assert.match(p.text('flows'), /Chi phíPhí giao tính vào giá/);
  await p.press('Mở trang riêng');
  assert.deepEqual(p.links, ['soot://miniapp/don-hang']);
  await p.press('Nhờ đội chỉnh trang này');
  p.body.all.find(n => n.tag === 'textarea').value = 'Thêm số đơn mỗi tuần';
  await p.press('Nhờ đội chỉnh');
  assert.match(asked[0].text, /Thêm số đơn mỗi tuần/);
  assert.match(p.text('notes'), /Đã thêm\./);
});

test('no map yet: what already runs is listed, and one press asks the team to write it', async () => {
  const w = world(), asked = [];
  const p = await shown(w, { ask: async m => { asked.push(m); await w.tool('flow_save', copy(MAP), team('growth')); return { reply: { text: 'Đã viết 2 luồng.' } }; } });
  assert.match(p.text('first'), /Đang tự chạy.*Lan.*Trả lời người nhắn ở Zalo/s);
  await p.press('Nhờ đội viết ra');
  assert.deepEqual(asked.map(m => m.data.skill), ['flow-map']);
  assert.deepEqual(JSON.parse(JSON.stringify(asked[0].data.facts.repeats[0])), ['t-orders', 'Xem đơn mới', 'lan']);
  assert.equal(p.text('first'), '');
  assert.match(p.text('flows'), /Khách đặt một đôi giày/);
});

test('changing how a flow runs is asked of the team with the owner\'s words; a failure leaves a way on', async () => {
  const asked = [];
  const p = await shown(await drawn(), { ask: async m => { asked.push(m); throw Object.assign(new Error('x'), { code: 'unavailable' }); } });
  await p.press(order.name);
  await p.press('Đổi cách làm');
  p.body.all.find(n => n.tag === 'textarea').value = 'Báo mình mọi đơn trên 2 đôi';
  await p.press('Nhờ đội đổi');
  assert.equal(asked[0].data.flow, 'don-hang');
  assert.match(asked[0].text, /Khách đặt một đôi giày.*Báo mình mọi đơn trên 2 đôi/);
  assert.match(p.text('flows'), /Đội chưa làm được/);
  await p.press('Mở trò chuyện');
  assert.deepEqual(p.links, ['soot://team']);
});

test('what runs cannot be read: the rows stand and the page says so', async () => {
  const p = await shown(await drawn(), { now: async () => { throw new Error('down'); } });
  assert.match(p.text('flows'), /Nhập thêm hàng/);
  assert.match(p.text('state'), /Các dòng vẫn đúng/);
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
