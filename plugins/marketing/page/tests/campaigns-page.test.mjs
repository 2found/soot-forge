// The desk's Chiến dịch tab: the bodies pass the page tools' parameters, an unread number is "—" and never 0, the list,
// a campaign's sheet and "Tạo chiến dịch" drawn from real page_view answers, stop and resume sending the campaign back
// whole, asks in the person's words, and the states a founder meets (empty, loading, late, failed, no key).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import Ajv2020 from 'ajv/dist/2020.js';
import * as M from '../src/model.js';
import * as C from '../src/campaign-model.js';
import { mount, text } from './fake-dom.mjs';
import { world, T0 } from '../../tests/desk-world.mjs';
import { startFixture } from '../../tests/lohi-api-fixture.mjs';

const plugin = JSON.parse(await readFile(new URL('../../soot-plugin.json', import.meta.url), 'utf8'));
const tool = (name) => plugin.tools.find(t => t.name === name);
const ajv = new Ajv2020({ strict: false });
const viewOK = ajv.compile(tool('page_view').parameters);
const actionOK = ajv.compile(tool('page_action').parameters);
const saveOK = ajv.compile(tool('campaign_save').parameters);
const script = await readFile(new URL('../app.js', import.meta.url), 'utf8');

const KEY = 'campaign-test-key';
const api = await startFixture({ key: KEY });
after(() => api.close());

/** A desk world; with `counts`, its product has an api that makes short links and counts clicks and sign-ups. */
async function team({ counts = false } = {}) {
  const w = await world({ hub: false });
  if (counts) {
    api.reset();
    Object.assign(w.env, { PRODUCT_API_URL: api.url, PRODUCT_MARKETING_KEY: KEY });
    w.fetch = fetch;
  }
  return w;
}
const save = async (w, over = {}) => {
  const out = await w.act({ op: 'campaign_save', campaign: { name: 'Bánh Tết 2027', goal: { metric: 'published', target: 12 }, channels: ['facebook', 'x'], starts: '2026-11-20', ends: '2026-12-19', landing: 'https://tiembanh.vn', ...over } });
  assert.ok(!out.error, JSON.stringify(out.error));
  return out;
};
const row = async (w, id) => {
  const { updated_at, ...kept } = (await w.store.call('campaigns', 'query', {})).rows.find(r => r.key === id);
  return kept;
};

/** The desk over a world. `hook(call)` answers first; what it returns as undefined goes to the real tools. */
async function desk(w, { hook = () => undefined, tab = true } = {}) {
  const d = mount(script, async (call) => {
    const { mode, input, opts } = call;
    if (mode === 'view' && input === 'approvals') return { approvals: [], total: 0 };
    if (mode === 'view' && input === 'team_waits') throw new Error('none');
    const answered = hook(call);
    if (answered !== undefined) return answered;
    if (mode === 'view') { assert.ok(viewOK(input), `${JSON.stringify(input)} ${JSON.stringify(viewOK.errors)}`); return w.view(input); }
    if (mode === 'action') {
      assert.ok(actionOK(input), `${JSON.stringify(input)} ${JSON.stringify(actionOK.errors)}`);
      assert.equal(opts.request_id, input.request_id);
      return { output: await w.call('page_action', input) };
    }
    return { text: 'ok' };
  });
  await d.flush();
  if (tab) await press(d, k(d, 'tab:campaigns'));
  return d;
}
const k = (d, key) => d.find(`[data-k="${key}"]`);
const press = async (d, el) => { assert.ok(el, 'element to press'); el.click(); await d.flush(); };
const main = (d) => text(d.app.children[0]);
const sheet = (d) => text(d.app.children[1]);
const toast = (d) => text(d.app.children[2]);
const type = (d, sel, value) => { const el = d.find(sel); assert.ok(el, sel); el.value = value; el.dispatch('input'); };
/** The action calls, as plain objects of this realm. */
const actions = (d) => d.calls.filter(c => c.mode === 'action').map(c => ({ input: JSON.parse(JSON.stringify(c.input)), opts: c.opts }));
const asks = (d) => d.calls.filter(c => c.mode === 'ask');
const open = (d, id) => press(d, k(d, `campaign:${id}`));

test('the create sheet sends a campaign_save body both tools accept, and says what is missing first, field by field', () => {
  const f = C.newCampaign([{ id: 'blog-lohi', known: false }, { id: 'facebook', known: true }], { counts: false, landing: 'tiembanh.vn', now: Date.parse('2026-12-30T20:00:00Z') });
  assert.deepEqual([f.metric, f.channels, f.starts, f.ends], ['published', ['facebook'], '2026-12-31', '2027-01-29'], 'today and 30 days, on the channels in use');
  assert.deepEqual(C.goalsFor(false).map(([m]) => m), ['published']);
  const problem = (over) => C.campaignProblem({ ...f, name: 'Bánh Tết', target: '12', ...over })?.text ?? null;
  assert.equal(problem({}), null);
  assert.equal(problem({ name: ' ' }), 'Đặt tên cho chiến dịch.');
  assert.equal(problem({ target: '0' }), 'Đặt mục tiêu, một số lớn hơn 0.');
  assert.equal(problem({ channels: [] }), 'Chọn ít nhất một kênh.');
  assert.equal(problem({ ends: '2026-12-01' }), 'Ngày kết thúc phải từ ngày bắt đầu trở đi.');
  assert.equal(problem({ ends: '2027-03-31' }), 'Một chiến dịch dài tối đa 62 ngày.');
  for (const landing of ['tiembanh', 'http://tiembanh.vn']) assert.equal(problem({ landing }), 'Trang khách sẽ tới cần một địa chỉ như tiembanh.vn.');
  assert.equal(problem({ landing: '' }), null, 'a team with no website has campaigns too');
  const body = C.campaignBody({ ...f, name: ' Bánh Tết ', target: '2.000', budget: '' });
  assert.deepEqual(body, { name: 'Bánh Tết', goal: { metric: 'published', target: 2000 }, channels: ['facebook'], starts: '2026-12-31', ends: '2027-01-29', token_budget: 0, landing: 'https://tiembanh.vn' });
  assert.ok(saveOK(body), JSON.stringify(saveOK.errors));
  assert.ok(actionOK(M.actionBody('campaign_save', { campaign: body }, M.requestId('mk'))), JSON.stringify(actionOK.errors));
});

test('numbers: unread is —, never 0; days in Việt Nam time; the failure line keeps what was counted', () => {
  assert.equal(C.goalValue({ target: 300, value: 126 }), '126 / 300');
  assert.equal(C.goalValue({ target: 300, value: null }), '— / 300');
  assert.equal(C.goalPct({ target: 300, value: 126 }), 42);
  assert.equal(C.goalPct({ target: 300, value: null }), null);
  const run = { phase: 'running', ends: '2026-12-31T16:59:59.000Z', goal: { metric: 'published' } };
  assert.equal(C.goalFine(run, { reach: 1240, published: 3 }, Date.parse('2026-12-02T03:00:00Z')), '1.240 lượt xem · còn 29 ngày');
  assert.equal(C.goalFine({ ...run, goal: { metric: 'signups' } }, { reach: 9200, published: 14 }, Date.parse('2026-12-31T03:00:00Z')), '14 bài đã đăng · 9.200 lượt xem · ngày cuối');
  assert.equal(C.goalFine({ ...run, phase: 'done' }, { reach: 0, published: 0 }), '0 lượt xem');
  assert.equal(C.dayRange('2026-11-30T17:00:00.000Z', '2026-12-31T16:59:59.000Z'), '1/12 – 31/12');
  assert.equal(C.readWhy({ at: '2026-12-05T00:00:00Z', error: { message: 'api.acme.vn không trả lời.' } }), 'api.acme.vn không trả lời lúc 07:00. Số bài và lượt xem vẫn đúng.');
});

test('the list: groups by phase with their counts, the finished ones beyond five behind one press', async () => {
  const w = await team();
  await save(w);
  await save(w, { name: 'Lễ tình nhân', starts: '2027-02-01', ends: '2027-02-14', goal: { metric: 'published', target: 6 } });
  for (let i = 1; i <= 7; i++) await save(w, { name: `Đợt cũ ${i}`, starts: `2026-0${i}-01`, ends: `2026-0${i}-20` });
  const d = await desk(w);
  assert.equal(d.find('[role="tab"][aria-selected="true"]').textContent, 'Chiến dịch');
  assert.match(main(d), /Đang chạy · 1 Bánh Tết 2027 20\/11 – 19\/12 · 0 \/ 12 bài đã đăng .*Sắp chạy · 1 Lễ tình nhân 1\/2 – 14\/2 · mục tiêu 6 bài đã đăng .*Đã xong · 7/);
  assert.match(main(d), /Xem 2 chiến dịch nữa/);
  assert.doesNotMatch(main(d), /Đợt cũ 1/);
  await press(d, k(d, 'campaign:more'));
  assert.match(main(d), /Đợt cũ 1/);
  assert.ok(k(d, 'campaign:create'), 'the head makes a campaign here');
  assert.equal(k(d, 'create'), null, 'and no post');
});

test('empty, loading and a failed read: each says so, and the empty list has one button to make one', async () => {
  const w = await team();
  let fail = true, release;
  const held = new Promise(r => { release = r; });
  const d = await desk(w, { tab: false, hook: ({ mode, input }) => {
    if (mode !== 'view' || input.page !== 'campaigns') return undefined;
    if (fail) throw Object.assign(new Error('x'), { code: 'busy' });
    return held.then(() => w.view(input));
  } });
  await press(d, k(d, 'tab:campaigns'));
  assert.match(main(d), /Không đọc được phần này Đội đang bận.*Chiến dịch vẫn còn nguyên, chỉ là chưa đọc được/);
  fail = false;
  k(d, 'retry').click();
  await new Promise(r => setImmediate(r));
  assert.ok(d.find('[aria-busy="true"]'), 'loading has its own card');
  release();
  await d.flush();
  assert.match(main(d), /Chưa có chiến dịch nào Chiến dịch gom các bài có chung một mục tiêu/);
  assert.equal(k(d, 'campaign:create'), null, 'the empty desk has its button in the middle');
  assert.ok(k(d, 'campaign:first'));
});

test('a campaign read that lands after another tab was pressed draws nothing over that tab', async () => {
  const w = await team();
  await save(w);
  let release;
  const held = new Promise(r => { release = r; });
  const d = await desk(w, { tab: false, hook: ({ mode, input }) => (mode === 'view' && input.page === 'campaigns' ? held.then(() => w.view(input)) : undefined) });
  k(d, 'tab:campaigns').click();
  k(d, 'tab:numbers').click();
  release();
  await d.flush();
  assert.equal(d.find('[role="tab"][aria-selected="true"]').getAttribute('data-k'), 'tab:numbers');
  assert.doesNotMatch(main(d), /Bánh Tết 2027/);
});

test('create: each check names its field; a double press and a retry after a lost answer are one campaign; its sheet opens', async () => {
  const w = await team();
  const d = await desk(w);
  let lost = true;
  const slow = await desk(w, { hook: ({ mode }) => { if (mode === 'action' && lost) { lost = false; throw Object.assign(new Error('x'), { code: 'timeout' }); } } });
  await press(d, k(d, 'campaign:first'));
  assert.match(sheet(d), /Tạo chiến dịch Tên Mục tiêu bài đã đăng Lên kênh nào/);
  assert.doesNotMatch(sheet(d), /Giới hạn AI/, 'no product api: nothing to limit or count');
  await press(d, k(d, 'campaign:save'));
  assert.match(toast(d), /Đặt tên cho chiến dịch/);
  assert.equal(d.doc.activeElement.id, 'c-name');
  assert.equal(actions(d).length, 0);

  await press(slow, k(slow, 'campaign:first'));
  type(slow, '#c-name', 'Bánh Tết 2027');
  type(slow, '#c-target', '12');
  await press(slow, k(slow, 'campaign:ch:facebook'));
  assert.equal(slow.find('#c-name').value, 'Bánh Tết 2027', 'a redraw keeps what was typed');
  await press(slow, k(slow, 'campaign:save'));
  k(slow, 'campaign:save').click();
  k(slow, 'campaign:save').click();
  await slow.flush();
  const sent = actions(slow);
  assert.equal(sent.length, 2, 'the lost one and one retry: the double press sent nothing more');
  assert.equal(sent[0].opts.request_id, sent[1].opts.request_id, 'the same request until its outcome is known');
  assert.match(toast(slow), /Đã tạo chiến dịch/);
  assert.match(sheet(slow), /Bánh Tết 2027 (Đang|Sắp) chạy/);
  assert.equal((await w.store.call('campaigns', 'query', {})).rows.length, 1);
});

test('stop needs two presses and keeps the campaign whole; resume sends it back the same way', async () => {
  const w = await team();
  const { id } = await save(w);
  const before = await row(w, id);
  const d = await desk(w);
  await open(d, id);
  assert.match(sheet(d), /Mục tiêu 0 \/ 12 bài đã đăng 0 lượt xem · (còn \d+ ngày|ngày cuối) Link của chiến dịch/);
  assert.match(sheet(d), /Facebook 0 bài · 0 lượt xem Chép link/, 'two channels: each row carries its numbers');
  await press(d, k(d, 'campaign:stop'));
  assert.equal(actions(d).length, 0);
  assert.match(sheet(d), /Bấm lần nữa để dừng/);
  await press(d, k(d, 'campaign:stop'));
  const stop = actions(d)[0].input.campaign;
  assert.deepEqual(stop, { id, name: 'Bánh Tết 2027', goal: { metric: 'published', target: 12 }, channels: ['facebook', 'x'], starts: '2026-11-20', ends: '2026-12-19', token_budget: 0, landing: 'https://tiembanh.vn', state: 'stopped' });
  assert.deepEqual(await row(w, id), { ...before, state: 'stopped' });
  assert.match(toast(d), /Đã dừng chiến dịch\. Bài đã đăng hoặc đã lên lịch vẫn giữ nguyên\./);
  assert.match(sheet(d), /Đã dừng .*Chạy lại/);
  assert.equal(k(d, 'campaign:write'), null);
  await press(d, k(d, 'campaign:resume'));
  assert.equal(actions(d)[1].input.campaign.state, 'active');
  assert.deepEqual(await row(w, id), before);
  assert.match(toast(d), /Chiến dịch chạy lại\./);
});

test('a finished campaign has no foot; one channel carries no numbers of its own; its link copies and opens', async () => {
  const w = await team();
  const { id, links } = await save(w, { channels: ['facebook'], starts: '2026-09-01', ends: '2026-09-25' });
  const d = await desk(w);
  await open(d, id);
  assert.equal(d.find('.sf'), null);
  assert.doesNotMatch(sheet(d), /0 bài ·|còn/);
  await press(d, k(d, 'campaign:open:facebook'));
  assert.deepEqual(d.opened, [links[0].url]);
  assert.equal(k(d, 'campaign:copy:facebook').getAttribute('aria-label'), 'Chép link Facebook');
});

test('asking the team: the person\'s words for the talk, the codes and links as data, once until the sheet is opened again', async () => {
  const w = await team();
  const { id, links } = await save(w);
  let refuse = true;
  const d = await desk(w, { hook: ({ mode }) => { if (mode === 'ask' && refuse) { refuse = false; throw Object.assign(new Error('x'), { code: 'timeout' }); } } });
  await open(d, id);
  await press(d, k(d, 'campaign:write'));
  assert.match(toast(d), /Máy chưa trả lời/);
  k(d, 'campaign:write').click();
  k(d, 'campaign:write').click();
  await d.flush();
  assert.equal(asks(d).length, 2, 'the double press asked once');
  assert.equal(asks(d)[1].opts.request_id, asks(d)[0].opts.request_id, 'the outcome was unknown: the same request');
  const { text: words, data } = asks(d)[1].input;
  assert.equal(words, 'Viết bài cho chiến dịch Bánh Tết 2027');
  assert.equal(data.campaign, id);
  for (const l of links) assert.ok(data.instruction.includes(l.url), l.url);
  assert.match(data.instruction, new RegExp(`\\(mã ${id}\\)`));
  assert.match(toast(d), /Đã nhờ đội viết\. Bài xong nằm ở Nội dung, chờ bạn duyệt\./);
  assert.equal(k(d, 'campaign:write').textContent, 'Đã nhờ đội');
  assert.ok(k(d, 'campaign:write').disabled);
  await press(d, d.find('[aria-label="Đóng"]'));
  await open(d, id);
  assert.equal(k(d, 'campaign:write').textContent, 'Nhờ đội viết bài');
});

test('with a product api: goal unit, sign-up numbers, AI use and a re-read; a refused key links to Kho khóa', async () => {
  const w = await team({ counts: true });
  api.analysis = { clicks: [{ channel: 'x', clicks: 410 }], signups: [{ source: 'x', registrations: 38, firstTopups: 2, revenue30dVnd: 0 }] };
  await save(w, { name: 'Có sẵn', channels: ['x'] });
  const d = await desk(w);
  await press(d, k(d, 'campaign:create'));
  assert.ok(d.find('#c-metric'));
  assert.match(sheet(d), /Thêm Giới hạn AI \(token\)/);
  type(d, '#c-name', 'Ra mắt gói năm');
  type(d, '#c-target', '300');
  type(d, '#c-budget', '2.000.000');
  await press(d, k(d, 'campaign:save'));
  const id = 'ra-mat-goi-nam';
  assert.equal((await row(w, id)).token_budget, 2_000_000);
  assert.match(sheet(d), /38 \/ 300 người đăng ký 0 bài đã đăng · 0 lượt xem/);
  assert.match(sheet(d), /410 lượt bấm · 38 đăng ký · 2 trả tiền lần đầu/);
  assert.match(sheet(d), /Lượng AI đã dùng 0 \/ 2\.000\.000 token\. Đội báo bạn khi tới 80%\./);
  assert.equal(k(d, 'campaign:key'), null);
  api.mode = 'error';
  await press(d, k(d, 'campaign:refresh'));
  assert.match(sheet(d), /Chưa đọc được số đăng ký và lượt bấm .* lúc 09:00\. Số bài và lượt xem vẫn đúng\./);
  assert.match(sheet(d), /— \/ 300/, 'unread is never 0');
  api.mode = 'ok';
  w.env.PRODUCT_MARKETING_KEY = 'wrong-key';
  await press(d, k(d, 'campaign:retry'));
  assert.match(sheet(d), /từ chối khóa API/);
  await press(d, k(d, 'campaign:key'));
  assert.deepEqual(d.opened, [C.KEY_LINK]);
  delete w.env.PRODUCT_MARKETING_KEY;
  await press(d, k(d, 'campaign:retry'));
  assert.ok(k(d, 'campaign:key'), 'a key taken away since the sheet opened: the same way to mend it');
});

test('a channel with no link says so, and Tạo link sends the whole campaign again', async () => {
  const w = await team({ counts: true });
  api.mode = 'error';
  const { id, links_missing } = await save(w, { goal: { metric: 'signups', target: 30 } });
  assert.deepEqual(links_missing, ['facebook', 'x'], 'no link could be made');
  api.mode = 'ok';
  const d = await desk(w);
  await open(d, id);
  assert.match(sheet(d), /X, Facebook chưa có link Lượt bấm từ X, Facebook chưa đếm được\./);
  await press(d, k(d, 'campaign:links'));
  assert.equal(actions(d)[0].input.campaign.landing, 'https://tiembanh.vn');
  assert.equal(actions(d)[0].input.campaign.state, 'active');
  assert.doesNotMatch(sheet(d), /chưa có link/);
  assert.equal((await w.store.call('links', 'query', {})).rows.length, 2);
});
