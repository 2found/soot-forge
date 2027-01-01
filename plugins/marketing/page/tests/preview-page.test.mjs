// The media preview and the background jobs on the desk: every state of the preview sheet (approval, hand-off,
// loading, playing, making, failed, file missing, refused, too big, weak, text post, skeleton, read error), the job
// rows in their states on Hôm nay and Nội dung, a failed job as a blocker that never goes to Cần bạn, the "Nơi lưu"
// block, Gửi lại sửa, and the page's neutrality. Views come from the real tools; the media and the job fields the tools
// do not hold in these worlds are patched in, with neutral names. tests/ is not shipped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import * as M from '../src/model.js';
import * as T from '../src/text.js';
import { createMedia, frameOf, VIDEO_CAP } from '../src/media.js';
import { mount, text } from './fake-dom.mjs';
import { world, saved } from '../../tests/desk-world.mjs';

const script = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const MP4 = 'channels/acme-video/campaigns/ep-1/08-delivery/ep-1-final.mp4';
const COVER = 'channels/acme-video/campaigns/ep-1/08-delivery/cover.jpg';
const MEDIA = { root: 'MARKETING_ROOT', path: MP4, size: 165_000_000 };
const POSTER = { root: 'MARKETING_ROOT', path: COVER, size: 4_000 };
const HOOKS = [{ id: 'H1', text: 'Hook một', score: 62, chosen: true }, { id: 'H2', text: 'Hook hai', score: 41, chosen: false }];
const PRETEST = { method: 'microfish', n: 40, bar: 35, passed: true, caveat: null, hooks: HOOKS };
const tick = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)); };
const gone = (code) => Object.assign(new Error(code), { code });

/** The refs of the world's two videos: the delivered one (hand-off) and the one still being made. */
async function refs(w) {
  const all = (await w.view({ view: 'content' })).items.filter(i => i.format === 'video');
  return { hand: all.find(i => i.state === 'handoff').ref, making: all.find(i => i.stage === 'making').ref };
}
async function setup() {
  const w = await world();
  await saved(w);
  await w.act({ op: 'scan' });
  return { w, ...(await refs(w)) };
}

/**
 * A desk over the world. `view(input, out)` may return a changed answer; `call(c)` may answer a call itself
 * (undefined falls through); the media handler answers soot.media.
 */
async function desk(w, o = {}) {
  const d = mount(script, async (c) => {
    const mine = await o.call?.(c);
    if (mine !== undefined) return mine;
    if (c.mode === 'media') return c.path === COVER ? { blob: { n: 'cover' }, type: 'image/jpeg', size: 4000 } : { blob: { n: 'video' }, type: 'video/mp4', size: MEDIA.size };
    if (c.mode === 'view' && c.input === 'approvals') return { approvals: [], total: 0 };
    if (c.mode === 'view' && typeof c.input === 'string') throw gone('unsupported');
    if (c.mode === 'view') { const out = await w.view(c.input); return (await o.view?.(c.input, out)) ?? out; }
    if (c.mode === 'ask') return { text: 'ok' };
    throw new Error(c.mode);
  }, { fullscreen: o.fullscreen });
  await d.flush();
  return d;
}
const press = async (d, el) => { assert.ok(el, 'element to press'); el.click(); await d.flush(); };
const sheet = (d) => text(d.app.children[1]);
const main = (d) => text(d.app.children[0]);
const toasts = (d) => text(d.app.children[2]);
const tab = (d, id) => press(d, d.find(`[data-k="tab:${id}"]`));
const k = (d, key) => d.find(`[data-k="${key}"]`);
async function open(d, re) {
  await tab(d, 'content');
  await press(d, d.all('.mk-row.click').find(r => re.test(text(r))));
}
/** An item view with the video's fields set. */
const patchItem = (ref, over = {}, video = {}) => (input, out) => (out.view === 'item' && out.ref === ref ? { ...out, ...over, video: { ...out.video, ...video } } : out);
const approval = { state: 'approval', stage: 'approval', approval: { id: 'AP-7F3E', state: 'pending', created_at: '2026-11-24T01:12:00.000Z' }, queue: null };
const iso = (ms) => new Date(ms).toISOString();

// ---------- the preview sheet ----------

test('hand-off of a video on another machine: where the file is and the work to open, no missing-file notice', async () => {
  const { w, hand } = await setup();
  const remote = { to: 'team:factory@mac', machine: 'mac', task: 'task-1', file: 'ep/v.mp4', first_comment: 'https://acme.example/1', unread: false };
  const d = await desk(w, { view: patchItem(hand, {}, { media: null, remote, tiktok: { file: null, path: null, caption: 'Nghe thử.' } }) });
  await open(d, /Ep 1/);
  const s = sheet(d);
  assert.match(s, /Video nằm ở máy mac.*Chép chú thích.*Lấy file video ở máy mac.*ep\/v\.mp4.*Ghim bình luận đầu.*Dán link video đã đăng/);
  assert.doesNotMatch(s, /Không thấy tệp video|08-delivery/);
  assert.ok(k(d, 'pv:remote') && k(d, 'tk:task'));
});

test('approval: cover first, no byte read until Phát; hooks, facts and the post card beside the player', async () => {
  const { w, hand } = await setup();
  const d = await desk(w, { view: patchItem(hand, approval, { media: MEDIA, poster: POSTER, ai_label: true, account: '@acme', tiktok: { file: MP4, path: `/data/${MP4}`, caption: 'Tập 1: một câu hỏi. #acme #tap1' }, duration_s: 143, pretest: PRETEST, hooks: HOOKS }) });
  await open(d, /Ep 1/);
  const s = sheet(d);
  assert.match(s, /Chờ bạn duyệt.*Đội gửi/);
  assert.match(s, /Tập 1: một câu hỏi\. #acme #tap1/);
  assert.match(s, /Lịch đăng.*Xếp sau khi bạn duyệt.*Thử trước.*62%.*muốn xem tiếp.*cần 35%.*Micro Fish, 40 người.*Nhãn AI.*Nên gắn · bạn quyết, đội không tự bật/);
  assert.match(s, /2 phút 23 giây · 165 MB/);
  assert.match(s, /Kết quả thử câu mở đầu · 2 câu.*H1.*Hook một.*62%.*H2.*Hook hai.*41%/);
  assert.equal(d.all('li.on').length, 1);
  assert.equal(d.all('rect.thr').length, 2, 'the bar is drawn on every row');
  assert.deepEqual(d.calls.filter(c => c.mode === 'media').map(c => c.path), [COVER], 'only the small cover is read before play');
  assert.ok(d.find('[data-player]').querySelector('img'), 'the cover stands in');
  for (const name of ['Phát video', 'Phát', 'Phụ đề riêng', 'Tắt tiếng', 'Toàn màn hình']) if (name !== 'Phụ đề riêng') assert.ok(d.find(`[aria-label="${name}"]`), name);
  assert.equal(d.find('[aria-label="Phụ đề riêng"]'), null, 'no captions, no caption button');
  assert.equal(d.find('video'), null);
  const fixed = await desk(w, { fullscreen: false });
  await open(fixed, /Ep 1/);
  assert.equal(fixed.find('[aria-label="Toàn màn hình"]'), null, 'a frame that cannot go full screen offers no such button');

  await press(d, k(d, 'pv:play'));
  const media = d.calls.filter(c => c.mode === 'media');
  assert.deepEqual(media.map(c => [c.path, c.opts.root]), [[COVER, 'MARKETING_ROOT'], [MP4, 'MARKETING_ROOT']]);
  const video = d.find('video');
  assert.equal(video.getAttribute('src'), 'blob:fake/2');
  assert.equal(k(d, 'pv:toggle').getAttribute('aria-label'), 'Phát');
  video.dispatch('play');
  assert.equal(k(d, 'pv:toggle').getAttribute('aria-label'), 'Tạm dừng');
  assert.ok(k(d, 'pv:play').hasAttribute('hidden'), 'the big button leaves while it plays');
  assert.equal(video.isConnected, true);
  assert.doesNotMatch(sheet(d), /null|undefined/);

  // Closing lets the video go: its blob URL is revoked.
  await press(d, d.find('[aria-label="Đóng"]'));
  assert.ok(d.blobs.revoked.includes('blob:fake/2'));
});

test('loading shows the share read so far; a later redraw does not stop the video', async () => {
  const { w, hand } = await setup();
  let release;
  const gate = new Promise((r) => { release = r; });
  const d = await desk(w, {
    view: patchItem(hand, approval, { media: MEDIA, poster: POSTER }),
    call: async (c) => { if (c.mode === 'media' && c.path === MP4) { c.opts.onprogress({ loaded: 38, total: 100 }); await gate; return { blob: {}, type: 'video/mp4', size: MEDIA.size }; } },
  });
  await open(d, /Ep 1/);
  k(d, 'pv:play').click();
  await tick();
  assert.match(sheet(d), /Đang tải video · \d+%/);
  assert.equal(d.find('circle.val').getAttribute('stroke-dasharray'), '38 100');
  release();
  await d.flush();
  const video = d.find('video');
  assert.ok(video);
  video.dispatch('play');
  // A live refresh while it plays leaves the sheet alone.
  const before = d.calls.length;
  d.refresh();
  await d.flush();
  assert.equal(d.find('video'), video, 'the same element is still on the sheet');
  assert.equal(d.calls.filter(c => c.mode === 'view' && c.input?.view === 'item').length, d.calls.slice(0, before).filter(c => c.mode === 'view' && c.input?.view === 'item').length);
});

test('hand-off: the steps stay, Gửi lại sửa and Xem video sau, Không đăng nữa and Lưu link are the foot', async () => {
  const { w, hand } = await setup();
  const d = await desk(w, { view: patchItem(hand, { queue: { pos: 2, total: 5, next: 'MK-NEXT00' } }, { media: MEDIA, poster: POSTER, account: '@acme', tiktok: { file: MP4, path: `/data/${MP4}`, caption: 'Chú thích một.' } }) });
  await open(d, /Ep 1/);
  assert.match(sheet(d), /Bạn đăng tay/);
  assert.match(sheet(d), /Chép chú thích.*Chọn file video.*Mở TikTok.*Dán link video đã đăng/);
  const foot = text(d.app.children[1].querySelector('.sf'));
  assert.match(foot, /Video 2\/5 chờ link\..*Gửi lại sửa.*Xem video sau.*Không đăng nữa.*Lưu link · video kế tiếp \(3\/5\)/);
  assert.ok(k(d, 'cp:caption') && k(d, 'cp:video') && k(d, 'save-video') && k(d, 'skip-video'));
});

test('making and failed: the frame says so and the job opens its own chat; a failed one has Gửi lại sửa alone', async () => {
  const { w, making } = await setup();
  const job = { key: 'job-1', title: 'Video: demo', state: 'running', runtime_state: null, conversation_id: 'c-1', step: 'Dựng cảnh 7/12', minutes: 134, posts: [making] };
  const d = await desk(w, { view: (input, out) => (out.view === 'today' ? { ...out, jobs: { rows: [job], partial: false } } : out) });
  await tab(d, 'content');
  const row = d.all('.mk-row.click').find(r => /side-show/.test(text(r)));
  await press(d, row);
  assert.match(sheet(d), /Đang dựng.*Claude Code/);
  assert.match(sheet(d), /Đang dựng video.*2 giờ 14 phút · Dựng cảnh 7\/12/);
  await press(d, k(d, 'pv:job'));
  assert.deepEqual(d.opened, ['soot://conversation/c-1']);

  const f = await desk(w, { view: (input, out) => (out.view === 'today' ? { ...out, jobs: { rows: [{ ...job, state: 'failed', error: 'dừng sau 90 phút', ended_at: iso(Date.now()) }], partial: false } } : out) });
  await tab(f, 'content');
  await press(f, f.all('.mk-row.click').find(r => /side-show/.test(text(r))));
  assert.match(sheet(f), /Dựng lỗi.*bài chưa có video/);
  assert.match(sheet(f), /Dựng video lỗi.*dừng sau 90 phút/);
  const footText = text(f.app.children[1].querySelector('.sf'));
  assert.match(footText, /Gửi lại sửa/);
});

test('file missing, refused, too big and unreadable: each frame says why and offers its way out', async () => {
  const { w, hand } = await setup();
  const base = { media: MEDIA, poster: POSTER, account: '@acme', tiktok: { file: MP4, path: `/data/${MP4}`, caption: 'c' } };
  // missing: the tool found no file
  let d = await desk(w, { view: patchItem(hand, approval, { ...base, media: null }) });
  await open(d, /Ep 1/);
  assert.match(sheet(d), /Chưa duyệt được.*thiếu tệp video/);
  assert.match(sheet(d), /Không thấy tệp video.*không còn trong thư mục .* bạn chọn\. Chưa duyệt được bài này\./);
  assert.equal(k(d, 'approve'), null, 'no approving from here');
  assert.match(text(d.app.children[1].querySelector('.sf')), /Đội nhập lại tệp, bài quay về Chờ duyệt\..*Gửi lại sửa/);
  // refused by the host
  d = await desk(w, { view: patchItem(hand, approval, base), call: (c) => { if (c.mode === 'media' && c.path === MP4) throw gone('outside_root'); } });
  await open(d, /Ep 1/);
  await press(d, k(d, 'pv:play'));
  assert.match(sheet(d), /[Mm]áy không mở tệp này.*Tệp nằm ngoài thư mục/);
  assert.match(sheet(d), /Chưa duyệt được.*[Mm]áy không mở được tệp video/);
  await press(d, k(d, 'root:set'));
  assert.deepEqual(d.opened, ['soot://settings/setup?key=MARKETING_ROOT']);
  // too big: asked of nobody
  d = await desk(w, { view: patchItem(hand, { queue: { pos: 1, total: 1, next: null } }, { ...base, media: { ...MEDIA, size: 1_400_000_000 } }) });
  await open(d, /Ep 1/);
  await press(d, k(d, 'pv:play'));
  assert.match(sheet(d), /Video quá lớn để xem trong app Soot.*1,4 GB, máy xem trước tối đa 1 GB/);
  assert.ok(k(d, 'pv:copy'), 'the path can be copied');
  assert.deepEqual(d.calls.filter(c => c.mode === 'media').map(c => c.path), [COVER], 'a video over 1 GB is never requested');
  assert.match(sheet(d), /Đăng tay lên TikTok/, 'the hand-off steps are there for the big one');
  // unreadable, then read
  let fails = 1;
  d = await desk(w, { view: patchItem(hand, approval, base), call: (c) => { if (c.mode === 'media' && c.path === MP4 && fails-- > 0) throw gone('unavailable'); } });
  await open(d, /Ep 1/);
  await press(d, k(d, 'pv:play'));
  assert.match(sheet(d), /Chưa đọc được video.*Thử lại/);
  await press(d, k(d, 'pv:retry'));
  assert.ok(d.find('video'));
});

test('a draft: Vẫn là nháp, the round that did not count, no hooks bars', async () => {
  const { w, hand } = await setup();
  const d = await desk(w, { view: patchItem(hand, { ...approval, state: 'drafting', stage: 'making', approval: null }, { media: MEDIA, poster: POSTER, draft: true, pretest: { method: 'agent-panel', passed: false, bar: 35, hooks: [], caveat: 'Người đọc giả lập chưa tính.' } }) });
  await open(d, /Ep 1/);
  assert.match(sheet(d), /Vẫn là nháp.*câu mở đầu chưa qua vòng thử/);
  assert.match(sheet(d), /Chưa xếp: còn là nháp.*Chưa thử với panel tác tử/);
  assert.match(sheet(d), /Vòng thử gần nhất · panel tác tử/);
  assert.equal(d.all('.mk-hooks').length, 0);
});

test('a written draft can be sent for its one approval from its sheet; one with no words yet cannot', async () => {
  const { w } = await setup();
  const blog = (await w.view({ view: 'content' })).items.find(i => /Chín bộ/.test(i.title));
  const draft = { state: 'drafting', stage: 'making', approval: null, by: 'marketing-general' };
  const as = (over) => (input, out) => (out.view === 'item' && out.ref === blog.ref ? { ...out, video: null, ...draft, ...over } : out);
  let d = await desk(w, { view: as({}) });
  await open(d, /Chín bộ/);
  assert.doesNotMatch(sheet(d), /marketing-general/, 'a Soot id is not a name');
  await press(d, k(d, 'publish'));
  const asked = d.calls.filter(c => c.mode === 'ask');
  assert.equal(asked.length, 1);
  assert.match(JSON.stringify(asked[0].input), new RegExp(`${blog.ref}.*publish_bundle`));
  d = await desk(w, { view: as({ langs: [], posts: [] }) });
  await open(d, /Chín bộ/);
  assert.equal(k(d, 'publish'), null);
});

test('a text post is a post card with its words, its length and Chép bài', async () => {
  const { w } = await setup();
  const blog = (await w.view({ view: 'content' })).items.find(i => /Chín bộ/.test(i.title));
  const d = await desk(w, { view: patchItem(blog.ref, { format: 'social', langs: [], state: 'scheduled', stage: 'scheduled' }) });
  await open(d, /Chín bộ/);
  assert.ok(d.find('.mk-post'), 'a card');
  assert.match(sheet(d), /Chín bộ tiên hiệp nên đọc tuần này\./);
  assert.match(sheet(d), /\d+ ký tự/);
  assert.ok(k(d, 'pv:copy'));
  assert.match(text(d.app.children[1].querySelector('.sf')), /Gửi lại sửa/, 'a scheduled post can go back for a fix');
});

test('the sheet shows a skeleton while the item reads and a way back when it cannot', async () => {
  const { w, hand } = await setup();
  let release;
  const gate = new Promise((r) => { release = r; });
  let d = await desk(w, { call: async (c) => { if (c.mode === 'view' && c.input?.view === 'item') { await gate; } } });
  await tab(d, 'content');
  d.all('.mk-row.click').find(r => /Ep 1/.test(text(r))).click();
  await tick();
  assert.ok(d.app.children[1].querySelector('.mk-sk'), 'skeleton rows');
  release();
  await d.flush();
  assert.match(sheet(d), /Ep 1/);
  d = await desk(w, { call: (c) => { if (c.mode === 'view' && c.input?.view === 'item') throw gone('unavailable'); } });
  await open(d, /Ep 1/);
  assert.match(sheet(d), /Chưa đọc được mục này.*Thử lại/);
});

// ---------- Gửi lại sửa ----------

test('Gửi lại sửa with a card pending opens the app\'s card with the note, 500 characters at most', async () => {
  const { w, hand } = await setup();
  const d = await desk(w, { view: patchItem(hand, approval, { media: MEDIA, poster: POSTER, account: '@acme', tiktok: { file: MP4, path: 'p', caption: 'c' } }) });
  await open(d, /Ep 1/);
  assert.ok(k(d, 'approve'), 'Duyệt… is still the card');
  await press(d, k(d, 'pv:back'));
  const ta = d.find('#back-note');
  assert.ok(ta);
  assert.match(sheet(d), /Đội cần sửa gì\?/);
  assert.match(sheet(d), /[Mm]áy mở thẻ duyệt với ghi chú này/);
  ta.value = `Cắt 3 giây đầu & đổi câu mở đầu. ${'x'.repeat(600)}`;
  ta.dispatch('input');
  await press(d, k(d, 'back:send'));
  const url = d.opened.at(-1);
  assert.match(url, /^soot:\/\/needs\/approve\/AP-7F3E\?decision=reject&note=/);
  const note = decodeURIComponent(url.split('note=')[1]);
  assert.equal(note.length, 500);
  assert.match(note, /^Cắt 3 giây đầu & đổi câu mở đầu\./);
  assert.equal(d.calls.filter(c => c.mode === 'action').length, 0, 'the desk never rejects itself');
  // An empty note is not sent.
  await press(d, k(d, 'pv:back'));
  await press(d, k(d, 'back:send'));
  assert.equal(d.opened.length, 1);
  assert.match(toasts(d), /Ghi điều cần sửa/);
  await press(d, k(d, 'back:cancel'));
  assert.equal(d.find('#back-note'), null);
});

test('Gửi lại sửa with no card pending asks the Editor in the viewer\'s own thread', async () => {
  const { w, hand } = await setup();
  const d = await desk(w, { view: patchItem(hand, { queue: { pos: 1, total: 1, next: null } }, { media: MEDIA, poster: POSTER, account: '@acme', tiktok: { file: MP4, path: 'p', caption: 'c' } }) });
  await open(d, /Ep 1/);
  await press(d, k(d, 'pv:back'));
  assert.match(sheet(d), /Gửi cho đội, kèm bài này\./);
  const ta = d.find('#back-note');
  ta.value = 'Đổi nhạc nền';
  ta.dispatch('input');
  await press(d, k(d, 'back:send'));
  const ask = d.calls.find(c => c.mode === 'ask');
  assert.equal(ask.input.text, 'Sửa bài “Ep 1”: Đổi nhạc nền');
  assert.match(ask.input.data.instruction, new RegExp(`${hand}.*Đổi nhạc nền`));
  assert.match(ask.opts.request_id, /^back-/);
  assert.equal(d.opened.length, 0);
});

// ---------- jobs ----------

const jobs = {
  run: { key: 'job-run', title: 'Video: đang dựng', state: 'running', runtime_state: null, conversation_id: 'c-run', step: 'Dựng cảnh 7/12', minutes: 134, posts: [] },
  wait: { key: 'job-wait', title: 'Video: chờ máy', state: 'waiting', runtime_state: null, conversation_id: null, step: null, minutes: null, posts: [] },
};
const today = (jobsView, blockers = []) => (input, out) => (out.view === 'today' ? { ...out, jobs: jobsView, blockers: [...blockers, ...out.blockers], ...(jobsView?.partial ? { partial: true } : {}) } : out);

test('Hôm nay › Đang làm: a running job with its step, time and Mở phiên; a waiting one says it waits', async () => {
  const { w } = await setup();
  const d = await desk(w, { view: today({ rows: [jobs.run, jobs.wait], partial: false }) });
  const m = main(d);
  assert.match(m, /Đang làm.*Video: đang dựng.*Dựng cảnh 7\/12.*2 giờ 14 phút.*Mở phiên.*Video: chờ máy.*Chờ máy rảnh/);
  const open = k(d, 'job:open:job-run');
  assert.equal(open.getAttribute('aria-label'), 'Mở phiên của việc Video: đang dựng');
  assert.equal(k(d, 'job:open:job-wait'), null, 'a waiting job has no chat yet');
  await press(d, open);
  assert.deepEqual(d.opened, ['soot://conversation/c-run']);
  assert.ok(d.find('.mk-sq.job'), 'the running tile breathes');
  assert.doesNotMatch(m, /null|undefined/);
});

test('a job the runtime has not heard from says so and keeps its last step', async () => {
  const { w } = await setup();
  const d = await desk(w, { view: today({ rows: [{ ...jobs.run, runtime_state: 'stale', quiet_minutes: 52 }], partial: false }) });
  assert.match(main(d), /Lần cuối: Dựng cảnh 7\/12.*Không thấy tin · 52 phút/);
  assert.ok(d.find('.mk-sq.job.stale'));
  // One that never said a step is not given one.
  const quiet = await desk(w, { view: today({ rows: [{ ...jobs.run, step: null, runtime_state: 'stale', quiet_minutes: 59 }], partial: false }) });
  assert.match(main(quiet), /Chưa báo bước nào.*Không thấy tin · 59 phút/);
  assert.doesNotMatch(main(quiet), /Lần cuối/);
});

test('jobs that could not be read: a partial line with Thử lại that reads again; none is quiet', async () => {
  const { w } = await setup();
  let healthy = false;
  const d = await desk(w, { view: (input, out) => (out.view === 'today' ? today(healthy ? { rows: [jobs.run], partial: false } : { rows: [], partial: true, why: 'unreachable' })(input, out) : out) });
  assert.match(main(d), /Chưa đọc được việc dựng video.*Thử lại/);
  assert.match(main(d), /Đội vẫn hiện bài đang viết/);
  healthy = true;
  await press(d, k(d, 'jobs:retry'));
  assert.doesNotMatch(main(d), /Chưa đọc được việc dựng video/);
  assert.match(main(d), /Video: đang dựng/);
  const none = await desk(w, { view: today(null) });
  assert.doesNotMatch(main(none), /Claude Code|Mở phiên/);
});

test('a failed job is a blocker with its reason and Mở phiên, and never goes to Cần bạn', async () => {
  const { w } = await setup();
  const failed = { id: 'job_failed:job-x', kind: 'job_failed', tone: 'err', at: iso(Date.now()), title_code: 'job_failed', title_args: { title: 'Video: hỏng' }, meta_code: 'job_failed_why', meta_args: { reason: 'timed_out', error: 'Dừng sau 90 phút.' }, do: { label_code: 'open_job', conversation_id: 'c-fail' } };
  const d = await desk(w, { view: today({ rows: [], partial: false }, [failed]) });
  const m = main(d);
  assert.match(m, /Vì sao bài chưa lên.*Video dựng lỗi: Video: hỏng.*Dừng sau 90 phút\./);
  await press(d, k(d, 'do:job_failed:job-x'));
  assert.deepEqual(d.opened, ['soot://conversation/c-fail']);
  assert.ok(!d.opened.some(l => l.startsWith('soot://needs')), 'Cần bạn is for what needs the founder, not for a failed job');
  // The reason code alone still reads plainly.
});

test('Nội dung: the jobs that are on head Đang làm; the empty desk still shows them', async () => {
  const { w } = await setup();
  const d = await desk(w, { view: (input, out) => (out.view === 'content' ? { ...out, claude_code: { counts: { running: 1, waiting: 1 }, rows: [jobs.run, jobs.wait, { ...jobs.run, key: 'j-f', title: 'Video: hỏng', state: 'failed' }] } } : out) });
  await tab(d, 'content');
  assert.match(main(d), /Đang làm.*Video: đang dựng.*Video: chờ máy/);
  assert.doesNotMatch(main(d), /Video: hỏng/, 'a failed job is on Hôm nay, not here');
});

// ---------- where the data lives ----------

test('Nơi lưu: the team folder, a chosen folder and an unreadable one; the path only when asked', async () => {
  const { w } = await setup();
  const rootOf = (root) => (input, out) => (out.view === 'library' ? { ...out, root: input.with_path ? { ...root, path: '/data/team/MARKETING_ROOT' } : root } : out);
  let d = await desk(w, { view: rootOf({ ok: true, kind: 'team', team: 'growth', label: null }) });
  await tab(d, 'library');
  assert.match(main(d), /Nơi lưu.*Thư mục của đội.*Nằm trong dữ liệu máy\./);
  assert.doesNotMatch(main(d), /\/data\/team/, 'no path until asked');
  assert.doesNotMatch(main(d), /sao lưu/, 'no claim the team folder is backed up');
  await press(d, k(d, 'root:copy'));
  assert.ok(d.calls.some(c => c.mode === 'view' && c.input?.view === 'library' && c.input.with_path === true), 'the path is asked for on Chép đường dẫn');
  assert.match(main(d), /\/data\/team\/MARKETING_ROOT/, 'with no clipboard the path is shown to select');
  await press(d, k(d, 'root:set'));
  assert.deepEqual(d.opened, ['soot://settings/setup?key=MARKETING_ROOT']);

  d = await desk(w, { view: rootOf({ ok: true, kind: 'chosen', team: 'growth', label: 'marketing' }) });
  await tab(d, 'library');
  assert.match(main(d), /Thư mục bạn chọn.*marketing\. Máy không sao lưu thư mục này\./);

  d = await desk(w, { view: rootOf({ ok: false, kind: 'team', team: 'growth', label: null, error: 'unreadable' }) });
  await tab(d, 'library');
  assert.match(main(d), /Thư mục của đội.*Không đọc được thư mục này\./);
  assert.equal(k(d, 'root:copy'), null);
  assert.match(text(k(d, 'root:set')), /Mở Kho khóa/);
});

// ---------- the parts ----------

test('words: elapsed, sizes and lengths read the way the desk says them', () => {
  assert.deepEqual([0, 14, 60, 134].map(T.elapsed), ['Vừa bắt đầu', '14 phút', '1 giờ', '2 giờ 14 phút']);
  assert.deepEqual([165e6, 1.4e9, 4096].map(T.bytes), ['165 MB', '1,4 GB', '4,1 KB']);
  assert.deepEqual([T.clock(143), T.span(143), T.span(30)], ['2:23', '2 phút 23 giây', '30 giây']);
  assert.equal(T.rootWords({ kind: 'team', team: 'growth' }), 'thư mục dữ liệu của đội Growth');
  assert.equal(T.rootWords({ kind: 'chosen', label: 'marketing' }), 'thư mục marketing bạn chọn');
  assert.deepEqual(T.captionParts('Một #tag hai').map(p => [p.text, p.tag]), [['Một ', false], ['#tag', true], [' hai', false]]);
});

test('media: the host\'s refusals map to frames; covers are read once; a video over 1 GB is never asked for; release revokes', async () => {
  assert.deepEqual(['not_found', 'outside_root', 'type_refused', 'too_large', 'unavailable', 'unsupported'].map(frameOf), ['missing', 'refused', 'refused', 'big', 'down', 'down']);
  assert.equal(VIDEO_CAP, 1024 ** 3);
  const made = [], revoked = [], reads = [];
  globalThis.URL.createObjectURL = (b) => { const u = `blob:t/${made.length}`; made.push(u); return u; };
  globalThis.URL.revokeObjectURL = (u) => revoked.push(u);
  const m = createMedia({ media: async (path, opts) => { reads.push(path); if (path.endsWith('.gone')) throw gone('not_found'); if (path.endsWith('.busy') && !reads.slice(0, -1).includes(path)) throw gone('unavailable'); return { blob: {}, type: 'x', size: 10 }; } });
  const got = [];
  m.cover({ root: 'R', path: 'a.jpg' }, (u) => got.push(u));
  m.cover({ root: 'R', path: 'a.jpg' }, (u) => got.push(u));
  m.cover({ root: 'R', path: 'b.gone' }, (u) => got.push(u));
  m.cover(null, (u) => got.push(u));
  await tick();
  assert.deepEqual(reads.sort(), ['a.jpg', 'b.gone'], 'one read per file');
  assert.deepEqual(got.filter(Boolean).length, 2);
  assert.ok(got.includes(null));
  // A busy host is asked again on the next draw; a missing file is not.
  m.cover({ root: 'R', path: 'c.busy' }, (u) => got.push(u));
  await tick();
  m.cover({ root: 'R', path: 'c.busy' }, (u) => got.push(u));
  m.cover({ root: 'R', path: 'b.gone' }, (u) => got.push(u));
  await tick();
  assert.deepEqual(reads.filter(r => r === 'c.busy').length, 2, 'a transient failure is retried');
  assert.deepEqual(reads.filter(r => r === 'b.gone').length, 1, 'a missing file is answered from the cache');
  await assert.rejects(m.load({ root: 'R', path: 'big.mp4', size: VIDEO_CAP + 1 }), { code: 'too_large' });
  assert.ok(!reads.includes('big.mp4'));
  const v = await m.load({ root: 'R', path: 'v.mp4', size: 10 });
  assert.equal(await m.load({ root: 'R', path: 'v.mp4' }).then(x => x.url), v.url, 'the same file is not read twice');
  m.release();
  assert.ok(revoked.includes(v.url));
  const none = createMedia({});
  await assert.rejects(none.load({ root: 'R', path: 'v.mp4' }), { code: 'unsupported' });
});

// ---------- the page stays general, and small ----------

test('the page and the tools it was given are product-neutral and inside the size budget', async () => {
  const src = new URL('../src/', import.meta.url);
  const files = [...(await readdir(src)).map(n => new URL(n, src)), ...['desk-media.mjs', 'jobs-view.mjs', 'video-jobs.mjs'].map(n => new URL(`../../tools/lib/${n}`, import.meta.url))];
  for (const f of files) {
    const t = await readFile(f, 'utf8');
    assert.doesNotMatch(t, /lohi|kiếm lai|kiem-lai|tien-hiep/i, f.pathname);
  }
  const lines = async (n) => (await readFile(new URL(n, src), 'utf8')).split('\n').length - 1;
  assert.ok((await lines('app.js')) <= 1708, 'app.js does not grow past 1708 lines');
  assert.ok((await lines('model.js')) <= 844, 'model.js does not grow');
  for (const n of ['media.js', 'preview.js', 'jobs-ui.js', 'root-ui.js', 'text.js']) assert.ok((await lines(n)) <= 800, n);
  assert.ok((await readFile(new URL('../desk.css', import.meta.url), 'utf8')).split('\n').length <= 800);
});

const atFactory = { key: 'job-x', title: 'Video: ở xưởng', maker: 'factory', task_id: 't-1', state: 'running', runtime_state: null, conversation_id: null, step: null, minutes: 134, posts: [] };

test('a video at the factory says where it stands, in words, with the one thing to press', async () => {
  const { w } = await setup();
  for (const [over, words] of [
    [{ phase: 'queue', reason: 'factory_busy_machine' }, /Máy đang bận việc khác.*Chờ máy.*Mở việc/],
    [{ phase: 'queue', reason: 'a_new_reason' }, /Đang xếp hàng ở xưởng.*Chờ máy/],
    [{ phase: 'making', reason: 'run_running' }, /Xưởng đang dựng video.*Đang làm.*2 giờ 14 phút.*Mở việc/],
    [{ phase: 'needs_you', reason: 'engine_signed_out' }, /đã đăng xuất.*Chờ bạn.*Mở Cần bạn/],
    [{ phase: 'needs_you', reason: 'a_new_reason' }, /chờ bạn xem.*Chờ bạn/],
    [{ phase: 'done' }, /đang lấy video về.*Xong/],
    [{ state: 'failed', phase: 'canceled', canceled: true, ended_at: iso(Date.now()) }, /không làm lại.*Đã hủy/],
    [{ unread: 'no_grant' }, /tasks\.read.*Đã gửi xưởng.*Mở việc/],
    [{ unread: 'sent_by_soot' }, /Soot gửi tay.*Đã gửi xưởng/],
    [{ unread: 'unreachable' }, /Chưa đọc được tiến độ lúc này/],
    [{ state: 'waiting', task_id: null }, /đội chưa gửi cho xưởng.*Chưa gửi xưởng/],
    [{ state: 'waiting', task_id: null, sending: true, send_error: 'team_empty' }, /chưa có ai nhận việc, sẽ tự gửi lại.*Chưa gửi xưởng/],
    [{ state: 'waiting', task_id: null, send_error: 'no_grant' }, /tasks\.send.*Soot gửi thay/],
  ]) {
    const m = main(await desk(w, { view: today({ rows: [{ ...atFactory, ...over }], partial: false }) }));
    assert.match(m, words);
    assert.doesNotMatch(m, /Claude Code|null|undefined|a_new_reason/);
    assert.doesNotMatch(m, /Không có bài nào đang làm/);
  }
  // A day later a closed one is gone.
  assert.doesNotMatch(main(await desk(w, { view: today({ rows: [{ ...atFactory, state: 'failed', canceled: true, ended_at: iso(Date.now() - 25 * 3_600_000) }], partial: false }) })), /ở xưởng/);
});

test('Chờ bạn shows the question and its options first, and is answered only in Cần bạn', async () => {
  const { w } = await setup();
  const asks = { ...atFactory, key: 'job-q', title: 'Video: hỏi', phase: 'needs_you', reason: 'reply_needs_person', question: { title: 'Chọn giọng', missing: 'Nam hay nữ?', options: ['Nam', 'Nữ'] } };
  const d = await desk(w, { view: today({ rows: [atFactory, asks], partial: false }) });
  assert.match(main(d), /Video: hỏi.*Xưởng hỏi: Chọn giọng\. Nam hay nữ\?.*Lựa chọn: Nam · Nữ.*Chờ bạn.*Video: ở xưởng/);
  await press(d, k(d, 'job:needs:job-q'));
  await press(d, k(d, 'job:open:job-q'));
  assert.deepEqual(d.opened, ['soot://needs', 'soot://task/t-1']);
  assert.ok(!d.calls.some(c => c.mode === 'action'), 'the page answers nothing itself');
});

test('a video the factory could not make is a blocker that opens its task', async () => {
  const { w } = await setup();
  const failed = { id: 'job_failed:job-z', kind: 'job_failed', tone: 'err', at: iso(Date.now()), title_code: 'job_failed', title_args: { title: 'Video: hỏng' }, meta_code: 'job_failed_why', meta_args: { reason: null, error: 'Thiếu giọng đọc.' }, do: { label_code: 'open_job', task_id: 't-2' } };
  const d = await desk(w, { view: today({ rows: [], partial: false }, [failed]) });
  assert.match(main(d), /Thiếu giọng đọc\..*Mở việc/);
  await press(d, k(d, 'do:job_failed:job-z'));
  assert.deepEqual(d.opened, ['soot://task/t-2']);
});
