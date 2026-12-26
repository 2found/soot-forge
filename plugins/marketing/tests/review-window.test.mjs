// The review window (ticket bs-taau2qlz, M1 server): a post is lined up `lead_h` hours ahead, the owner may change it on the
// desk until `lock_min` before its slot (a save is the owner's approval), the guard still runs, and a post the guard held at
// claim waits for a new time. Hubless, on the in-memory store; the default window (12 h / 15 min) unless a test sets one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../tools/marketing.mjs';
import { fakeStore } from './fake-store.mjs';
import { eq } from '../tools/lib/store.mjs';
import { verifyClaim } from '../tools/lib/claim.mjs';
import { checkPlatform, autoChecks, CHANNEL_DEFAULTS } from '../tools/lib/guard.mjs';
import { windowProblem, windowOf, stateOf, lockAt } from '../tools/lib/review-window.mjs';

const KEY = 'k'.repeat(32);
const T0 = Date.parse('2026-11-24T02:00:00Z'); // 09:00 in Asia/Ho_Chi_Minh
const MIN = 60_000, H = 60 * MIN;
const iso = ms => new Date(ms).toISOString();

function world({ window = null } = {}) {
  const w = { now: T0 };
  w.store = fakeStore({ clock: () => w.now, window });
  w.env = { MARKETING_CLAIM_KEY: KEY };
  w.fetch = async () => { throw new Error('no network in this test'); };
  w.call = (name, input, extra = {}) => run(name, { input, ...extra }, { store: w.store, now: w.now, env: w.env, fetchImpl: w.fetch });
  // The desk is a mini app (it passes `page`); an agent calls the tool bare.
  w.page = (op, input = {}) => w.call('page_action', { op, request_id: `r-${Math.random()}`, ...input }, { page: { page: 'desk' } });
  w.agent = (op, input = {}) => w.call('page_action', { op, request_id: `r-${Math.random()}`, ...input });
  w.err = p => p.then(() => assert.fail('expected a refusal'), e => ({ code: e.code, message: e.message }));
  w.post = ref => w.store.data.posts.find(p => p.ref === ref);
  w.queue = ref => w.store.data.queue.find(q => q.post === ref);
  w.item = async ref => w.call('page_view', { view: 'item', ref });
  return w;
}
async function facts(w) {
  w.fetch = async url => ({ ok: true, status: 200, json: async () => ({ pricing: { audio_monthly: 49000 } }), url });
  await w.call('facts_sync', { url: 'https://api.example/novel/v1/app-config' });
  w.fetch = async () => { throw new Error('no network'); };
}
const BODY = 'Chín bộ tiên hiệp đáng đọc năm nay, mỗi bộ một lý do riêng.';
let n = 0;
/** A checked social post on a signed-in X channel, scheduled by the tool (auto slot unless `at`). */
async function queued(w, { body = `${BODY} ${n++}`, at, channel = 'x-lohi' } = {}) {
  await w.call('channels_setup', { channels: [{ id: 'x-lohi', account: 'lohi2com' }], quiet_hours: { from: '23:00', to: '07:00', tz: 'Asia/Ho_Chi_Minh' } });
  await w.page('resume', { channel: 'x-lohi' });
  const d = await w.call('draft_save', { request_id: `q-${Math.random()}`, kind: 'social', channel, body });
  assert.equal((await w.call('check', { id: d.id, revision: d.revision, verdict: 'pass', reasons: [] })).verdict, 'pass');
  const s = await w.call('schedule', { id: d.id, ...(at ? { scheduled_at: iso(at) } : {}) });
  return { id: d.id, at: s.scheduled_at };
}

test('window: default 12 h / 15 min; bad numbers are refused; a good one is kept and answered', async () => {
  const w = world();
  assert.deepEqual((await w.page('review_window')).window, { lead_h: 12, lock_min: 15, default: true });
  for (const bad of [{ lead_h: 73, lock_min: 15 }, { lead_h: -1, lock_min: 15 }, { lead_h: 12, lock_min: 4 }, { lead_h: 12, lock_min: 121 }, { lead_h: 1, lock_min: 60 }, { lead_h: 12.5, lock_min: 15 }]) {
    assert.equal((await w.err(w.page('review_window', bad))).code, 'invalid_request', JSON.stringify(bad));
  }
  assert.deepEqual((await w.page('review_window')).window, { lead_h: 12, lock_min: 15, default: true }, 'a refusal changes nothing');
  assert.deepEqual((await w.page('review_window', { lead_h: 0, lock_min: 120 })).window, { lead_h: 0, lock_min: 120, default: false }, 'lead 0 means no make-ahead, so no ordering with the lock');
  assert.deepEqual((await w.page('review_window', { lock_min: 30 })).window, { lead_h: 0, lock_min: 30, default: false }, 'a part keeps the rest');
  const ch = await w.call('page_view', { view: 'channels' });
  assert.deepEqual(ch.publishers.window, { lead_h: 0, lock_min: 30, default: false });
  assert.equal(windowProblem({ lead_h: 12, lock_min: 15 }), null);
  assert.deepEqual(windowOf({ lead_h: 99, lock_min: 15 }), { lead_h: 12, lock_min: 15 }, 'a stored value that is not allowed reads as the default');
});

test('make-ahead: an auto slot is at least lead_h away; an agent inside the lead is too_soon; the owner is not held to it', async () => {
  const w = world();
  const a = await queued(w);
  assert.ok(Date.parse(a.at) >= T0 + 12 * H, `slot ${a.at} is at least 12 h from now`);
  // The agent names a time inside the lead: refused, with the earliest allowed time.
  const d = await w.call('draft_save', { request_id: 'q-2', kind: 'social', channel: 'x-lohi', body: 'Mẹo nghe truyện audio khi chạy bộ: chọn giọng đọc chậm.' });
  await w.call('check', { id: d.id, revision: d.revision, verdict: 'pass', reasons: [] });
  const soon = await w.err(w.call('schedule', { id: d.id, scheduled_at: iso(T0 + 2 * H) }));
  assert.equal(soon.code, 'too_soon');
  assert.match(soon.message, /12 giờ/);
  assert.equal(w.queue(d.id), undefined, 'nothing was queued');
  assert.ok((await w.call('schedule', { id: d.id, scheduled_at: iso(T0 + 13 * H) })).scheduled_at);
  // The owner's own paths skip the lead.
  const now = await w.page('post_now', { id: d.id });
  assert.equal(now.scheduled_at, iso(T0));
  assert.equal((await w.page('reschedule', { id: d.id, scheduled_at: iso(T0 + H) })).scheduled_at, iso(T0 + H));
  // Lead 0 is no make-ahead: the first free slot, and an agent's near time is allowed.
  const z = world();
  await z.page('review_window', { lead_h: 0, lock_min: 15 });
  const first = await queued(z);
  assert.ok(Date.parse(first.at) < T0 + 2 * H, first.at);
});

test('edit: a save changes the words, bumps the revision, is the owner approval, and the claim carries that revision', async () => {
  const w = world();
  await facts(w);
  const { id, at } = await queued(w);
  const p0 = structuredClone(w.post(id));
  const checks0 = w.store.data.checks.length;
  const words = 'Chín bộ tiên hiệp đáng đọc nhất tháng này, mỗi bộ một lý do riêng, đọc thử ngay.';
  const out = await w.page('edit', { ref: id, revision: p0.revision, text: words });
  assert.deepEqual([out.ok, out.revision, out.at], [true, p0.revision + 1, at]);
  assert.deepEqual([out.review.state, out.review.post, out.review.edited.by], ['open', id, 'owner']);
  assert.equal(out.review.lock_at, iso(Date.parse(at) - 15 * MIN));
  assert.equal(w.post(id).body, words);
  assert.equal(w.post(id).state, 'scheduled');
  const row = w.store.data.checks.at(-1);
  assert.equal(w.store.data.checks.length, checks0 + 1);
  assert.deepEqual([row.checker_soot, row.verdict, row.revision, row.content_hash], ['owner', 'pass', p0.revision + 1, w.post(id).content_hash]);
  // The slot comes: the claim passes on the owner's row and carries exactly the saved words.
  w.now = Date.parse(at) + MIN;
  assert.deepEqual((await w.call('due', {})).publish, [id]);
  const { claim } = await w.call('claim', { id, action: 'publish' });
  assert.equal(claim.body, words);
  assert.equal(verifyClaim(claim, KEY, w.now), null);
});

test('edit: only changed fields; a new time goes through schedule and is checked against the lock, quiet hours and now', async () => {
  const w = world();
  const { id, at } = await queued(w);
  const rev = w.post(id).revision;
  const same = await w.err(w.page('edit', { ref: id, revision: rev }));
  assert.equal(same.code, 'invalid_request');
  assert.equal((await w.err(w.page('edit', { ref: id, revision: rev, at: iso(T0 + 5 * MIN) }))).code, 'bad_time', 'sooner than lock_min + 1 minute');
  assert.equal((await w.err(w.page('edit', { ref: id, revision: rev, at: iso(Date.parse('2026-11-24T17:30:00Z')) }))).code, 'bad_time', '00:30 is in quiet hours');
  assert.equal((await w.err(w.page('edit', { ref: id, revision: rev, at: 'soon' }))).code, 'bad_time');
  assert.equal(w.queue(id).scheduled_at, at, 'refusals changed nothing');
  const later = iso(Date.parse('2026-11-25T03:00:00Z'));
  const out = await w.page('edit', { ref: id, revision: rev, at: later });
  assert.deepEqual([out.revision, out.at, w.queue(id).scheduled_at, w.post(id).state], [rev + 1, later, later, 'scheduled']);
  assert.equal(out.review.lock_at, iso(Date.parse(later) - 15 * MIN));
});

test('edit: after the lock the post is frozen (locked); at the edge it is locked; an open intent is locked too', async () => {
  const w = world();
  const { id, at } = await queued(w);
  const rev = w.post(id).revision;
  w.now = Date.parse(at) - 16 * MIN;
  assert.equal(stateOf(w.post(id), w.queue(id), w.now, { lead_h: 12, lock_min: 15 }), 'open');
  w.now = Date.parse(at) - 15 * MIN; // exactly lock_at
  assert.equal(lockAt(Date.parse(at), { lock_min: 15 }), w.now);
  const late = await w.err(w.page('edit', { ref: id, revision: rev, text: 'Bản mới nhưng đã quá giờ khóa, không được lưu.' }));
  assert.equal(late.code, 'locked');
  assert.equal(w.post(id).revision, rev);
  assert.equal(w.post(id).body.startsWith(BODY), true, 'the words are the ones the owner saw before the lock');
  // The Poster has taken it: still locked.
  w.now = Date.parse(at) + MIN;
  await w.call('claim', { id, action: 'publish' });
  assert.equal((await w.err(w.page('edit', { ref: id, revision: rev, text: 'Đang đăng rồi, không sửa được nữa nhé.' }))).code, 'locked');
});

test('edit: a guard refusal says why and writes nothing; a stale revision is a conflict; an agent is owner_only', async () => {
  const w = world();
  const { id } = await queued(w);
  const p0 = structuredClone(w.post(id));
  const checks0 = w.store.data.checks.length;
  const bad = await w.err(w.page('edit', { ref: id, revision: p0.revision, text: 'Gói đọc chỉ 49k một tháng, mua ngay hôm nay.' }));
  assert.equal(bad.code, 'guard_refused');
  assert.match(bad.message, /49k/);
  assert.deepEqual([w.post(id).body, w.post(id).revision, w.post(id).content_hash, w.store.data.checks.length], [p0.body, p0.revision, p0.content_hash, checks0]);
  const pii = await w.err(w.page('edit', { ref: id, revision: p0.revision, text: 'Liên hệ 0912 345 678 để được tặng quà.' }));
  assert.equal(pii.code, 'guard_refused');
  // Another writer moved the revision.
  assert.equal((await w.err(w.page('edit', { ref: id, revision: p0.revision - 1, text: 'Một bản khác hẳn, đọc thử ngay hôm nay nhé.' }))).code, 'conflict');
  assert.equal((await w.err(w.page('edit', { ref: id, revision: p0.revision + 1, text: 'Một bản khác hẳn, đọc thử ngay hôm nay nhé.' }))).code, 'conflict');
  // A save is an approval: an agent calls the tool bare and is sent to draft_save + check.
  const agent = await w.err(w.agent('edit', { ref: id, revision: p0.revision, text: 'Tác tử không tự duyệt bản sửa của mình.' }));
  assert.equal(agent.code, 'owner_only');
  assert.match(agent.message, /draft_save/);
  assert.equal(w.post(id).revision, p0.revision);
  const d = await w.call('draft_save', { id, expected_revision: p0.revision, kind: 'social', channel: 'x-lohi', body: 'Tác tử sửa chữ đúng đường: lưu nháp rồi để Editor kiểm tra lại.' });
  assert.equal(d.state, 'draft', 'the agent route is a new draft that goes through check again');
});

test('edit: cover and music are refused where the post has none; own-cover paths must be images inside MARKETING_ROOT', async () => {
  const w = world();
  const { id } = await queued(w);
  const rev = w.post(id).revision;
  assert.equal((await w.err(w.page('edit', { ref: id, revision: rev, cover: { root: 'MARKETING_ROOT', path: 'a/b.jpg' } }))).code, 'cover_refused', 'a text post has no cover');
  assert.equal((await w.err(w.page('edit', { ref: id, revision: rev, music: { mode: 'original' } }))).code, 'invalid_request', 'music is for a TikTok video');
  assert.equal((await w.err(w.page('edit', { ref: 'MK-ABC123', revision: rev, text: 'Không có post kèm theo mục này nhé.' }))).code, 'invalid_request', 'an item ref needs its post');
});

test('held: a claim the guard refuses leaves the post held; edit without a time is refused, with a time it is queued again', async () => {
  const w = world();
  await facts(w);
  const q = await queued(w, { body: 'Gói Audio chỉ 49.000đ một tháng, nghe truyện thoải mái.', at: T0 + 23 * H + 30 * MIN });
  w.now = T0 + 25 * H; // 26 h after the facts were read; the slot (09:30 next day) has come, the facts are stale
  const out = await w.call('claim', { id: q.id, action: 'publish' });
  assert.equal(out.refused.code, 'fact_unsourced');
  const p = w.post(q.id);
  assert.equal(p.state, 'refused');
  assert.equal(p.brief.review.refusal.code, 'fact_unsourced');
  assert.equal(w.queue(q.id), undefined);
  // The desk shows it as held under Sắp lên with the reason.
  const item = await w.item(q.id);
  assert.deepEqual([item.stage, item.state, item.review.state, item.review.refusal.code], ['scheduled', 'held', 'held', 'fact_unsourced']);
  assert.match(item.review.refusal.reason, /49\.000/);
  assert.ok(item.review.slots.length >= 3 && item.review.slots.every(s => Date.parse(s) >= w.now + 16 * MIN));
  const row = (await w.call('page_view', { view: 'content', stage: 'scheduled' })).items.find(i => i.ref === q.id);
  assert.deepEqual([row.state, row.review.state, row.review.refusal.code], ['held', 'held', 'fact_unsourced']);
  // Without a new time the held post does not save; fixing the words and choosing a time requeues it.
  const fixed = 'Nghe truyện thoải mái cả tuần, gói Audio mở thử ngay hôm nay.';
  assert.equal((await w.err(w.page('edit', { ref: q.id, revision: p.revision, text: fixed }))).code, 'bad_time');
  assert.equal(w.post(q.id).state, 'refused');
  const when = iso(T0 + 28 * H + 10 * MIN);
  const saved = await w.page('edit', { ref: q.id, revision: p.revision, text: fixed, at: when });
  assert.deepEqual([saved.at, saved.review.state, w.post(q.id).state, w.queue(q.id).scheduled_at, w.post(q.id).brief.review.refusal], [when, 'open', 'scheduled', when, null]);
  w.now = Date.parse(when) + MIN;
  const { claim } = await w.call('claim', { id: q.id, action: 'publish' });
  assert.equal(claim.body, fixed);
});

test('the desk shows the window: the item and its row carry review, the words and the limit', async () => {
  const w = world();
  const { id, at } = await queued(w);
  const item = await w.item(id);
  assert.deepEqual([item.stage, item.state, item.at], ['scheduled', 'scheduled', at]);
  assert.deepEqual(item.plan.map(p => [p.channel, p.state, p.at]), [['x', 'scheduled', at]]);
  assert.deepEqual([item.review.post, item.review.revision, item.review.state, item.review.lock_min, item.review.lead_h], [id, w.post(id).revision, 'open', 15, 12]);
  assert.equal(item.review.slot_at, at);
  assert.equal(item.review.lock_at, iso(Date.parse(at) - 15 * MIN));
  assert.equal(item.posts[0].text, w.post(id).body);
  assert.equal(item.posts[0].max, 280);
  const row = (await w.call('page_view', { view: 'content', stage: 'scheduled' })).items.find(i => i.ref === id);
  assert.deepEqual(row.review, { lock_at: item.review.lock_at, state: 'open', refusal: null });
  // At the lock the same post reads as locked.
  w.now = Date.parse(at) - 10 * MIN;
  assert.equal((await w.item(id)).review.state, 'locked');
  // After the Poster posted an edited post the sheet still says who edited it.
  w.now = Date.parse(at) + MIN;
  const { claim } = await w.call('claim', { id, action: 'publish' });
  assert.equal((await w.item(id)).review.state, 'locked', 'publishing reads as locked');
  await w.call('record', { intent_id: claim.intent_id, url: 'https://x.com/lohi2com/status/1854000000000000001' });
  assert.equal((await w.item(id)).state, 'posted');
});

test('stop pulls a pending post by its P- ref; a post that is not waiting is not stopped twice', async () => {
  const w = world();
  const { id } = await queued(w);
  const out = await w.page('stop', { ref: id });
  assert.deepEqual([out.state, out.pulled], ['stopped', [id]]);
  assert.deepEqual([w.post(id).state, w.queue(id)], ['pulled', undefined]);
  assert.equal((await w.err(w.page('stop', { ref: id }))).code, 'conflict', 'a post that is not waiting is not stopped twice');
  assert.equal((await w.err(w.page('stop', { ref: 'nonsense' }))).code, 'invalid_request');
});

test('stop: an item stopped on the desk pulls the video post made from its folder', async () => {
  const w = world();
  const dir = 'channels/acme-video/campaigns/ep-1';
  await w.store.insert('library', { path: `${dir}/campaign.json`, kind: 'campaign', ref: 'MK-ABC123', product: 'acme', channel: 'acme-video', campaign: 'ep-1', title: 'Tập 1', meta: { platforms: ['tiktok'] } });
  const p = { ref: 'P-ABCDEF0123', kind: 'video', channel: 'tiktok-acme', brief: { campaign_dir: dir }, body: 'Tập 1.', state: 'scheduled', revision: 1, content_hash: 'h' };
  await w.store.insert('posts', p);
  await w.store.insert('queue', { post: p.ref, channel: p.channel, action: 'publish', scheduled_at: iso(T0 + 13 * H), intent_id: null, attempts: 0 });
  const out = await w.page('stop', { ref: 'MK-ABC123' });
  assert.deepEqual([out.state, out.pulled], ['stopped', [p.ref]]);
  assert.deepEqual([w.post(p.ref).state, w.queue(p.ref)], ['pulled', undefined]);
});

test('link_in_caption: a TikTok caption holds no link at check and edit; the claim leaves it so a post queued before still goes out', () => {
  const ch = { key: 'tiktok-lohi', ...CHANNEL_DEFAULTS.tiktok };
  const post = { kind: 'video', channel: 'tiktok-lohi', body: 'Chương 214 khiến cả hội im lặng.\n\nĐọc tại https://lohi2.com/novel/x #tienhiep', link: null };
  const bad = checkPlatform(post, ch);
  assert.deepEqual([bad.ok, bad.code], [false, 'link_in_caption']);
  assert.match(bad.detail, /bình luận/);
  assert.equal(checkPlatform(post, ch, { claim: true }).ok, true);
  assert.equal(checkPlatform({ ...post, body: 'Chương 214 khiến cả hội im lặng. #tienhiep', link: 'https://lohi2.com/novel/x' }, ch).ok, true, 'the link rides in `link`');
  const x = { key: 'x-lohi', ...CHANNEL_DEFAULTS.x };
  assert.equal(checkPlatform({ kind: 'social', channel: 'x-lohi', body: 'Đọc tại https://lohi2.com/novel/x' }, x).ok, true, 'X keeps the link in the text');
  const checks = autoChecks(post, { channel: ch, facts: [], log: [], now: T0, assets: [] });
  assert.equal(checks.find(a => a.rule === 'platform').code, 'link_in_caption');
});

// ---------- a video post: cover, music, and what the desk reads ----------

const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]);
const DIR = 'channels/acme-video/campaigns/ep-1';

/** A campaign folder with a delivered video, covers and a video post queued on a TikTok account. */
async function videoWorld({ channel = 'tiktok-acme' } = {}) {
  const w = world();
  const root = await mkdtemp(join(tmpdir(), 'mk-rw-'));
  w.env.MARKETING_ROOT = root;
  await mkdir(join(root, DIR, '08-delivery', 'covers'), { recursive: true });
  await mkdir(join(root, DIR, '.hidden'), { recursive: true });
  await writeFile(join(root, DIR, '08-delivery', 'final.mp4'), 'video');
  await writeFile(join(root, DIR, '08-delivery', 'cover.jpg'), JPG);
  await writeFile(join(root, DIR, '08-delivery', 'covers', 'f1.png'), PNG);
  await writeFile(join(root, DIR, '08-delivery', 'mine.webp'), Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 '), Buffer.alloc(8)]));
  await writeFile(join(root, DIR, '08-delivery', 'fake.jpg'), 'not an image at all, just words in a file');
  await writeFile(join(root, DIR, '.hidden', 'x.jpg'), JPG);
  await writeFile(join(root, DIR, '08-delivery', 'notes.txt'), 'x');
  await writeFile(join(root, 'products.json'), JSON.stringify({ products: [{ id: 'acme', name: 'Acme', video_channels: ['acme-video'] }] }));
  const outside = await mkdtemp(join(tmpdir(), 'mk-out-'));
  await writeFile(join(outside, 'o.jpg'), JPG);
  await symlink(join(outside, 'o.jpg'), join(root, DIR, '08-delivery', 'link.jpg'));
  await w.store.insert('library', { path: `${DIR}/campaign.json`, kind: 'campaign', ref: 'MK-ABC123', product: 'acme', channel: 'acme-video', campaign: 'ep-1', title: 'Tập 1', meta: { platforms: [channel.split('-')[0]], delivery: ['final.mp4'], tiktok: { file: `${DIR}/08-delivery/final.mp4`, caption: 'cũ' } } });
  await w.call('channels_setup', { channels: [{ id: channel, account: 'acme' }] });
  await w.page('resume', { channel });
  const post = { ref: 'P-ABCDEF0123', kind: 'video', channel, brief: { campaign_dir: DIR, title: 'Tập 1' }, body: 'Người cuối cùng còn giữ kiếm.\n\n#tienhiep #kiemhiep', link: 'https://lohi2.com/novel/x', state: 'scheduled', revision: 1 };
  const { hashOf } = await import('../tools/lib/ops.mjs');
  await w.store.insert('posts', { ...post, content_hash: hashOf(post) });
  await w.store.insert('assets', { ref: 'A-1', post: post.ref, kind: 'video', path: `${DIR}/08-delivery/final.mp4`, meta: { sha256: 'a'.repeat(64), duration_s: 58 }, pretest: { passed: true, method: 'micro-fish', bar: 35, hooks: [] } });
  await w.store.insert('queue', { post: post.ref, channel, action: 'publish', scheduled_at: iso(T0 + 13 * H), intent_id: null, attempts: 0 });
  return { w, post: post.ref };
}

test('video post: the owner picks a cover and the TikTok music; a bad cover is cover_refused; the desk reads them back', async () => {
  const { w, post } = await videoWorld();
  const rev = w.post(post).revision;
  const cover = { root: 'MARKETING_ROOT', path: `${DIR}/08-delivery/covers/f1.png` };
  for (const [path, why] of [['../x.jpg', 'outside'], [`${DIR}/.hidden/x.jpg`, 'hidden folder'], [`${DIR}/08-delivery/fake.jpg`, 'not an image'], [`${DIR}/08-delivery/notes.txt`, 'not an image type'], [`${DIR}/08-delivery/missing.jpg`, 'missing'], [`${DIR}/08-delivery/link.jpg`, 'link out of the root'], [`${DIR}/08-delivery`, 'a folder']]) {
    assert.equal((await w.err(w.page('edit', { ref: post, revision: rev, cover: { root: 'MARKETING_ROOT', path } }))).code, 'cover_refused', why);
  }
  assert.equal((await w.err(w.page('edit', { ref: post, revision: rev, cover: { root: 'OTHER', path: cover.path } }))).code, 'cover_refused');
  assert.equal((await w.err(w.page('edit', { ref: post, revision: rev, music: { mode: 'track' } }))).code, 'invalid_request', 'a named track needs its name');
  assert.equal((await w.err(w.page('edit', { ref: post, revision: rev, music: { mode: 'loud' } }))).code, 'invalid_request');
  assert.equal(w.post(post).revision, rev, 'refusals changed nothing');
  const out = await w.page('edit', { ref: 'MK-ABC123', post, revision: rev, cover, music: { mode: 'track', track: ' Lối Nhỏ ' } });
  assert.equal(out.revision, rev + 1);
  const saved = w.post(post).brief.review;
  assert.deepEqual([saved.cover.path, saved.cover.by, saved.cover.sha256.length, saved.music], [cover.path, 'owner', 64, { mode: 'track', track: 'Lối Nhỏ' }]);
  assert.equal(w.post(post).content_hash, w.store.data.checks.at(-1).content_hash, 'cover and music do not change the content hash other plugins verify');
  const item = await w.item('MK-ABC123');
  assert.deepEqual([item.stage, item.state, item.at, item.review.post, item.review.state], ['scheduled', 'scheduled', iso(T0 + 13 * H), post, 'open']);
  assert.deepEqual(item.video.cover, { root: 'MARKETING_ROOT', path: cover.path, by: 'owner' });
  assert.deepEqual(item.video.music, { mode: 'track', track: 'Lối Nhỏ' });
  assert.deepEqual([item.video.link, item.video.max, item.video.result, item.video.tiktok.caption], ['https://lohi2.com/novel/x', 2200, null, w.post(post).body]);
  assert.deepEqual(item.video.images.map(i => i.path).sort(), ['cover.jpg', 'fake.jpg', 'mine.webp'].map(f => `${DIR}/08-delivery/${f}`), 'the images beside the video by extension; a link out of the root is left out');
  assert.equal(item.posts[0].text, w.post(post).body);
  assert.deepEqual(item.plan.map(p => [p.channel, p.state]), [['tiktok', 'scheduled']]);
});

test('video post: the caption of a TikTok video holds no link, on save too; a Facebook video has no music', async () => {
  const { w, post } = await videoWorld();
  const rev = w.post(post).revision;
  const bad = await w.err(w.page('edit', { ref: post, revision: rev, text: 'Đọc tại https://lohi2.com/novel/x ngay nhé #tienhiep' }));
  assert.equal(bad.code, 'guard_refused');
  assert.match(bad.message, /Chú thích TikTok/);
  assert.equal((await w.page('edit', { ref: post, revision: rev, text: 'Đọc ngay trên Lohi, link ở bình luận #tienhiep' })).revision, rev + 1);
  const fb = await videoWorld({ channel: 'facebook-acme' });
  assert.equal((await fb.w.err(fb.w.page('edit', { ref: fb.post, revision: 1, music: { mode: 'original' } }))).code, 'invalid_request');
  const item = await fb.w.item('MK-ABC123');
  assert.equal(item.video.music, null);
  assert.deepEqual(item.plan.map(p => [p.channel, p.state, p.at]), [['facebook', 'scheduled', iso(T0 + 13 * H)]], 'a Facebook video post is a plan row of its own');
});

// ---------- review fixes: who may skip the lead, all-or-nothing saves, replies, older captions ----------

test('lead: only the desk skips it; an agent reschedule or post_now inside the lead is too_soon', async () => {
  const w = world();
  const q = await queued(w);
  for (const [op, extra] of [['reschedule', { scheduled_at: iso(T0 + 2 * H) }], ['post_now', {}]]) {
    assert.equal((await w.err(w.agent(op, { id: q.id, ...extra }))).code, 'too_soon', op);
  }
  assert.equal(w.queue(q.id).scheduled_at, q.at, 'the agent moved nothing');
  assert.equal((await w.page('reschedule', { id: q.id, scheduled_at: iso(T0 + 2 * H) })).scheduled_at, iso(T0 + 2 * H));
});

test('edit: a save whose new time schedule() would refuse writes nothing (a channel the owner now posts by hand)', async () => {
  const w = world();
  const q = await queued(w);
  const rev = w.post(q.id).revision, checks = w.store.data.checks.length;
  await w.page('set_limits', { channel: 'x-lohi', publisher: 'hand' });
  const out = await w.err(w.page('edit', { ref: q.id, revision: rev, text: 'Một câu mới hoàn toàn cho bài này.', at: iso(T0 + 13 * H) }));
  assert.equal(out.code, 'handoff_channel');
  assert.deepEqual([w.post(q.id).revision, w.store.data.checks.length], [rev, checks], 'no new revision, no owner check row');
});

test('reply: a reply is not held to the review lead', async () => {
  const w = world();
  await w.call('channels_setup', { channels: [{ id: 'x-lohi', account: 'lohi2com' }] });
  await w.page('resume', { channel: 'x-lohi' });
  const saved = await w.call('reply_save', { channel: 'x-lohi', items: [{ reply_url: 'https://x.com/reader_vn/status/11', thread_url: 'https://x.com/lohi2com/status/2', author_handle: '@reader_vn', text: 'Cảm ơn! Chương 3 hay nhất đó', class: 'safe' }] });
  const d = await w.call('draft_save', { request_id: 'rp-1', kind: 'reply', channel: 'x-lohi', parent: saved.saved[0].id, body: 'Cảm ơn bạn đã đọc tới chương 3 nhé!' });
  await w.call('check', { id: d.id, revision: d.revision, verdict: 'pass', reasons: [] });
  const s = await w.call('schedule', { id: d.id });
  assert.ok(Date.parse(s.scheduled_at) < T0 + 12 * H, `reply slot ${s.scheduled_at} is not pushed past the lead`);
});

test('link_in_caption: a TikTok post queued with a link in its caption still saves a cover, music or time change', async () => {
  const { w, post } = await videoWorld();
  const { hashOf } = await import('../tools/lib/ops.mjs');
  const p = { ...w.post(post) };
  const body = `${p.body}\nhttps://lohi2.com/novel/x`;
  await w.store.update('posts', [eq('ref', post)], { body, content_hash: hashOf({ ...p, body }) });
  assert.equal((await w.page('edit', { ref: post, revision: p.revision, music: { mode: 'original' } })).revision, p.revision + 1);
  assert.equal((await w.err(w.page('edit', { ref: post, revision: p.revision + 1, text: `${body} ` }))).code, 'guard_refused', 'new words are judged on the rule');
});
