// The review window on the desk (ticket bs-taau2qlz, M3): the phases of a scheduled post at the lock edge, the row and
// sheet words for each, the owner's edit and Lưu against the real tools (the save, and every refusal it can meet: guard,
// lock, conflict, time, cover), the window setting on Kênh đăng and its validation, and what the sheet says of a
// posted video (the track, the pinned link). Hubless, on the in-memory store; the page clock is frozen and moved by the
// test. tests/ is not shipped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import Ajv2020 from 'ajv/dist/2020.js';
import * as R from '../src/review.js';
import { mount, text } from './fake-dom.mjs';
import { world, T0 } from '../../tests/desk-world.mjs';

const script = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const plugin = JSON.parse(await readFile(new URL('../../soot-plugin.json', import.meta.url), 'utf8'));
const actionOK = new Ajv2020({ strict: false }).compile(plugin.tools.find(t => t.name === 'page_action').parameters);
const MIN = 60_000, H = 60 * MIN;
const iso = ms => new Date(ms).toISOString();
const BODY = 'Chín bộ tiên hiệp đáng đọc năm nay, mỗi bộ một lý do riêng.';
const NEW_BODY = 'Chín bộ tiên hiệp đáng đọc tuần này, mỗi bộ một lý do riêng.';
const err = (code, message) => ({ error: { code, message } });

/** A hubless desk with one X post queued 3 hours from T0 (09:00 VN, so the slot is 12:00 and the lock 11:45). */
async function setup({ window } = {}) {
  const w = await world({ hub: false });
  const page = (op, input = {}) => w.call('page_action', { op, request_id: `r-${Math.random()}`, ...input }, { page: { page: 'desk' } });
  await w.call('channels_setup', { channels: [{ id: 'x-lohi', account: 'lohi2com' }], quiet_hours: { from: '23:00', to: '07:00', tz: 'Asia/Ho_Chi_Minh' } });
  await page('resume', { channel: 'x-lohi' });
  if (window) await page('review_window', window);
  const d = await w.call('draft_save', { request_id: 'q-1', kind: 'social', channel: 'x-lohi', body: BODY });
  await w.call('check', { id: d.id, revision: d.revision, verdict: 'pass', reasons: [] });
  const slot = T0 + 3 * H;
  await w.call('schedule', { id: d.id, scheduled_at: iso(slot) });
  return { w, page, id: d.id, slot, lock: slot - 15 * MIN };
}

/**
 * The page over the world. The page's clock is `d.doc.__now` (frozen at T0 until a test moves it). `answer(c)` may answer a
 * call first (undefined falls through to the real tools); `patch(input, out)` may change a view answer.
 */
async function desk(w, page, { answer, patch } = {}) {
  const clock = `{ const R = Date; globalThis.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(document.__now); } static now() { return document.__now; } }; }\n`;
  const d = mount(clock + script, async (c) => {
    if (c.mode === 'action') assert.ok(actionOK(c.input), `${JSON.stringify(c.input)} ${JSON.stringify(actionOK.errors)}`);
    const mine = await answer?.(c);
    if (mine !== undefined) return mine;
    if (c.mode === 'view' && c.input === 'approvals') return { approvals: [], total: 0 };
    if (c.mode === 'view') { const out = await w.view(c.input); return patch ? patch(c.input, out) : out; }
    if (c.mode === 'action') return { output: await w.call('page_action', c.input, { page: { page: 'desk' } }).catch(e => err(e.code ?? 'failed', e.message)) };
    throw new Error(c.mode);
  });
  d.doc.__now = T0;
  // JSON clones: the page's objects come from another realm, which deepEqual tells apart
  d.sent = () => d.calls.filter(c => c.mode === 'action').map(c => JSON.parse(JSON.stringify(c.input)));
  d.edits = () => d.sent().filter(c => c.op === 'edit');
  await d.flush();
  return d;
}
const press = async (d, el) => { assert.ok(el, 'element to press'); el.click(); await d.flush(); };
const k = (d, key) => d.find(`[data-k="${key}"]`);
/** Every element whose data-k starts with `pre` (the fake DOM has no prefix selector). */
const starts = (d, pre) => d.all('[data-k]').filter(e => e.getAttribute('data-k').startsWith(pre));
const main = d => text(d.app.children[0]);
const sheet = d => text(d.app.children[1]);
const toasts = d => text(d.app.children[2]);
const type = async (d, el, v) => { el.value = v; el.dispatch('input'); await d.flush(); };
const rowOf = (d, re) => d.all('.mk-row.click').find(r => re.test(text(r)));
async function openSheet(d, re = /Chín bộ/) {
  await press(d, k(d, 'tab:content'));
  await press(d, rowOf(d, re));
}
/** Move the page clock and let the desk read again (the live refresh). */
const tickTo = async (d, ms) => { d.doc.__now = ms; d.refresh(); await d.flush(); };

// ---------- phases ----------

test('phases: open until the lock, locked at the lock edge, the server\'s word wins, held and posted say so, no window is none', async () => {
  const { w, id, slot, lock } = await setup();
  const item = await w.view({ view: 'item', ref: id });
  const row = (await w.view({ view: 'content', stage: 'scheduled' })).items.find(i => i.ref === id);
  for (const it of [item, row]) {
    assert.deepEqual([R.phaseOf(it, lock - 25 * MIN).phase, R.phaseOf(it, lock - 25 * MIN).left], ['open', 25]);
    assert.deepEqual([R.phaseOf(it, lock - 1).phase, R.phaseOf(it, lock - 1).left], ['open', 1], 'a started minute still counts');
    assert.equal(R.phaseOf(it, lock).phase, 'locked', 'exactly at the lock is locked');
    assert.equal(R.phaseOf(it, slot + MIN).phase, 'locked');
    assert.equal(R.phaseOf({ ...it, review: { ...it.review, state: 'locked' } }, lock - H).phase, 'locked', 'the server locked it (the Poster took it early)');
  }
  assert.equal(R.rowLock(row, lock - 25 * MIN).text, 'Còn sửa được đến 11:45 · còn 25 phút');
  assert.equal(R.rowLock(row, lock - 25 * MIN).tone, 'wait');
  assert.equal(R.rowLock(row, lock - 3 * H).text, 'Còn sửa được đến 11:45');
  assert.equal(R.rowLock(row, lock - 3 * H).tone, 'idle');
  assert.deepEqual(R.rowLock(row, lock), { text: 'Đã khóa · Soot sắp đăng', icon: 'lock', tone: 'idle' });
  assert.deepEqual(R.tlLock(row, lock - 3 * H).slice(0, 1), ['sửa được đến 11:45']);
  assert.deepEqual(R.tlLock(row, lock).slice(0, 1), ['đã khóa, Soot sắp đăng']);
  const words = R.stateWords(item, lock - 25 * MIN);
  assert.match(`${words.head} ${words.rest}`, /^Lên 12:00 hôm nay còn sửa được đến 11:45 \(còn 25 phút\)$/);
  assert.match(R.stateWords(item, lock).rest, /Soot sắp đăng lúc 12:00/);
  // held: the guard stopped it at claim; the slot is gone, the reason stays
  const held = { ...item, state: 'held', review: { ...item.review, state: 'held', slot_at: null, lock_at: null, refusal: { code: 'fact_unsourced', reason: 'Giá không có trong số liệu.' } }, plan: [{ ...item.plan[0], state: 'held', at: iso(slot - H) }] };
  assert.equal(R.phaseOf(held, lock + H).phase, 'held');
  assert.equal(R.rowLock(held, T0).icon, 'alert');
  assert.match(R.stateWords(held, T0).rest, /bị chặn lúc 11:00/);
  assert.equal(R.phaseOf({ ...held, review: { ...held.review, refusal: null } }, T0).phase, 'none', 'held without a reason is not drawn as held');
  assert.equal(R.phaseOf({ ...item, state: 'posted', plan: [{ ...item.plan[0], state: 'posted' }] }, T0).phase, 'posted');
  assert.equal(R.phaseOf({ ...item, plan: [{ ...item.plan[0], state: 'publishing' }] }, T0).phase, 'publishing');
  // a bundle or hub item has no window: the desk keeps its own words
  const { review, ...bundle } = item;
  assert.equal(R.phaseOf(bundle, T0).phase, 'none');
  assert.equal(R.rowLock(bundle, T0), null);
  assert.equal(R.stateWords(bundle, T0), null);
});

test('the Sắp lên row and the sheet follow the clock: open with minutes left, then locked and read-only with Dừng', async () => {
  const { w, page, lock } = await setup();
  const d = await desk(w, page);
  await press(d, k(d, 'tab:content'));
  assert.match(text(rowOf(d, /Chín bộ/)), /Còn sửa được đến 11:45/);
  await tickTo(d, lock - 25 * MIN);
  assert.match(text(rowOf(d, /Chín bộ/)), /Còn sửa được đến 11:45 · còn 25 phút/);
  assert.ok(rowOf(d, /Chín bộ/).querySelector('.mk-lock.wait'), 'under an hour left reads in the wait tone');
  await press(d, rowOf(d, /Chín bộ/));
  assert.match(sheet(d), /Lên 12:00 hôm nay.*còn sửa được đến 11:45 \(còn 25 phút\)/);
  assert.match(sheet(d), /Đã duyệt bản này\./);
  assert.ok(k(d, 'ed:edit'), 'Sửa on the post card');
  assert.equal(k(d, 'ed:save'), null, 'nothing to save while nothing changed');
  assert.ok(k(d, 'ed:time'), 'Đổi giờ');
  // the lock passes while the sheet is open
  await tickTo(d, lock);
  assert.match(sheet(d), /Đã khóa.*Soot sắp đăng lúc 12:00/);
  assert.match(sheet(d), /Khóa từ 11:45 để Soot đăng đúng bản bạn thấy\./);
  assert.equal(k(d, 'ed:edit'), null);
  assert.equal(k(d, 'ed:time'), null);
  assert.ok(starts(d, 'stop:')[0], 'Dừng stays until the Poster takes the post');
  assert.match(text(rowOf(d, /Chín bộ/) ?? d.app), /Đã khóa · Soot sắp đăng/);
});

// ---------- the owner's edit ----------

test('edit: typing shows Lưu bản này; saving sends only the words, the post\'s revision, and the owner approval stands', async () => {
  const { w, page, id } = await setup();
  const d = await desk(w, page);
  await openSheet(d);
  await press(d, k(d, 'ed:edit'));
  assert.equal(d.find('#ed-cap').value, BODY);
  assert.equal(k(d, 'ed:save'), null);
  await type(d, d.find('#ed-cap'), NEW_BODY.slice(0, -1));
  assert.match(sheet(d), /Lưu là bạn duyệt bản này\. Soot đăng đúng bản này lúc 12:00\./);
  assert.ok(k(d, 'ed:undo'));
  assert.equal(k(d, 'ed:save').getAttribute('class').includes('primary'), true);
  const ta = d.find('#ed-cap');
  await type(d, ta, NEW_BODY);
  assert.ok(d.find('#ed-cap') === ta, 'typing on a dirty sheet does not rebuild the field under the caret');
  await press(d, k(d, 'ed:save'));
  assert.deepEqual(d.edits().map(c => Object.keys(c).sort()), [['op', 'ref', 'request_id', 'revision', 'text']]);
  assert.deepEqual([d.edits()[0].ref, d.edits()[0].revision, d.edits()[0].text], [id, 1, NEW_BODY]);
  assert.match(toasts(d), /Đã lưu và duyệt bản này\. Lên 12:00 hôm nay\./);
  const saved = w.store.data.posts.find(p => p.ref === id);
  assert.deepEqual([saved.body, saved.revision], [NEW_BODY, 2]);
  assert.deepEqual(w.store.data.checks.at(-1).checker_soot, 'owner');
  assert.match(sheet(d), /Chín bộ tiên hiệp đáng đọc tuần này/);
  assert.match(sheet(d), /bạn sửa lúc/);
  assert.equal(k(d, 'ed:save'), null, 'clean again');
});

test('edit: Bỏ thay đổi drops the draft; closing a dirty sheet asks first and keeps the approved version', async () => {
  const { w, page } = await setup();
  const d = await desk(w, page);
  await openSheet(d);
  await press(d, k(d, 'ed:edit'));
  await type(d, d.find('#ed-cap'), NEW_BODY);
  await press(d, k(d, 'ed:undo'));
  assert.match(sheet(d), new RegExp(BODY.slice(0, 20)));
  assert.equal(k(d, 'ed:save'), null);
  await press(d, k(d, 'ed:edit'));
  await type(d, d.find('#ed-cap'), NEW_BODY);
  await press(d, d.find('[aria-label="Đóng"]'));
  assert.match(sheet(d), /Bỏ phần đã sửa\? Bản đã duyệt vẫn lên như cũ\./);
  await press(d, k(d, 'ed:stay'));
  assert.equal(d.find('#ed-cap').value, NEW_BODY, 'the words are still there');
  await press(d, d.find('[aria-label="Đóng"]'));
  await press(d, k(d, 'ed:drop'));
  assert.equal(sheet(d), '', 'the sheet closed');
  assert.equal(d.edits().length, 0);
});

test('save refused by the guard: the reason is shown verbatim under the words, nothing typed is lost, nothing changed', async () => {
  const { w, page, id } = await setup();
  const d = await desk(w, page);
  await openSheet(d);
  await press(d, k(d, 'ed:edit'));
  const bad = 'Gói đọc chỉ 49k một tháng, mua ngay hôm nay.';
  await type(d, d.find('#ed-cap'), bad);
  await press(d, k(d, 'ed:save'));
  const why = d.find('#ed-cap-why');
  assert.match(text(why), /Chưa lưu: .*49k.* Bản cũ vẫn lên 12:00 hôm nay\./);
  assert.equal(d.find('#ed-cap').getAttribute('aria-invalid'), 'true');
  assert.equal(d.find('#ed-cap').value, bad);
  assert.equal(toasts(d), '', 'the refusal sits on the words, not in a toast');
  assert.equal(why.querySelector('.err').getAttribute('role'), 'alert', 'a screen reader hears the refusal');
  assert.equal(d.doc.activeElement?.id, 'ed-cap', 'focus goes back to the words to fix');
  assert.deepEqual([w.store.data.posts.find(p => p.ref === id).body, w.store.data.posts.find(p => p.ref === id).revision], [BODY, 1]);
  // fix the words and save again
  await type(d, d.find('#ed-cap'), NEW_BODY);
  assert.doesNotMatch(text(d.find('#ed-cap-why')), /Chưa lưu/);
  await press(d, k(d, 'ed:save'));
  assert.equal(w.store.data.posts.find(p => p.ref === id).revision, 2);
});

test('save after the lock: the sheet turns read-only at once, the typed words stay to copy, Dừng is still offered', async () => {
  const { w, page, id, lock } = await setup();
  const d = await desk(w, page);
  await openSheet(d);
  await press(d, k(d, 'ed:edit'));
  await type(d, d.find('#ed-cap'), NEW_BODY);
  w.now = lock + MIN; // the server's clock passes the lock; the page's still reads open
  await press(d, k(d, 'ed:save'));
  assert.match(sheet(d), /Chưa lưu: bài đã khóa/);
  assert.match(sheet(d), /Soot đăng bản đã duyệt trước đó lúc 12:00\. Không muốn bản đó lên thì bấm Dừng, không đăng\./);
  assert.ok(k(d, 'ed:keep'), 'Chép chữ mới');
  assert.equal(k(d, 'ed:save'), null);
  assert.ok(starts(d, 'stop:')[0]);
  assert.equal(w.store.data.posts.find(p => p.ref === id).body, BODY);
});

test('save when the post changed elsewhere: conflict says so, keeps the words, Tải lại loads the new version', async () => {
  const { w, page, id } = await setup();
  const d = await desk(w, page);
  await openSheet(d);
  await press(d, k(d, 'ed:edit'));
  await type(d, d.find('#ed-cap'), NEW_BODY);
  // another writer moves the post to revision 5
  const p = w.store.data.posts.find(x => x.ref === id);
  p.body = 'Bản của biên tập.'; p.revision = 5;
  await press(d, k(d, 'ed:save'));
  assert.match(sheet(d), /Chưa lưu: bài vừa đổi/);
  assert.equal(d.doc.activeElement?.getAttribute('data-k'), 'ed:reloadpost', 'focus lands on Tải lại, the next step');
  assert.ok(k(d, 'ed:keep'));
  assert.equal(w.store.data.posts.find(x => x.ref === id).body, 'Bản của biên tập.');
  await press(d, k(d, 'ed:reloadpost'));
  assert.match(sheet(d), /Bản của biên tập\./);
  assert.equal(k(d, 'ed:save'), null);
});

test('time: a slot chip or a time of the owner\'s goes with the save; a time the server refuses is said under the chips', async () => {
  const { w, page, id } = await setup();
  const d = await desk(w, page);
  await openSheet(d);
  await press(d, k(d, 'ed:time'));
  assert.ok(starts(d, 'ed:slot:').length >= 1, 'the channel\'s free slots as chips');
  assert.ok(k(d, 'ed:custom'));
  // 23:30 the same day is inside the quiet hours: the server refuses, the page says its words
  await press(d, k(d, 'ed:custom'));
  const free = d.find('#ed-at');
  free.value = '2026-11-24T23:30';
  free.dispatch('change');
  await d.flush();
  assert.ok(k(d, 'ed:save'));
  await press(d, k(d, 'ed:save'));
  assert.match(sheet(d), /giờ yên 23:00–07:00/);
  assert.equal(w.store.data.queue.find(q => q.post === id).scheduled_at, iso(T0 + 3 * H), 'the slot did not move');
  // a time inside the lock is refused on the page, before any call
  const before = d.edits().length;
  free.value = '2026-11-24T09:10';
  free.dispatch('change');
  await d.flush();
  assert.match(sheet(d), /Chọn giờ sau 09:16: bài khóa 15 phút trước giờ đăng\./);
  assert.equal(d.edits().length, before);
  // a free slot saves
  await press(d, starts(d, 'ed:slot:')[0]);
  await press(d, k(d, 'ed:save'));
  assert.equal(d.edits().at(-1).at !== undefined && d.edits().at(-1).text === undefined, true, 'only the time was sent');
  assert.notEqual(w.store.data.queue.find(q => q.post === id).scheduled_at, iso(T0 + 3 * H));
  assert.match(toasts(d), /Đã lưu và duyệt bản này\. Lên /);
});

test('video: the cover and the TikTok music go with the save; cover_refused is said in the picker; a named track needs its name', async () => {
  const { w, page, id } = await setup();
  const COVERS = [{ root: 'MARKETING_ROOT', path: 'c/cover.jpg', at_s: 0, kind: 'first' }, { root: 'MARKETING_ROOT', path: 'c/spot-1.jpg', at_s: 3, kind: 'frame' }];
  const asVideo = (input, out) => (out.view === 'item' && out.ref === id
    ? { ...out, format: 'video', plan: [{ ...out.plan[0], channel: 'tiktok' }], video: { covers: COVERS, cover: null, images: [{ root: 'MARKETING_ROOT', path: 'c/mine.png' }], music: { mode: 'auto', track: '' }, link: 'https://lohi2.com/x', max: 2200, result: null, tiktok: { caption: BODY } } }
    : out);
  const refuse = { code: 'cover_refused', message: 'Tệp này không phải ảnh jpg, png hoặc webp.' };
  const d = await desk(w, page, { patch: asVideo, answer: (c) => (c.mode === 'action' && c.input.op === 'edit' ? { output: err(refuse.code, refuse.message) } : undefined) });
  await openSheet(d);
  assert.match(sheet(d), /Ảnh bìa/);
  assert.ok(k(d, 'ed:cover:0') && k(d, 'ed:cover:1') && k(d, 'ed:own'), 'two frames and Ảnh của bạn');
  assert.equal(k(d, 'ed:cover:0').getAttribute('aria-label'), 'Khung đầu');
  assert.equal(k(d, 'ed:cover:1').getAttribute('aria-label'), 'Khung 0:03');
  assert.match(sheet(d), /Nhạc.*Soot chọn.*Nhạc gốc.*Bài cụ thể/);
  assert.match(sheet(d), /sẽ ghim ở bình luận/, 'the link goes in the pinned comment on TikTok');
  await press(d, k(d, 'ed:cover:1'));
  assert.equal(k(d, 'ed:cover:1').getAttribute('aria-pressed'), 'true');
  await press(d, k(d, 'ed:music:track'));
  await press(d, k(d, 'ed:save'));
  assert.match(sheet(d), /Gõ tên bài, hoặc chọn Soot chọn\./, 'a named track needs its name');
  assert.equal(d.edits().length, 0);
  await type(d, d.find('#ed-track'), ' Lối Nhỏ ');
  await press(d, k(d, 'ed:save'));
  assert.deepEqual(d.edits()[0].cover, { root: 'MARKETING_ROOT', path: 'c/spot-1.jpg' });
  assert.deepEqual(d.edits()[0].music, { mode: 'track', track: 'Lối Nhỏ' });
  assert.equal(d.edits()[0].text, undefined, 'the words did not change');
  assert.equal(d.edits()[0].ref, id);
  // the server said cover_refused: the picker opens on the reason, the choices stay
  assert.match(sheet(d), /Tệp này không phải ảnh jpg, png hoặc webp\./);
  assert.ok(k(d, 'ed:picker'), 'the own-image picker is open on the reason');
  assert.equal(k(d, 'ed:save') !== null, true, 'still dirty, still savable');
  assert.equal(toasts(d), '');
});

test('after a save the sheet shows the saved cover and music at once, not the old ones (QA run 1, Q4/Q5)', async () => {
  const { w, page, id } = await setup();
  const COVERS = [{ root: 'MARKETING_ROOT', path: 'c/cover.jpg', at_s: 0, kind: 'first' }, { root: 'MARKETING_ROOT', path: 'c/spot-1.jpg', at_s: 3, kind: 'frame' }];
  const saved = { cover: null, music: { mode: 'auto', track: '' } };
  const asVideo = (input, out) => (out.view === 'item' && out.ref === id
    ? { ...out, format: 'video', plan: [{ ...out.plan[0], channel: 'tiktok' }], video: { covers: COVERS, cover: saved.cover, images: [], music: saved.music, link: null, max: 2200, result: null, tiktok: { caption: BODY } } }
    : out);
  const onEdit = (c) => {
    if (c.mode !== 'action' || c.input.op !== 'edit') return undefined;
    saved.cover = { ...c.input.cover, by: 'owner' };
    saved.music = c.input.music;
    return { output: { ok: true, op: 'edit', ref: id, revision: 2 } };
  };
  const d = await desk(w, page, { patch: asVideo, answer: onEdit });
  await openSheet(d);
  await press(d, k(d, 'ed:cover:1'));
  await press(d, k(d, 'ed:music:original'));
  await press(d, k(d, 'ed:save'));
  assert.equal(d.edits().length, 1);
  assert.equal(k(d, 'ed:save'), null, 'clean after the save');
  assert.equal(k(d, 'ed:cover:1').getAttribute('aria-pressed'), 'true', 'the saved cover is the chosen tile');
  assert.equal(k(d, 'ed:music:original').getAttribute('aria-pressed'), 'true', 'Nhạc gốc is what is saved');
  assert.equal(k(d, 'ed:music:auto')?.getAttribute('aria-pressed') ?? 'false', 'false');
});

test('keyboard: a choice that redraws the sheet keeps focus on that control, or on the sheet title when it is gone (QA run 3, A1)', async () => {
  const { w, page } = await setup();
  const d = await desk(w, page);
  await openSheet(d);
  const keyPress = async (key) => { const el = k(d, key); assert.ok(el, key); el.focus(); el.click(); await d.flush(); };
  await keyPress('ed:time');
  const chip = starts(d, 'ed:slot:')[0];
  assert.ok(chip, 'a slot chip');
  const ck = chip.getAttribute('data-k');
  await keyPress(ck);
  assert.equal(d.doc.activeElement?.getAttribute('data-k'), ck, 'still on the chip after the redraw');
  assert.ok(d.find('.mk-sheet').contains(d.doc.activeElement), 'inside the dialog');
});

test('held: the reason is above the post, a new time is needed to save', async () => {
  const { w, page, id, slot } = await setup();
  const asHeld = (input, out) => (out.view === 'item' && out.ref === id
    ? { ...out, state: 'held', note: 'failed', review: { ...out.review, state: 'held', slot_at: null, lock_at: null, refusal: { code: 'fact_unsourced', reason: '“49k” không có trong số liệu đang bán.' } }, plan: [{ ...out.plan[0], state: 'held', at: iso(slot - H) }] }
    : out);
  const d = await desk(w, page, { patch: asHeld });
  await openSheet(d);
  assert.match(sheet(d), /Chưa đăng.*bị chặn lúc 11:00/);
  assert.match(sheet(d), /Máy đăng chặn bài này.*“49k” không có trong số liệu đang bán\. Sửa chỗ đó và chọn giờ mới\./);
  assert.match(sheet(d), /Bài dừng lại chờ bạn sửa\./);
  await press(d, k(d, 'ed:edit'));
  await type(d, d.find('#ed-cap'), NEW_BODY);
  await press(d, k(d, 'ed:save'));
  assert.match(sheet(d), /Chọn giờ mới trước khi lưu\./);
  assert.equal(d.edits().length, 0, 'no call without a time');
});

// ---------- the window setting ----------

test('windowInput: lead 0–72 h, lock 5–120 min, lead before the lock; the words say which', () => {
  assert.deepEqual(R.windowInput('12', '15'), { ok: true, value: { lead_h: 12, lock_min: 15 } });
  assert.deepEqual(R.windowInput(0, 120).value, { lead_h: 0, lock_min: 120 }, 'lead 0 is no make-ahead and needs no order with the lock');
  assert.deepEqual(R.windowInput(72, 5).ok, true);
  for (const [lead, lock, field, re] of [[73, 15, 'lead', /0–72 tiếng/], [-1, 15, 'lead', /0–72 tiếng/], ['', 15, 'lead', /0–72 tiếng/], [12, 4, 'lock', /5–120 phút/], [12, 121, 'lock', /5–120 phút/], [12, 'abc', 'lock', /5–120 phút/], [1, 60, 'lead', /sớm hơn giờ khóa/]]) {
    const x = R.windowInput(lead, lock);
    assert.deepEqual([x.ok, x.field], [false, field], `${lead}/${lock}`);
    assert.match(x.problem, re);
  }
});

test('Kênh đăng: Trước giờ đăng shows the window; a bad number is said in place with no call; a good one is saved and read back', async () => {
  const { w, page } = await setup();
  w.store.data.settings = w.store.data.settings.filter(r => r.key !== 'review_window'); // the world seeds lead 0; read the default
  const d = await desk(w, page);
  await press(d, k(d, 'tab:channels'));
  assert.match(main(d), /Trước giờ đăng.*Xếp lịch.*sớm 12 tiếng trước giờ đăng.*Khóa sửa.*15 phút trước giờ đăng.*Nguồn.*Mặc định/);
  await press(d, k(d, 'window:edit'));
  assert.equal(d.find('#w-lead').value, '12');
  assert.equal(d.find('#w-lock').value, '15');
  const save = async (lead, lock) => { await type(d, d.find('#w-lead'), lead); await type(d, d.find('#w-lock'), lock); await press(d, k(d, 'window:save')); };
  const acts = () => d.sent().filter(c => c.op === 'review_window');
  await save('1', '60');
  assert.match(main(d), /Mốc xếp lịch phải sớm hơn giờ khóa\./);
  assert.equal(d.find('#w-lead').getAttribute('aria-invalid'), 'true');
  assert.equal(acts().length, 0);
  await save('90', '15');
  assert.match(main(d), /Xếp lịch sớm 0–72 tiếng\./);
  await save('12', '200');
  assert.match(main(d), /Khóa trước 5–120 phút\./);
  assert.equal(d.find('#w-lock').getAttribute('aria-invalid'), 'true');
  assert.equal(acts().length, 0, 'nothing invalid reached the server');
  await save('12', '30');
  assert.deepEqual([acts()[0].lead_h, acts()[0].lock_min], [12, 30]);
  assert.match(toasts(d), /Đã lưu\. Bài xếp lịch từ giờ theo mốc mới; bài đã xếp giữ giờ khóa cũ\./);
  assert.match(main(d), /sớm 12 tiếng trước giờ đăng.*30 phút trước giờ đăng.*Bạn đặt/);
  assert.deepEqual((await w.call('page_view', { view: 'channels' })).publishers.window, { lead_h: 12, lock_min: 30, default: false });
});

test('Kênh đăng: a window the server refuses is said in the card, not as a toast', async () => {
  const { w, page } = await setup();
  const d = await desk(w, page, { answer: (c) => (c.mode === 'action' && c.input.op === 'review_window' ? { output: err('invalid_request', 'x') } : undefined) });
  await press(d, k(d, 'tab:channels'));
  await press(d, k(d, 'window:edit'));
  await press(d, k(d, 'window:save'));
  assert.match(main(d), /Yêu cầu chưa đúng/);
  assert.equal(toasts(d), '');
  await press(d, k(d, 'window:cancel'));
  assert.match(main(d), /Trước giờ đăng.*Sửa/);
});

// ---------- after it went out ----------

test('posted: the sheet says which sound the Poster used and where the link went; a missing report says nothing it does not know', async () => {
  assert.equal(R.musicResult({ result: { mode: 'auto', track: 'Lối Nhỏ', artist: 'Đen', link_comment: 'pinned' } }), '“Lối Nhỏ” – Đen · máy đăng chọn');
  assert.equal(R.musicResult({ result: { mode: 'track', track: 'Ánh Trăng', link_comment: 'pinned' } }), '“Ánh Trăng” · bạn chọn');
  assert.equal(R.musicResult({ result: { mode: 'track', wanted: 'Ánh Trăng Nói Hộ', found: false, track: null } }), 'Nhạc gốc · không thấy “Ánh Trăng Nói Hộ” trên TikTok');
  assert.equal(R.musicResult({ result: { mode: 'original', track: null } }), 'Nhạc gốc · bạn chọn');
  assert.equal(R.musicResult({ result: { mode: 'auto', track: null } }), 'Nhạc gốc · máy đăng không thấy bài nào hợp');
  assert.equal(R.musicResult({ result: { link_comment: 'pinned' } }), null, 'a report of the pin alone says nothing of the sound');
  assert.equal(R.musicResult({ result: null }), null);
  assert.equal(R.linkResult({ result: { link_comment: 'pinned' } }), 'đã ghim ở bình luận');
  assert.equal(R.linkResult({ result: { link_comment: 'comment' } }), 'ở bình luận đầu, TikTok không cho ghim');
  assert.equal(R.linkResult({ result: { link_comment: 'failed' } }), 'không đăng được bình luận');
  assert.equal(R.linkResult({ result: { mode: 'auto' } }), null);

  const { w, page, id } = await setup();
  const asPosted = (result) => (input, out) => (out.view === 'item' && out.ref === id
    ? { ...out, format: 'video', state: 'posted', stage: 'live', url: 'https://www.tiktok.com/@acme/video/7707307745841581332', plan: [{ ...out.plan[0], channel: 'tiktok', state: 'posted', at: iso(T0 - H), url: 'https://www.tiktok.com/@acme/video/7707307745841581332' }], review: { ...out.review, state: 'posted', edited: { by: 'owner', at: iso(T0 - 2 * H) } }, video: { covers: [], cover: null, images: [], music: { mode: 'auto', track: '' }, link: 'https://lohi2.com/x', max: 2200, result, tiktok: { caption: BODY } } }
    : out);
  for (const [result, music, pin] of [
    [{ mode: 'auto', track: 'Lối Nhỏ', artist: 'Đen', link_comment: 'pinned' }, /Nhạc.*“Lối Nhỏ” – Đen · máy đăng chọn/, /đã ghim ở bình luận/],
    [{ mode: 'track', wanted: 'Ánh Trăng Nói Hộ', found: false, track: null, link_comment: 'comment' }, /Nhạc.*Nhạc gốc · không thấy “Ánh Trăng Nói Hộ” trên TikTok/, /ở bình luận đầu, TikTok không cho ghim/],
  ]) {
    const d = await desk(w, page, { patch: asPosted(result) });
    await press(d, k(d, 'tab:content'));
    await press(d, rowOf(d, /Chín bộ/));
    assert.match(sheet(d), music);
    assert.match(sheet(d), pin);
    assert.equal(k(d, 'ed:edit'), null, 'a posted post is not edited');
    assert.equal(k(d, 'ed:save'), null);
    assert.match(sheet(d), /Đã lên /);
    assert.doesNotMatch(sheet(d), /null|undefined/);
  }
});
