// signals (the compact packet), overview_view next step codes, and the plugin's shape.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { world, ITEM, PAGE } from './loop-world.mjs';
import { startBoardApi, KEY } from './loop-fixtures.mjs';
import { MAX_BYTES, fit } from '../tools/lib/signals.mjs';

const api = await startBoardApi();
after(() => api.close());
const mk = (key = KEY) => world({ boards: { shop: { url: api.url, key } } });
const view = (w) => w.call('overview_view', {}, PAGE);

test('signals without any scoreboard is a quiet stop, not a wake', async () => {
  const out = await mk().call('signals');
  assert.deepEqual([out.done, out.empty, out.notify, out.wake], [true, true, undefined, undefined]);
});

test('signals is a packet under 3 KiB that wakes the Lead', async () => {
  const w = mk();
  await w.call('scoreboard_sync');
  await w.call('digest_save', { opportunities: [ITEM.content, ITEM.product] });
  const out = await w.call('signals');
  assert.deepEqual([out.notify, out.wake], [true, true]);
  assert.ok(Buffer.byteLength(JSON.stringify(out.packet)) <= MAX_BYTES);
  assert.equal(out.packet.waiting.length, 1);
  assert.equal(out.packet.topics_queued, 1);
  assert.ok(out.packet.metrics.find(m => m.k === 'signups'));
  assert.ok(!JSON.stringify(out.packet).includes(KEY));
});

test('customer feedback is read by the Soot from the voc table; the packet only notes that it was', async () => {
  const w = mk();
  await w.call('scoreboard_sync');
  assert.equal((await w.call('signals', { voc: true })).packet.cs_voc, 'contract');
  assert.equal((await w.call('signals', { voc: false })).packet.cs_voc, undefined);
  const skill = readFileSync(new URL('../skills/weekly-opportunities/SKILL.md', import.meta.url), 'utf8');
  assert.match(skill, /scope: "team:<support team>", table: "voc"/);
  assert.match(skill, /signals \{voc: true\}/);
});

test('the packet stays under 3 KiB however long the history and the titles are', async () => {
  const w = mk();
  await w.call('scoreboard_sync');
  for (let i = 0; i < 4; i++) {
    await w.call('digest_save', { opportunities: Array.from({ length: 5 }, (_, j) => ({ ...ITEM.product, title: `Cơ hội rất dài số ${i}-${j} ` + 'x'.repeat(60), summary: ITEM.product.summary })) });
  }
  for (let i = 0; i < 60; i++) await w.store.insert('decisions', { stage: 'gate', opportunity_ref: `OP-${i}`, decision: 'go', by: 'person', stage: 'gate', target_outcome: 'signups', expected_delta: 10, at: new Date(w.now + i).toISOString() });
  const out = await w.call('signals');
  assert.ok(Buffer.byteLength(JSON.stringify(out.packet)) <= MAX_BYTES);
});

test('overview_view: a refused key is a code on its product; the read tool holds no credential and shows none', async () => {
  const w = mk('wrong-key');
  const out = await w.call('scoreboard_sync');
  assert.equal(out.ok, false);
  assert.match(out.note ?? out.message ?? JSON.stringify(out), /Khoá bảng số/);
  assert.equal((await w.call('overview_view', { project: 'shop' }, PAGE)).products[0].source_error, 'forbidden');
  const good = mk();
  await good.call('scoreboard_sync');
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

test('declared outcomes, needs and tools match what the code emits and reads', () => {
  assert.deepEqual(plugin.outcomes.map(o => o.id).sort(), ['opportunity_found', 'requirement_shipped']);
  assert.equal(plugin.needs, undefined, 'a shop owner is asked for no permission, so the Lead can make the Văn phòng team by itself');
  const names = plugin.tools.map(t => t.name);
  for (const t of ['decide', 'digest_save', 'handoff_events_apply', 'history_import', 'metrics_record', 'opportunities_card', 'overview_action', 'overview_view', 'review', 'scoreboard_sync', 'signals', 'topic_next', 'topic_sync']) assert.ok(names.includes(t), t);
  for (const t of ['builds_pull', 'team_watch', 'topics_pull', 'topic_report', 'parts_set', 'health_sync', 'page_view', 'page_action', 'goal_page_view', 'goal_page_action']) assert.ok(!names.includes(t), t);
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
