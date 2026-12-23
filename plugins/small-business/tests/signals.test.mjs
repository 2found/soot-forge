// signals (compact packet, ≤ 3 KiB, CS optional), overview_view next step codes, and the plugin's shape.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { world, ITEM, PAGE } from './loop-world.mjs';
import { startBoardApi, startCsApi, addNotes, fakeBbs, scratchRepo, KEY } from './loop-fixtures.mjs';
import { MAX_BYTES, fit } from '../tools/lib/signals.mjs';

const api = await startBoardApi();
const cs = await startCsApi();
after(() => { api.close(); cs.close(); });
const mk = (extra = {}) => world({ env: { SCOREBOARD_URL: api.url, PRODUCT_ADMIN_KEY: KEY, PRODUCT_REPO: scratchRepo(), BBS_BIN: fakeBbs().bin, ...extra } });
const view = (w) => w.call('overview_view', {}, PAGE);

test('signals without any scoreboard is a quiet stop, not a wake', async () => {
  const out = await mk().call('signals');
  assert.deepEqual([out.done, out.empty, out.notify, out.wake], [true, true, undefined, undefined]);
});

test('signals is a packet under 3 KiB that wakes the Lead, and is quiet about CS when unset', async () => {
  const w = mk();
  await w.call('scoreboard_sync');
  await w.call('digest_save', { opportunities: [ITEM.content, ITEM.product] });
  const out = await w.call('signals');
  assert.deepEqual([out.notify, out.wake], [true, true]);
  assert.ok(Buffer.byteLength(JSON.stringify(out.packet)) <= MAX_BYTES);
  assert.equal(out.packet.cs_gaps, undefined);
  assert.equal(out.packet.cs_error, undefined);
  assert.equal(out.packet.waiting.length, 1);
  assert.equal(out.packet.topics_queued, 1);
  assert.ok(out.packet.metrics.find(m => m.k === 'signups'));
  assert.ok(!JSON.stringify(out.packet).includes(KEY));
});

test('with a CS runtime no knowledge-gap list joins the packet (the librarian owns gaps); a refused token is a short code, never a failure', async () => {
  const w = mk({ CS_RUNTIME_URL: cs.url, CS_RUNTIME_TOKEN: 'cs-token' });
  await w.call('scoreboard_sync');
  const ok = (await w.call('signals')).packet;
  assert.equal(ok.cs_gaps, undefined);
  assert.ok(!cs.calls.some(c => c.path.includes('/v1/settings/knowledge')), 'the retired route is never read');
  const bad = mk({ CS_RUNTIME_URL: cs.url, CS_RUNTIME_TOKEN: 'wrong' });
  await bad.call('scoreboard_sync');
  const out = await bad.call('signals');
  assert.ok(out.packet.cs_error);
  assert.equal(out.notify, true);
});

test('CS feedback: counts by kind and up to five scrubbed samples, within 1 KiB; old notes and other Soots are left out', async () => {
  cs.sessions = []; cs.messages = {};
  addNotes(cs, [
    ['feature_request', 'Muốn đọc offline cả bộ, liên hệ an@example.com hoặc 0912 345 678'],
    ['feature_request', 'Muốn chế độ tối cho web https://shop.example/x?token=abc'],
    ['feature_request', 'Muốn đọc offline cả bộ, liên hệ an@example.com hoặc 0912 345 678'],
    ['bug', 'Audio Pro ngắt giữa chương, đơn LOHI7F3A9 chưa vào'],
    ['complaint', 'Giá gói quá cao ' + 'x'.repeat(200)],
    ['question', 'Hỏi cách chuyển tài khoản'],
    ['bug', 'cũ', { created: '2026-09-01T00:00:00Z' }],
    ['bug', 'của Soot khác', { soot: 'support' }],
  ]);
  for (let i = 0; i < 12; i++) addNotes(cs, [['feedback', `Góp ý số ${i} ` + 'y'.repeat(50)]]);
  const w = mk({ CS_RUNTIME_URL: cs.url, CS_RUNTIME_TOKEN: 'cs-token' });
  await w.call('scoreboard_sync');
  const out = await w.call('signals');
  const fb = out.packet.cs_feedback;
  assert.deepEqual([fb.n.feature_request, fb.n.bug, fb.n.complaint, fb.n.question, fb.n.feedback], [3, 1, 1, 1, 12]);
  assert.ok(Buffer.byteLength(JSON.stringify(fb)) <= 1024);
  assert.ok(Buffer.byteLength(JSON.stringify(out.packet)) <= MAX_BYTES);
  const text = JSON.stringify(fb);
  for (const leak of ['example.com', '0912', 'https', 'LOHI7F3A9', 'token=']) assert.ok(!text.includes(leak), leak);
  for (const list of Object.values(fb.ex)) assert.ok(list.length <= 5 && list.every(t => t.length <= 70));
  assert.equal(fb.ex.feature_request.length, 2, 'the same sample is kept once');
  assert.ok(!text.includes('Soot khác'));
  const none = mk({ CS_RUNTIME_URL: cs.url, CS_RUNTIME_TOKEN: 'cs-token' });
  cs.sessions = []; await none.call('scoreboard_sync');
  assert.deepEqual((await none.call('signals')).packet.cs_feedback, { n: {}, ex: {} });
  const bad = mk({ CS_RUNTIME_URL: cs.url, CS_RUNTIME_TOKEN: 'wrong' });
  await bad.call('scoreboard_sync');
  assert.equal((await bad.call('signals')).packet.cs_feedback, undefined);
});

test('F11: voc read through the contract skips the desk scrape; voc unavailable falls back to it', async () => {
  cs.sessions = []; cs.messages = {}; cs.calls.length = 0;
  addNotes(cs, [['bug', 'Lỗi không đọc được chương']]);
  const w = mk({ CS_RUNTIME_URL: cs.url, CS_RUNTIME_TOKEN: 'cs-token' });
  await w.call('scoreboard_sync');
  cs.calls.length = 0;
  const viaVoc = await w.call('signals', { voc: true });
  assert.equal(viaVoc.packet.cs_voc, 'contract');
  assert.equal(viaVoc.packet.cs_feedback, undefined);
  assert.ok(!cs.calls.some(c => c.path.startsWith('/v1/sessions')), 'no desk session was read');
  // voc unavailable (refused, not granted, unreachable): the digest says voc false and the old path answers.
  const fallback = await w.call('signals', { voc: false });
  assert.equal(fallback.packet.cs_voc, undefined);
  assert.deepEqual(fallback.packet.cs_feedback.n, { bug: 1 });
  assert.deepEqual((await w.call('signals', {})).packet.cs_feedback.n, { bug: 1 }, 'omitted means unavailable');
  // No static token at all and voc fine: nothing is asked of the CS runtime for feedback.
  const noToken = mk({});
  await noToken.call('scoreboard_sync');
  assert.equal((await noToken.call('signals', { voc: true })).packet.cs_voc, 'contract');
  assert.equal((await noToken.call('signals', { voc: false })).packet.cs_feedback, undefined, 'fallback is quiet without the old token');
  // The skill reads voc through the data tool on the support team's scope and keeps the fallback.
  const skill = readFileSync(new URL('../skills/weekly-opportunities/SKILL.md', import.meta.url), 'utf8');
  assert.match(skill, /scope: "team:<support team>", table: "voc"/);
  assert.match(skill, /signals \{voc: true\}/);
});

test('the packet stays under 3 KiB however long the history and the titles are', async () => {
  const w = mk({ CS_RUNTIME_URL: cs.url, CS_RUNTIME_TOKEN: 'cs-token' });
  await w.call('scoreboard_sync');
  for (let i = 0; i < 4; i++) {
    await w.call('digest_save', { opportunities: Array.from({ length: 5 }, (_, j) => ({ ...ITEM.product, title: `Cơ hội rất dài số ${i}-${j} ` + 'x'.repeat(60), summary: ITEM.product.summary })) });
  }
  for (let i = 0; i < 60; i++) await w.store.insert('decisions', { stage: 'gate', opportunity_ref: `OP-${i}`, decision: 'go', by: 'person', stage: 'gate', target_outcome: 'signups', expected_delta: 10, at: new Date(w.now + i).toISOString() });
  const out = await w.call('signals');
  assert.ok(Buffer.byteLength(JSON.stringify(out.packet)) <= MAX_BYTES);
});

test('overview_view: a refused key is a code on its product; the read tool holds no credential and shows none', async () => {
  const w = world({ env: { SCOREBOARD_URL: api.url, PRODUCT_ADMIN_KEY: 'wrong-key', SOOT_PROJECT: 'shop' } });
  const out = await w.call('scoreboard_sync');
  assert.equal(out.ok, false);
  assert.match(out.note ?? out.message ?? JSON.stringify(out), /admin|quản trị/i);
  assert.equal((await w.call('overview_view', { project: 'shop' }, PAGE)).products[0].source_error, 'forbidden');
  const good = mk();
  await good.call('scoreboard_sync');
  delete good.env.PRODUCT_ADMIN_KEY; // what the read tool sees in the runtime
  const v = await view(good);
  assert.deepEqual([v.products[0].source_error, v.products[0].has_source], [null, true]);
  assert.ok(!JSON.stringify(v).includes(KEY));
});

test('overview_action refuses an unknown op', async () => {
  const w = mk();
  await assert.rejects(w.call('overview_action', { op: 'nope'}, PAGE), /op là/);
});

// ---------- plugin shape ----------
const root = new URL('..', import.meta.url);
const plugin = JSON.parse(readFileSync(new URL('soot-plugin.json', root), 'utf8'));

test('the plugin is product neutral: no brand, no product word in the code, skill or page', () => {
  const files = [['tools/sb.mjs'], ['skills/weekly-opportunities/SKILL.md'], ['page/index.html'], ['page/app.js'], ['page/words.js'], ...readdirSync(new URL('tools/lib', root)).map(f => [`tools/lib/${f}`])];
  const text = files.map(([f]) => readFileSync(new URL(f, root), 'utf8')).join('\n') + JSON.stringify(plugin);
  assert.ok(!/lohi|2novel|kiem-lai|truyện/i.test(text), 'a product name leaked into the plugin');
});

test('declared outcomes, credentials and tools match what the code emits and reads', () => {
  assert.deepEqual(plugin.outcomes.map(o => o.id).sort(), ['opportunity_found', 'requirement_shipped']);
  assert.deepEqual(Object.entries(plugin.needs.credentials).map(([n, c]) => [n, c.optional, c.from]).sort(), [['CS_RUNTIME_TOKEN', true, 'operator'], ['PRODUCT_ADMIN_KEY', true, 'operator'], ['SCOREBOARD_KEYS', true, 'operator']]);
  const names = plugin.tools.map(t => t.name);
  for (const t of ['builds_pull', 'decide', 'digest_save', 'handoff_events_apply', 'history_import', 'metrics_record', 'opportunities_card', 'overview_action', 'overview_view', 'review', 'scoreboard_sync', 'signals', 'team_watch', 'topic_next', 'topic_sync']) assert.ok(names.includes(t), t);
  for (const t of ['parts_set', 'health_sync', 'page_view', 'page_action', 'goal_page_view', 'goal_page_action']) assert.ok(!names.includes(t), t);
  const tables = Object.fromEntries(plugin.storage.tables.map(t => [t.name, t]));
  for (const t of ['scoreboard', 'opportunities', 'decisions', 'handoffs', 'topics', 'metrics', 'handoff_events', 'builds', 'state']) assert.ok(t in tables, t);
  assert.ok(!('parts' in tables));
  for (const t of ['opportunities', 'decisions']) assert.ok(!tables[t].columns.some(c => ['part', 'moat'].includes(c.name)), t);
});

test('the page bundle: plain files, no network, no innerHTML, Vietnamese, colours from Nest\'s tokens', () => {
  const [html, js, css] = ['index.html', 'app.js', 'app.css'].map(f => readFileSync(new URL(`page/${f}`, root), 'utf8'));
  assert.match(html, /lang="vi"/);
  assert.match(html, /viewport/);
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|innerHTML|insertAdjacentHTML|eval\(|https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(js), 'page script reaches out or injects html');
  assert.ok(!/https?:\/\/|@import|#[0-9a-fA-F]{3,8}\b/.test(css), 'a hard-coded colour or a remote file');
});

test('fit drops the awareness tally before the decision history', () => {
  const decisions = Array.from({ length: 6 }, (_, i) => ({ ref: `OP-${i}`, d: 'go', why: 'x'.repeat(300) }));
  const packet = { decisions, awareness: { unaware: 3, problem: 2, choosing: 1 }, pad: '' };
  const without = () => Buffer.byteLength(JSON.stringify({ ...packet, awareness: undefined }));
  packet.pad = 'y'.repeat(MAX_BYTES - 10 - without());
  const base = without();
  assert.ok(base <= MAX_BYTES && Buffer.byteLength(JSON.stringify(packet)) > MAX_BYTES, 'fixture sits on the cap');
  const out = fit(structuredClone(packet));
  assert.equal(out.decisions.length, 6);
  assert.equal(out.awareness, undefined);
  assert.ok(Buffer.byteLength(JSON.stringify(out)) <= MAX_BYTES);
});

test('signals lists older open, Go and recently dropped opportunities in `open`, so the digest does not propose them again', async () => {
  const w = mk();
  await w.call('scoreboard_sync');
  const item = title => ({ ...ITEM.product, title });
  await w.call('digest_save', { opportunities: [item('Audio dừng khi chạy nền trên Android'), item('Dịch lỗi vẫn bị trừ tiền'), item('Bàn phím che ô chat'), item('Quảng cáo hiện cho người trả tiền')] });
  const page = (op, id, extra = {}) => w.call('overview_action', { op, id, ...extra }, PAGE);
  const all = (await w.call('signals')).packet;
  const ref = t => [...all.waiting].find(o => o.title.startsWith(t))?.ref;
  await page('go', ref('Audio'), { build: 'person' });
  await page('drop', ref('Quảng cáo'));
  await page('later', ref('Bàn phím'));
  const out = (await w.call('signals')).packet;
  const open = Object.fromEntries(out.open.map(o => [o.t, o.s]));
  assert.equal(open['Audio dừng khi chạy nền trên Android'], 'g');
  assert.equal(open['Quảng cáo hiện cho người trả tiền'], 'd');
  assert.ok(!out.open.some(o => out.later.some(l => l.ref === o.ref) || out.waiting.some(x => x.ref === o.ref)), 'no item is listed twice');
  assert.ok(Buffer.byteLength(JSON.stringify(out)) <= MAX_BYTES);
});
