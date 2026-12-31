// Kho tài liệu mini app bundle (library): request bodies, outcomes and draft recovery.
// tests/ is not shipped in the plugin archive.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import Ajv2020 from 'ajv/dist/2020.js';
import * as M from '../src/model.js';
import { docTitle, readerIds, strings, STRINGS, writerLabel } from '../src/text.js';
import { build } from './build.mjs';

const page = new URL('../', import.meta.url);
const plugin = JSON.parse(await readFile(new URL('../../soot-plugin.json', import.meta.url), 'utf8'));
const bodies = JSON.parse(await readFile(new URL('bodies.json', import.meta.url), 'utf8'));
const tool = name => plugin.tools.find(t => t.name === name);

test('the page and the app share one body: legacy pools/query bodies pass, an unknown kind is refused with a reason', () => {
  const ajv = new Ajv2020({ strict: false });
  const params = { view: ajv.compile(tool('view').parameters), action: ajv.compile(tool('action').parameters) };
  for (const c of bodies) {
    const build = () => c.mode === 'view' ? M.viewBody(c.input.kind, c.input.input) : M.actionBody(c.input.kind, c.input.input);
    if (c.valid) {
      assert.deepEqual(build(), c.input, c.name);
      assert.ok(params[c.mode](c.input), `${c.name}: ${JSON.stringify(params[c.mode].errors)}`);
    } else {
      assert.throws(build, new RegExp(c.reason), c.name);
      assert.equal(params[c.mode](c.input), false, `${c.name}: the tool's kind enum refuses it too`);
    }
  }
  // The builders the page uses produce exactly the legacy shapes.
  assert.deepEqual(M.listPools(), bodies[0].input);
  assert.deepEqual(M.searchDocuments('lohi-support', 'hoan LT'), bodies[1].input);
  assert.deepEqual(M.poolDetail('lohi-support'), bodies[2].input);
  assert.deepEqual(M.requestStatus('lib-0123456789abcdef01234567'), bodies[3].input);
});

test('a document typed under a page address says so beside its writer, a fetched one does not', () => {
  const soot = { kind: 'soot', soot: 'lead' }, name = () => 'Lead';
  assert.equal(writerLabel({ ...soot, typed: true }, name), 'Bản ghi lại · Lead');
  assert.equal(writerLabel({ ...soot, typed: true }, name, strings('en')), 'Typed copy · Lead');
  assert.equal(writerLabel(soot, name), 'Lead');
});

test('the public switch sends one guarded pool_update and reads as plain words in both languages', async () => {
  const pool = { id: 'lohi-support', generation: 'g1', policy_revision: 3 };
  assert.deepEqual(M.setPublic(pool, true, 'lib-0123456789abcdef01234567'), bodies[5].input);
  assert.deepEqual(M.setPublic(pool, false, 'lib-0123456789abcdef01234567').input.public, false);
  for (const locale of ['vi', 'en']) {
    const t = strings(locale);
    for (const key of ['publicTitle', 'publicLabel', 'publicOn', 'publicOff', 'publicBadge', 'confirmPublicYes']) assert.ok(t[key].length > 3, `${locale}.${key}`);
    assert.match(t.confirmPublic('Giá'), /Giá/);
    assert.ok(t.saved.pool_update, `${locale}: the switch has its own saved notice`);
  }
  assert.match(strings('vi').publicLabel, /trợ lý trả lời khách/, 'the switch says who gets to read, not a mode');
  assert.doesNotMatch(strings('vi').publicOn + strings('vi').publicOff + strings('vi').confirmPublic('x'), /\b(pool|public|knowledge|reader)\b/i, 'no developer words on screen');
  const app = await readFile(new URL('app.js', page), 'utf8');
  assert.match(app, /id: 'pool-public', type: 'checkbox'/, 'the switch is in the shipped page');
  assert.match(app, /S\.confirm = \{ text: S\.t\.confirmPublic\(pool\.name\)/, 'turning it on asks first');
  assert.match(app, /showNews\(root\);\n\}/, 'a question or an outcome is scrolled into view: the button that raised it may be a long page below');
});

test('the declaration matches soot-pages v2: data.tab mini app, operator, a query that reads and an action, on stdin context', () => {
  const [p] = plugin.interface.miniapps;
  assert.deepEqual({ id: p.id, slot: p.slot, access: p.access, bundle: p.bundle }, { id: 'library', slot: 'data.tab', access: 'operator', bundle: 'page/' });
  assert.equal(plugin.interface.tool_area, undefined, 'the tool area is replaced by the mini app');
  assert.equal(tool(p.data.queries.view.tool).run.mode, 'read');
  assert.equal(tool(p.data.queries.view.tool).run.stdin, 'context');
  assert.equal(tool(p.data.actions.act.tool).run.stdin, 'context');
  assert.deepEqual(plugin.name, { vi: 'Màn quản lý kho tài liệu', en: 'Library' });
});

test('the bundle makes no network call and has no inline script or style (CSP default-src self, connect-src none)', async () => {
  const files = [...(await readdir(page)), ...(await readdir(new URL('src/', page))).map(n => 'src/' + n)];
  for (const name of files) {
    if (!/\.(js|html|css)$/.test(name)) continue;
    const text = await readFile(new URL(name, page), 'utf8');
    assert.doesNotMatch(text, /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|import\s*\(\s*['"]https?:/, name);
    assert.doesNotMatch(text, /https?:\/\/(?!www\.w3\.org)/, `${name} loads nothing remote`);
    // sandbox="allow-scripts" only: no form submission, no modal dialogs.
    assert.doesNotMatch(text, /h\('form'|<form|\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/, `${name} uses no form or modal`);
    if (name.endsWith('.html')) {
      assert.doesNotMatch(text, /<script(?![^>]*\bsrc=)[^>]*>/, 'no inline script');
      assert.doesNotMatch(text, /<style|\sstyle=|\son[a-z]+=/i, 'no inline style or handler');
      assert.doesNotMatch(text, /type="module"/, 'a sandboxed frame fetches module scripts with CORS; the page ships a classic script');
    }
  }
});

test('outcomes: a stale revision is a conflict that keeps the draft; 429 is busy; a lost answer is unknown; a resend replays', () => {
  const conflictOut = { ok: true, output: { status: 'error', code: 'conflict', message: 'revision conflict: document doc-1 changed' } };
  assert.equal(M.classify(conflictOut).state, 'conflict');
  assert.equal(M.classify({ ok: false, error: { code: 'tool_refused', message: 'revision conflict: reload' } }).state, 'conflict');
  assert.equal(M.classify({ ok: true, output: { status: 'error', code: 'rejected', message: 'internal address' } }).state, 'rejected');
  assert.equal(M.classify({ ok: false, error: { code: 'not_authorized', message: 'operator page' } }).state, 'rejected');
  assert.equal(M.classify({ ok: false, error: { code: 'busy', message: 'busy' } }).state, 'busy');
  assert.equal(M.classify({ ok: false, error: { code: 'request_in_flight', message: '' } }).state, 'unknown');
  // A lost answer may follow a write that ran: never 'rejected' (which drops the id).
  for (const code of ['result_unknown', 'unavailable', 'miniapp_call_failed', 'http_502', 'http_500']) {
    assert.equal(M.classify({ ok: false, error: { code, message: 'x' } }).state, 'unknown', code);
  }
  assert.equal(M.classify({ ok: false, error: { code: 'reloading', message: 'x' } }).state, 'busy');
  assert.equal(M.classify({ ok: false, error: { code: 'http_404', message: 'x' } }).state, 'rejected');
  assert.equal(M.classify({ ok: true, output: { status: 'failed', reason: 'x' } }).state, 'failed');
  const receipt = (at) => ({ request_id: 'lib-01234567', status: 'done', at });
  // Replay comes from the host's flag, not from comparing receipt time with the browser clock.
  const fresh = M.classify({ ok: true, output: { status: 'succeeded' }, receipt: receipt(new Date().toISOString()) });
  assert.deepEqual([fresh.state, fresh.replayed], ['done', false]);
  const skewed = M.classify({ ok: true, output: { status: 'succeeded' }, receipt: receipt(new Date(Date.now() - 3600e3).toISOString()) });
  assert.equal(skewed.replayed, false, 'an old-looking receipt time alone is not a replay');
  const flagged = M.classify({ ok: true, output: { status: 'succeeded' }, receipt: { ...receipt(new Date().toISOString()), replayed: true } });
  assert.deepEqual([flagged.state, flagged.replayed], ['done', true]);
  assert.equal(M.classify({ ok: true, output: { status: 'succeeded', replay: true } }).replayed, true);
});

test('a lost response replayed by the same request id saves exactly once', async () => {
  // The kit's soot.run in front of a host that keeps receipts by request id (contract miniapps §3).
  const receipts = new Map(), sent = []; let writes = 0, drop = true;
  const action = async (input, { request_id }) => {
    sent.push(request_id);
    let output = receipts.get(request_id);
    if (!output) { writes++; output = { status: 'succeeded', request_id }; receipts.set(request_id, output); }
    else output = { ...output, replay: true };
    if (drop) { drop = false; throw Object.assign(new Error('Soot chưa trả lời kịp.'), { code: 'timeout' }); }
    return { output, receipt: { request_id, status: 'done', at: new Date().toISOString(), ...(output.replay ? { replayed: true } : {}) } };
  };
  const id = M.randomID('lib');
  assert.match(id, /^[A-Za-z0-9_-]{8,64}$/);
  const body = M.saveDocument({ pool: 'p', id: 'doc-1', title: 'T', content: 'body', tags: [], revision: 0, generation: 'g' }, id);
  const send = () => M.outcome(action(body, { request_id: id }));
  assert.equal(M.classify(await send()).state, 'unknown');
  const c = M.classify(await send());
  assert.deepEqual([c.state, c.replayed, writes], ['done', true, 1]);
  assert.deepEqual(sent, [id, id]);
});

test('a view answer that says error is thrown with its code', () => {
  assert.throws(() => M.viewOutput({ status: 'error', code: 'conflict', message: 'x' }), e => e.code === 'conflict');
  assert.deepEqual(M.viewOutput({ pools: [] }), { pools: [] });
});

test('draft recovery keeps the request id and metadata only, and survives blocked storage', () => {
  const store = new Map();
  const storage = () => ({ setItem: (k, v) => store.set(k, v), getItem: k => store.get(k) ?? null, removeItem: k => store.delete(k) });
  const body = M.saveDocument({ pool: 'lohi-support', id: 'doc-1', title: 'Bí mật', content: 'NỘI DUNG RIÊNG', tags: [], revision: 7, generation: 'g' }, 'lib-0123456789abcdef');
  const pending = { request_id: 'lib-0123456789abcdef', kind: 'write', action: 'upsert', pool: 'lohi-support', at: '2026-11-01T00:00:00Z', body, token: 'sps_secret' };
  assert.equal(M.remember(storage, pending), true);
  const raw = store.get(M.RECOVERY_KEY);
  assert.deepEqual(Object.keys(JSON.parse(raw)).sort(), ['action', 'at', 'kind', 'pool', 'request_id']);
  assert.doesNotMatch(raw, /NỘI DUNG|Bí mật|sps_|doc-1/);
  assert.deepEqual(M.recall(storage), { request_id: 'lib-0123456789abcdef', kind: 'write', action: 'upsert', pool: 'lohi-support', at: '2026-11-01T00:00:00Z' });
  store.set(M.RECOVERY_KEY, JSON.stringify({ request_id: 'short', kind: 'write', action: 'upsert', pool: 'p' }));
  assert.equal(M.recall(storage), null, 'an invalid record cannot start or replay work');
  store.set(M.RECOVERY_KEY, '{not json');
  assert.equal(M.recall(storage), null);
  assert.equal(M.remember(storage, null), true);
  assert.equal(store.has(M.RECOVERY_KEY), false);
  const blocked = () => { throw new DOMException('denied', 'SecurityError'); };
  assert.equal(M.remember(blocked, pending), false);
  assert.equal(M.recall(blocked), null);
  assert.equal(M.remember(() => undefined, pending), false);
});

test('the first document makes its collection with the readers the person chose, and saying saved says who reads it', async () => {
  assert.equal('public' in M.createPool({ pool: 'c1', name: 'Nội bộ' }, 'lib-0123456789abcdef01234567').input, false, 'the service refuses public at creation: it is opened by its own change');
  assert.equal(strings('vi').savedFor(['Lead']), 'Đã lưu. Chỉ Lead đọc được.');
  const app = await readFile(new URL('app.js', page), 'utf8');
  assert.match(app, /const next = S\.after\.shift\(\)/, 'made, opened, then the document, on one press');
  assert.doesNotMatch(app, /Cài đặt › Quyền hạn|Settings › Permissions/, 'no page is named that the app does not have');
});

test('labels are localized in Vietnamese and English with the same keys; titles and readers read as people see them', () => {
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.vi).sort());
  assert.equal(strings('en').title, 'Library');
  assert.equal(strings('fr').title, 'Kho tài liệu');
  assert.equal(docTitle('soot://radar/radar-2026-10-14.md'), 'Radar 2026-10-14');
  assert.equal(docTitle('', ''), 'Tài liệu chưa đặt tên');
  assert.deepEqual(readerIds({ host_managers: ['lead'], bound_soots: ['a', 'b'], grants: { a: 'read' }, effective_team_grants: { cs: 'read' }, teams: { cs: ['c'] } }).sort(), ['a', 'c', 'lead']);
});

test('the shipped classic app.js is the current build of src/ and parses as a classic script', async () => {
  const built = await build();
  assert.equal(await readFile(new URL('app.js', page), 'utf8'), built, 'run node plugins/data-pool-console/page/tests/build.mjs');
  assert.doesNotThrow(() => new Function(built));
});

test('B20: behind a host the draft record rides draft.get/set/clear; sessionStorage is the fallback only without a host', async () => {
  const calls = [];
  let held = null;
  const io = async (kind, value) => {
    calls.push(kind);
    if (kind === 'draft.set') { held = value; return { ok: true, output: { saved: true } }; }
    if (kind === 'draft.clear') { held = null; return { ok: true, output: { cleared: true } }; }
    return { ok: true, output: { value: held } };
  };
  const throwing = () => { throw new DOMException('denied', 'SecurityError'); };
  const pending = { request_id: 'lib-0123456789abcdef', kind: 'write', action: 'upsert', pool: 'lohi-support', at: '2026-11-01T00:00:00Z', body: { secret: 'NỘI DUNG' } };
  assert.equal(await M.rememberDraft(io, throwing, pending), true, 'a blocked sessionStorage does not matter behind a host');
  assert.deepEqual(Object.keys(held).sort(), ['action', 'at', 'kind', 'pool', 'request_id']);
  assert.deepEqual(await M.recallDraft(io, throwing), M.recoveryRecord(pending));
  held = { request_id: 'short' };
  assert.equal(await M.recallDraft(io, throwing), null, 'an invalid record cannot start work');
  assert.equal(await M.rememberDraft(io, throwing, null), true);
  assert.deepEqual(calls, ['draft.set', 'draft.get', 'draft.get', 'draft.clear']);
  const refusing = async () => ({ ok: false });
  assert.equal(await M.rememberDraft(refusing, throwing, pending), false);
  const store = new Map();
  const storage = () => ({ setItem: (k, v) => store.set(k, v), getItem: k => store.get(k) ?? null, removeItem: k => store.delete(k) });
  assert.equal(await M.rememberDraft(undefined, storage, pending), true);
  assert.deepEqual(await M.recallDraft(undefined, storage), M.recoveryRecord(pending));
});

test('E6: the page has no h1 of its own (the app owns it) and B21: it declares the knowledge capability', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8') + readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /h\('h1'|<h1/);
  const plugin = JSON.parse(readFileSync(new URL('../../soot-plugin.json', import.meta.url), 'utf8'));
  const miniapp = plugin.interface.miniapps[0];
  assert.deepEqual([miniapp.slot, miniapp.provides], ['data.tab', ['knowledge']]);
});

/** The shipped page in a small fake DOM: one collection with one document, `save` answering each save. */
async function openPage({ save, read = () => ({ revision: 1, content: 'cũ' }) }) {
  const { runInNewContext } = await import('node:vm');
  class Node {
    constructor(tag) { Object.assign(this, { tag, nodeType: 1, kids: [], on: {}, className: '', id: '', value: '', disabled: false, type: '' }); }
    append(...list) { for (const k of list) this.kids.push(k?.nodeType ? k : { nodeType: 3, textContent: String(k) }); }
    replaceChildren(...list) { this.kids = []; this.append(...list); }
    addEventListener(type, fn) { (this.on[type] ??= []).push(fn); }
    setAttribute(k, v) { this[k] = v; }
    focus() {} querySelector() { return null; }
    get textContent() { return this.kids.map(k => k.textContent).join(''); }
    get all() { return this.kids.filter(k => k.nodeType === 1).flatMap(k => [k, ...k.all]); }
  }
  const app = new Node('div'), sent = [], pool = { id: 'c1', name: 'Bộ A', generation: 'g1', policy_revision: 1 };
  const doc = revision => ({ id: 'd1', title: 'Bảng giá', revision, updated_at: '2026-12-30T00:00:00Z' });
  const answers = { overview: () => ({ limits: { inline_content_bytes: 12288 } }), pools: i => (i.pool ? { pool, documents: 1, host_managers: ['lead'] } : { pools: [pool] }),
    query: i => { if (i.action === 'list') return { documents: [doc(1)] }; const r = read(sent.length); return r.message ? { status: 'error', code: 'rejected', ...r } : { document: doc(r.revision), content: r.content, complete: true, next_offset: 1 }; } };
  const soot = { ready: f => f({ locale: 'vi' }), cached: () => undefined, live: f => f(),
    view: async (_, { args }) => { if (!answers[args.kind]) throw new Error('no drafts here'); return answers[args.kind](args.input ?? {}); },
    run: async (_, body) => { sent.push(body.input); return { output: save(body.input) }; } };
  const document = { getElementById: id => (id === 'app' ? app : app.all.find(n => n.id === id) ?? null), createElement: tag => new Node(tag), querySelectorAll: () => [], querySelector: () => null, documentElement: {} };
  const window = { soot, addEventListener() {} }; window.parent = {};
  runInNewContext(await readFile(new URL('app.js', page), 'utf8'), { window, document, crypto, TextEncoder, setTimeout, clearTimeout, console, navigator: {} });
  const settle = () => new Promise(r => setTimeout(r, 20));
  await settle();
  const buttons = () => app.all.filter(n => n.tag === 'button');
  return { sent, text: () => app.textContent, labels: () => buttons().filter(b => !b.disabled).map(b => b.textContent),
    press: async label => { const b = buttons().find(n => n.textContent.startsWith(label) && !n.disabled); assert.ok(b, `no button "${label}"`); for (const f of b.on.click) f({}); await settle(); } };
}
const EDITED = { status: 'error', code: 'conflict', message: 'document d1 is at revision 2, not 1; read it again' };
const DELETED = { status: 'error', code: 'rejected', message: 'document d1 does not exist yet; omit expected_revision to create it' };

test('after somebody else saved first, the edit can be given up, before and after reading their version', async () => {
  for (const look of [false, true]) {
    const p = await openPage({ save: () => EDITED, read: saves => ({ revision: saves ? 2 : 1, content: 'x' }) });
    await p.press('Bảng giá'); await p.press('Sửa'); await p.press('Lưu');
    assert.match(p.text(), /Có người vừa lưu bản mới/);
    if (look) await p.press('Xem bản mới nhất');
    await p.press('Hủy');
    assert.doesNotMatch(p.text(), /Có người vừa lưu|Bản của bạn/);
    assert.ok(p.labels().some(l => l.startsWith('Bảng giá')), 'back at the list, whose tabs work again');
    assert.ok(p.labels().includes('Hoạt động'));
  }
});

test('a document deleted under an edit is said, and the edit can be saved as a new document', async () => {
  const p = await openPage({ save: i => (i.expected_revision ? DELETED : { status: 'succeeded', document: { id: 'd1', revision: 1 } }) });
  await p.press('Bảng giá'); await p.press('Sửa'); await p.press('Lưu');
  assert.match(p.text(), /Tài liệu này vừa bị xóa/);
  await p.press('Lưu thành tài liệu mới');
  assert.deepEqual(p.sent.map(i => [i.expected_revision, i.content]), [[1, 'cũ'], [0, 'cũ']]);
  assert.notEqual(p.sent[0].request_id, p.sent[1].request_id);
  assert.doesNotMatch(p.text(), /vừa bị xóa/);
});

test('deleted after a conflict: reading the newest version says so instead of leaving nothing to press', async () => {
  const p = await openPage({ save: i => (i.expected_revision ? EDITED : { status: 'succeeded', document: { id: 'd1', revision: 1 } }), read: saves => (saves ? { message: 'document d1 is not in collection c1; list the collection to find it, or create it with an upsert that omits expected_revision' } : { revision: 1, content: 'cũ' }) });
  await p.press('Bảng giá'); await p.press('Sửa'); await p.press('Lưu'); await p.press('Xem bản mới nhất');
  assert.match(p.text(), /Tài liệu này vừa bị xóa/);
  await p.press('Lưu thành tài liệu mới');
  assert.equal(p.sent[1].expected_revision, 0);
});
