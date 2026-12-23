// M2 of the review window: cover candidates on import (cover.jpg + spot frames, deduped by sha256, at_s from
// delivery.json), the claim that carries revision, cover, music and link_as, `cover_changed` and `record {result}`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { run } from '../tools/marketing.mjs';
import { fakeStore } from './fake-store.mjs';
import { verifyClaim } from '../tools/lib/claim.mjs';
import { cleanResult } from '../tools/lib/video-result.mjs';

const KEY = 'k'.repeat(32);
const T0 = Date.parse('2026-11-24T03:00:00Z'); // 10:00 in Asia/Ho_Chi_Minh
const MIN = 60_000, H = 60 * MIN;
const CAMP = 'channels/acme-video/campaigns/ep-1';
const FOLDER = `${CAMP}/08-delivery/s1-9x16`;
const jpg = n => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(300, n), Buffer.from([0xff, 0xd9])]);
const sha = b => createHash('sha256').update(b).digest('hex');
const put = (root, rel, data) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data)); };

/**
 * An mvf campaign delivered for TikTok (and Facebook): `images` maps a file name beside the cut to its bytes; `covers` is
 * what delivery.json says about them.
 */
function campaign({ images = { 'cover.jpg': jpg(1) }, covers, caption = 'Người cuối cùng còn giữ kiếm.\n\n#tienhiep' } = {}) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'vc-')));
  put(root, 'products.json', { products: [{ id: 'acme', name: 'Acme', video_channels: ['acme-video'], accounts: { tiktok: [{ handle: 'acme', video_channel: 'acme-video' }] } }] });
  put(root, `${CAMP}/campaign.json`, { slug: 'ep-1', product: 'acme' });
  put(root, `${CAMP}/05-scripts/s1.json`, { id: 's1', spine: { question: 'Tập 1' }, beats: [{ role: 'hook', onscreen: 'Bạn có biết?' }] });
  put(root, `${CAMP}/06-pretest/r1/decision.json`, { method: 'simulated-panel', winner: 's1/H1' });
  put(root, `${CAMP}/06-pretest/r1/microfish/judge.json`, { sim: 'micro-fish', stimuli: { A: { id: 's1/H1', kind: 'candidate', n: 40, watch_through: 60 }, C: { id: 'control', kind: 'control', n: 40, watch_through: 20 } } });
  const files = {};
  for (const p of ['tiktok', 'facebook']) {
    put(root, `${FOLDER}/${p}/s1-H1-${p}.mp4`, 'video bytes');
    put(root, `${FOLDER}/${p}/${p === 'tiktok' ? 'caption.txt' : 'post.txt'}`, p === 'tiktok' ? caption : `Facebook: ${caption}`);
    for (const [name, b] of Object.entries(images)) put(root, `${FOLDER}/${p}/${name}`, b);
    files[p] = { video: `08-delivery/s1-9x16/${p}/s1-H1-${p}.mp4`, fails: 0, warns: 0, qa: [{ level: 'PASS', code: 'Q0', msg: '1080x1920 30fps 20.00s 5MB' }], ...(covers ? { covers } : {}) };
  }
  put(root, `${FOLDER}/delivery.json`, { script: 's1', hook: 'H1', canvas: '9x16', files, draft: false });
  return root;
}

async function world(root, { window } = {}) {
  const w = { now: T0 };
  w.store = fakeStore({ clock: () => w.now, ...(window !== undefined ? { window } : {}) });
  w.env = { MARKETING_CLAIM_KEY: KEY, MARKETING_ROOT: root };
  w.call = (name, input, extra = {}) => run(name, { input, ...extra }, { store: w.store, now: w.now, env: w.env, fetchImpl: async () => { throw new Error('no network'); } });
  w.page = (op, input = {}) => w.call('page_action', { op, request_id: `r-${Math.random()}`, ...input }, { page: { page: 'queue' } });
  w.err = p => p.then(() => assert.fail('expected a refusal'), e => ({ code: e.code, message: e.message }));
  w.import = (over = {}) => w.call('video_import', { request_id: `v-${Math.random()}`, campaign: CAMP, channels: ['tiktok-acme', 'facebook-acme'], ...over });
  w.post = ref => w.store.data.posts.find(p => p.ref === ref);
  w.covers = ref => w.store.data.assets.filter(a => a.post === ref && a.kind === 'cover');
  await w.call('channels_setup', { channels: [{ id: 'tiktok-acme', account: '@acme' }, { id: 'facebook-acme', account: 'https://www.facebook.com/acme' }] });
  for (const c of ['tiktok-acme', 'facebook-acme']) await w.page('resume', { channel: c });
  return w;
}
const ids = out => Object.fromEntries(out.posts.map(p => [p.channel.split('-')[0], p.id]));
/** Check and schedule an imported post: due now, or at `at` (ms). */
async function ready(w, id, at = w.now - MIN) {
  const p = w.post(id);
  const c = await w.call('check', { id, revision: p.revision, verdict: 'pass', reasons: [] });
  assert.equal(c.verdict, 'pass', JSON.stringify(c.auto?.filter(a => !a.ok)));
  await w.call('schedule', { id, scheduled_at: new Date(at).toISOString() });
}
/** The library item (MK-ABC123) the desk shows for the delivered TikTok video. */
const ITEM = 'MK-ABC123';
const libraryItem = w => w.store.insert('library', { path: `${CAMP}/campaign.json`, kind: 'campaign', ref: ITEM, product: 'acme', channel: 'acme-video', campaign: 'ep-1', title: 'Tập 1', meta: { platforms: ['tiktok'], delivery: ['final.mp4'], tiktok: { file: `${FOLDER}/tiktok/s1-H1-tiktok.mp4`, caption: 'cũ' } } });
const cleanup = root => rmSync(root, { recursive: true, force: true });

// ---------- import ----------

test('import: cover.jpg and the spot frames become cover candidates, the same picture once, at_s from delivery.json when it says', async () => {
  const same = jpg(3);
  const root = campaign({
    images: { 'cover.jpg': jpg(1), 'spot-0.jpg': same, 'spot-1.jpg': jpg(2), 'spot-2.jpg': same, 'spot-3.jpg': Buffer.from('this is text, not an image'), 'notes.txt': 'x' },
    covers: [{ file: 'spot-0.jpg', at_s: 2.5 }, { file: 'spot-1.jpg', at_s: 9 }, { file: 'spot-2.jpg', at_s: 14 }, { file: 'cover.jpg', at_s: 0 }, { file: '../../escape.jpg', at_s: 1 }, { file: 'missing.jpg', at_s: 3 }],
  });
  try {
    const w = await world(root);
    const id = ids(await w.import()).tiktok;
    await ready(w, id, T0 + 13 * H);
    const rows = w.covers(id).map(a => [a.path.split('/').pop(), a.meta.sha256, a.meta.at_s, a.meta.kind]);
    assert.deepEqual(rows, [
      ['cover.jpg', sha(jpg(1)), 0, 'first'],
      ['spot-0.jpg', sha(same), 2.5, 'frame'],
      ['spot-1.jpg', sha(jpg(2)), 9, 'frame'],
    ], 'spot-2 is the same picture as spot-0 (one candidate); spot-3 and notes.txt are not images; a path out of the folder is skipped');
    assert.ok(w.covers(id).every(a => a.path.startsWith(`${FOLDER}/tiktok/`)), 'paths are relative to MARKETING_ROOT');
    assert.deepEqual(w.post(id).asset_ids.length, w.store.data.assets.filter(a => a.post === id).length, 'the post lists its candidates');
    // The desk reads them back, with the root and the time.
    await libraryItem(w);
    const item = await w.call('page_view', { view: 'item', ref: ITEM });
    assert.deepEqual(item.video.covers.map(c => [c.root, c.path.split('/').pop(), c.at_s, c.kind]), [['MARKETING_ROOT', 'cover.jpg', 0, 'first'], ['MARKETING_ROOT', 'spot-0.jpg', 2.5, 'frame'], ['MARKETING_ROOT', 'spot-1.jpg', 9, 'frame']]);
  } finally { cleanup(root); }
});

test('import: at_s is null without delivery.json covers; only cover.jpg is one candidate; no image is none and the import still works', async () => {
  const a = campaign({ images: { 'cover.jpg': jpg(1), 'spot-0.jpg': jpg(2) } });
  const b = campaign({ images: {} });
  try {
    const w = await world(a);
    const id = ids(await w.import()).tiktok;
    assert.deepEqual(w.covers(id).map(c => [c.path.split('/').pop(), c.meta.at_s, c.meta.kind]), [['cover.jpg', null, 'first'], ['spot-0.jpg', null, 'frame']]);
    const one = campaign({ images: { 'cover.jpg': jpg(1) } });
    try {
      const w1 = await world(one);
      assert.equal(w1.covers(ids(await w1.import()).tiktok).length, 1);
    } finally { cleanup(one); }
    const none = await world(b);
    const out = await none.import();
    assert.equal(out.posts.length, 2);
    assert.equal(none.covers(ids(out).tiktok).length, 0);
    assert.equal(none.post(ids(out).tiktok).state, 'draft', 'a delivery without a cover is still a post');
  } finally { cleanup(a); cleanup(b); }
});

test('import: a change in the covers alone keeps the revision, the state and the queue slot; the candidates are replaced', async () => {
  const root = campaign({ images: { 'cover.jpg': jpg(1), 'spot-0.jpg': jpg(2) }, covers: [{ file: 'spot-0.jpg', at_s: 4 }] });
  try {
    const w = await world(root);
    const id = ids(await w.import()).tiktok;
    await ready(w, id);
    const before = { revision: w.post(id).revision, state: w.post(id).state, hash: w.post(id).content_hash, slot: w.store.data.queue.find(q => q.post === id).scheduled_at, checks: w.store.data.checks.length };
    assert.equal(before.state, 'scheduled');
    // mvf re-exports other frames: spot-0 changes, a new frame is added.
    put(root, `${FOLDER}/tiktok/spot-0.jpg`, jpg(9));
    put(root, `${FOLDER}/tiktok/spot-1.jpg`, jpg(8));
    const again = await w.import();
    assert.deepEqual(again.posts.map(p => [p.id, p.unchanged, p.revision]), [[id, true, before.revision], [ids(again).facebook, true, 1]]);
    assert.deepEqual([w.post(id).revision, w.post(id).state, w.post(id).content_hash, w.store.data.queue.find(q => q.post === id)?.scheduled_at, w.store.data.checks.length], [before.revision, before.state, before.hash, before.slot, before.checks]);
    assert.deepEqual(w.covers(id).map(c => [c.path.split('/').pop(), c.meta.sha256]), [['cover.jpg', sha(jpg(1))], ['spot-0.jpg', sha(jpg(9))], ['spot-1.jpg', sha(jpg(8))]]);
    assert.equal(w.post(id).asset_ids.length, w.store.data.assets.filter(a => a.post === id).length);
    // The words changing still bumps the revision and unqueues (the old rule).
    put(root, `${FOLDER}/tiktok/caption.txt`, 'Một lời khác hẳn.');
    const changed = await w.import();
    assert.deepEqual([changed.posts.find(p => p.id === id).revision, w.post(id).state, w.store.data.queue.some(q => q.post === id)], [before.revision + 1, 'draft', false]);
  } finally { cleanup(root); }
});

test('import: a URL in a TikTok caption moves to link; other platforms keep their text', async () => {
  const root = campaign({ caption: 'Người cuối cùng còn giữ kiếm. Đọc tại https://lohi2.com/truyen/x.\n\n#tienhiep' });
  try {
    const w = await world(root);
    const out = await w.import();
    const t = w.post(ids(out).tiktok), f = w.post(ids(out).facebook);
    assert.deepEqual([t.body, t.link], ['Người cuối cùng còn giữ kiếm. Đọc tại\n\n#tienhiep', 'https://lohi2.com/truyen/x']);
    assert.equal(f.body.includes('https://lohi2.com/truyen/x'), true);
    assert.equal(f.link, null);
    const c = await w.call('check', { id: t.ref, revision: t.revision, verdict: 'pass', reasons: [] });
    assert.equal(c.verdict, 'pass', 'link_in_caption passes once the link is out of the caption');
  } finally { cleanup(root); }
});

// ---------- claim ----------

test('claim: carries the revision, the chosen cover with its sha, the TikTok music and link_as comment; Facebook gets link_as caption and no music', async () => {
  const root = campaign({ images: { 'cover.jpg': jpg(1), 'spot-0.jpg': jpg(2) }, covers: [{ file: 'spot-0.jpg', at_s: 4 }] });
  try {
    const w = await world(root);
    const out = await w.import();
    const { tiktok, facebook } = ids(out);
    const pick = `${FOLDER}/tiktok/spot-0.jpg`;
    await ready(w, tiktok, T0 + 13 * H);
    const saved = await w.page('edit', { ref: tiktok, revision: 1, cover: { root: 'MARKETING_ROOT', path: pick }, music: { mode: 'track', track: 'Lối Nhỏ' }, at: new Date(T0 + H).toISOString() });
    assert.equal(saved.revision, 2);
    w.now = T0 + H + MIN;
    await ready(w, facebook);
    const { claim } = await w.call('claim', { id: tiktok, action: 'publish' });
    assert.equal(verifyClaim(claim, KEY, w.now), null);
    assert.deepEqual([claim.revision, claim.cover, claim.music, claim.link_as], [2, { root: 'MARKETING_ROOT', path: pick, sha256: sha(jpg(2)) }, { mode: 'track', track: 'Lối Nhỏ' }, 'comment']);
    assert.notEqual(verifyClaim({ ...claim, cover: { ...claim.cover, sha256: sha(jpg(1)) } }, KEY, w.now), null, 'the cover is signed');
    assert.notEqual(verifyClaim({ ...claim, music: { mode: 'original', track: '' } }, KEY, w.now), null, 'so is the music');
    const fb = (await w.call('claim', { id: facebook, action: 'publish' })).claim;
    assert.deepEqual([fb.revision, fb.cover, fb.music, fb.link_as], [1, null, undefined, 'caption'], 'no chosen cover: the platform default; no music outside TikTok');
  } finally { cleanup(root); }
});

test('claim: no owner choices means cover null and music auto', async () => {
  const root = campaign();
  try {
    const w = await world(root);
    const { tiktok } = ids(await w.import());
    await ready(w, tiktok);
    const { claim } = await w.call('claim', { id: tiktok, action: 'publish' });
    assert.deepEqual([claim.cover, claim.music, claim.link_as, claim.revision], [null, { mode: 'auto', track: '' }, 'comment', 1]);
  } finally { cleanup(root); }
});

test('claim: a cover file that changed after the save is cover_changed; the post is held with the reason and nothing goes out', async () => {
  const root = campaign({ images: { 'cover.jpg': jpg(1), 'spot-0.jpg': jpg(2) } });
  try {
    const w = await world(root);
    const { tiktok } = ids(await w.import());
    const pick = `${FOLDER}/tiktok/spot-0.jpg`;
    await ready(w, tiktok, T0 + 13 * H);
    await w.page('edit', { ref: tiktok, revision: 1, cover: { root: 'MARKETING_ROOT', path: pick }, at: new Date(T0 + H).toISOString() });
    put(root, pick, jpg(7)); // mvf re-exported over the chosen frame
    w.now = T0 + H + MIN;
    const out = await w.call('claim', { id: tiktok, action: 'publish' });
    assert.equal(out.refused.code, 'cover_changed');
    assert.equal(out.done, true);
    const p = w.post(tiktok);
    assert.deepEqual([p.state, p.brief.review.refusal.code, p.brief.review.refusal.revision, w.store.data.queue.some(q => q.post === tiktok), w.store.data.publish_log.length], ['refused', 'cover_changed', p.revision, false, 0]);
    await libraryItem(w);
    const item = await w.call('page_view', { view: 'item', ref: ITEM });
    assert.deepEqual([item.state, item.review.state, item.review.refusal.code], ['held', 'held', 'cover_changed']);
    // The owner picks again with a new time: the post is queued and the claim passes with the file as it is now.
    const when = new Date(w.now + 2 * H).toISOString();
    await w.page('edit', { ref: tiktok, revision: p.revision, cover: { root: 'MARKETING_ROOT', path: pick }, at: when });
    w.now += 2 * H + MIN;
    const { claim } = await w.call('claim', { id: tiktok, action: 'publish' });
    assert.equal(claim.cover.sha256, sha(jpg(7)));
    // A missing file is the same refusal.
    const w2 = await world(root);
    const { tiktok: t2 } = ids(await w2.import({ request_id: 'v-again' }));
    await ready(w2, t2, T0 + 13 * H);
    await w2.page('edit', { ref: t2, revision: 1, cover: { root: 'MARKETING_ROOT', path: pick }, at: new Date(T0 + H).toISOString() });
    rmSync(join(root, pick));
    w2.now = T0 + H + MIN;
    assert.equal((await w2.call('claim', { id: t2, action: 'publish' })).refused.code, 'cover_changed');
  } finally { cleanup(root); }
});

test('a video file that is gone: scheduling refuses and writes nothing; at the claim the post is held; the file back and a new time send it', async () => {
  const root = campaign();
  try {
    const w = await world(root);
    const { tiktok } = ids(await w.import());
    const file = join(root, `${FOLDER}/tiktok/s1-H1-tiktok.mp4`);
    const p = w.post(tiktok);
    assert.equal((await w.call('check', { id: tiktok, revision: p.revision, verdict: 'pass', reasons: [] })).verdict, 'pass');
    rmSync(file);
    const no = await w.err(w.call('schedule', { id: tiktok, scheduled_at: new Date(T0 - MIN).toISOString() }));
    assert.equal(no.code, 'video_missing');
    assert.match(no.message, /s1-H1-tiktok\.mp4/);
    assert.deepEqual([w.post(tiktok).state, w.store.data.queue.length], ['ready', 0]);

    put(root, `${FOLDER}/tiktok/s1-H1-tiktok.mp4`, 'video bytes');
    await w.call('schedule', { id: tiktok, scheduled_at: new Date(T0 - MIN).toISOString() });
    rmSync(file); // the library moved after the post was queued
    assert.equal((await w.call('claim', { id: tiktok, action: 'publish' })).refused.code, 'video_missing');
    assert.deepEqual([w.post(tiktok).state, w.post(tiktok).brief.review.refusal.code, w.store.data.publish_log.length], ['refused', 'video_missing', 0], 'held, and no upload was tried');

    const at = new Date(T0 + 2 * H).toISOString();
    assert.equal((await w.err(w.page('edit', { ref: tiktok, revision: p.revision, at }))).code, 'video_missing', 'a new time alone does not queue a post with no file');
    put(root, `${FOLDER}/tiktok/s1-H1-tiktok.mp4`, 'video bytes');
    await w.page('edit', { ref: tiktok, revision: p.revision, at });
    w.now = T0 + 2 * H + MIN;
    assert.ok((await w.call('claim', { id: tiktok, action: 'publish' })).claim);
  } finally { cleanup(root); }
});

test('held cover_changed: a save with only a new time re-hashes the stored cover, so the next claim goes out', async () => {
  const root = campaign({ images: { 'cover.jpg': jpg(1), 'spot-0.jpg': jpg(2) } });
  try {
    const w = await world(root);
    const { tiktok } = ids(await w.import());
    const pick = `${FOLDER}/tiktok/spot-0.jpg`;
    await ready(w, tiktok, T0 + 13 * H);
    await w.page('edit', { ref: tiktok, revision: 1, cover: { root: 'MARKETING_ROOT', path: pick }, at: new Date(T0 + H).toISOString() });
    put(root, pick, jpg(8));
    w.now = T0 + H + MIN;
    assert.equal((await w.call('claim', { id: tiktok, action: 'publish' })).refused.code, 'cover_changed');
    // The desk re-picks the same tile: the page sends no cover (same path), only the new time.
    const when = new Date(w.now + 2 * H).toISOString();
    await w.page('edit', { ref: tiktok, revision: w.post(tiktok).revision, at: when });
    assert.equal(w.post(tiktok).brief.review.cover.sha256, sha(jpg(8)));
    w.now += 2 * H + MIN;
    const { claim } = await w.call('claim', { id: tiktok, action: 'publish' });
    assert.equal(claim.cover.sha256, sha(jpg(8)));
  } finally { cleanup(root); }
});

test('re-import after the owner edited the caption keeps the edit, the cover, the music and the slot', async () => {
  const root = campaign({ images: { 'cover.jpg': jpg(1), 'spot-0.jpg': jpg(2) } });
  try {
    const w = await world(root, { window: { lead_h: 0, lock_min: 15 } });
    const { tiktok } = ids(await w.import());
    await ready(w, tiktok, T0 + 5 * H);
    const cover = { root: 'MARKETING_ROOT', path: `${FOLDER}/tiktok/spot-0.jpg` };
    await w.page('edit', { ref: tiktok, revision: w.post(tiktok).revision, text: 'Chữ của chủ bàn, đọc ngay.', cover, music: { mode: 'original' } });
    const before = { ...w.post(tiktok) };
    const out = await w.import({ request_id: 'v-again' });
    const again = out.posts.find(p => p.id === tiktok);
    assert.equal(again.unchanged, true);
    const p = w.post(tiktok);
    assert.deepEqual([p.body, p.revision, p.state, p.content_hash, p.brief.review.cover.path, p.brief.review.music.mode], [before.body, before.revision, 'scheduled', before.content_hash, cover.path, 'original']);
    assert.ok(w.store.data.queue.some(q => q.post === tiktok), 'still queued');
    // A new cut (the video changed) goes back to draft for a check, still with the owner's words and choices.
    put(root, `${FOLDER}/tiktok/s1-H1-tiktok.mp4`, 'a new cut');
    await w.import({ request_id: 'v-third' });
    const q = w.post(tiktok);
    assert.deepEqual([q.body, q.state, q.brief.review.music.mode], [before.body, 'draft', 'original']);
  } finally { cleanup(root); }
});

test('claim: an open intent is re-issued with the stored cover and the publisher only looks', async () => {
  const root = campaign({ images: { 'cover.jpg': jpg(1), 'spot-0.jpg': jpg(2) } });
  try {
    const w = await world(root);
    const { tiktok } = ids(await w.import());
    const pick = `${FOLDER}/tiktok/spot-0.jpg`;
    await ready(w, tiktok, T0 + 13 * H);
    await w.page('edit', { ref: tiktok, revision: 1, cover: { root: 'MARKETING_ROOT', path: pick }, at: new Date(T0 + H).toISOString() });
    w.now = T0 + H + MIN;
    const first = (await w.call('claim', { id: tiktok, action: 'publish' })).claim;
    put(root, pick, jpg(7));
    w.now += 31 * MIN; // the intent is stale: the Poster may have posted
    const again = await w.call('claim', { id: tiktok, action: 'publish' });
    assert.equal(again.verify_first, true);
    assert.deepEqual([again.claim.intent_id, again.claim.cover.sha256], [first.intent_id, sha(jpg(2))]);
  } finally { cleanup(root); }
});

// ---------- record result ----------

test('record: the Poster\'s result is kept in brief.result and the desk reads it; the post is published', async () => {
  const root = campaign();
  try {
    const w = await world(root);
    const { tiktok } = ids(await w.import());
    await ready(w, tiktok);
    await libraryItem(w);
    const { claim } = await w.call('claim', { id: tiktok, action: 'publish' });
    const rec = await w.call('record', { intent_id: claim.intent_id, url: 'https://www.tiktok.com/@acme/video/1', result: { mode: 'auto', track: ' Lối Nhỏ ', artist: 'Đen', link_comment: 'pinned', cover: 'set', note: 'x'.repeat(400), extra: 'dropped' } });
    assert.equal(rec.state, 'published');
    const r = w.post(tiktok).brief.result;
    assert.deepEqual([r.mode, r.track, r.artist, r.link_comment, r.cover, r.note.length, r.extra], ['auto', 'Lối Nhỏ', 'Đen', 'pinned', 'set', 300, undefined]);
    const item = await w.call('page_view', { view: 'item', ref: ITEM });
    assert.deepEqual(item.video.result, r);
    // A replayed record changes nothing.
    assert.equal((await w.call('record', { intent_id: claim.intent_id, url: 'https://www.tiktok.com/@acme/video/1', result: { mode: 'original' } })).replayed, true);
    assert.equal(w.post(tiktok).brief.result.mode, 'auto');
  } finally { cleanup(root); }
});

test('record: a malformed result never fails the record; the older words are mapped', async () => {
  const root = campaign();
  try {
    const w = await world(root);
    const { tiktok, facebook } = ids(await w.import());
    for (const [id, bad] of [[tiktok, 'a string'], [facebook, [1, 2]]]) {
      await ready(w, id);
      const { claim } = await w.call('claim', { id, action: 'publish' });
      const rec = await w.call('record', { intent_id: claim.intent_id, url: 'https://example.com/p/1', result: bad });
      assert.equal(rec.state, 'published');
      assert.equal(w.post(id).state, 'published');
      assert.equal(w.post(id).brief.result, undefined);
    }
    assert.deepEqual(cleanResult({ mode: 'loud', link_comment: 'sideways', cover: 7, found: 'yes', note: {} }), null);
    assert.deepEqual(cleanResult({ mode: 'track', wanted: 'Ánh Trăng', found: false, track: '', track_by: 'Ai đó', link_comment: 'unpinned' }), { mode: 'track', track: null, artist: 'Ai đó', wanted: 'Ánh Trăng', found: false, link_comment: 'comment' });
    assert.equal(cleanResult({ link_comment: 'none' }).link_comment, 'failed');
    assert.equal(cleanResult(null), null);
  } finally { cleanup(root); }
});

test('record: a reply or removal ignores the result; the result is kept only for a publish', async () => {
  const root = campaign();
  try {
    const w = await world(root);
    const { tiktok } = ids(await w.import());
    await ready(w, tiktok);
    const { claim } = await w.call('claim', { id: tiktok, action: 'publish' });
    await w.call('record', { intent_id: claim.intent_id, url: 'https://www.tiktok.com/@acme/video/2' });
    assert.equal(w.post(tiktok).brief.result, undefined, 'no result sent, none stored');
  } finally { cleanup(root); }
});

// ---------- the desk row ----------

test('desk: a row carries the chosen cover as its poster, and none when the owner chose nothing', async () => {
  const root = campaign({ images: { 'cover.jpg': jpg(1), 'spot-0.jpg': jpg(2) } });
  try {
    const w = await world(root);
    const { tiktok } = ids(await w.import());
    const pick = `${FOLDER}/tiktok/spot-0.jpg`;
    await libraryItem(w);
    const rows = async () => (await w.call('page_view', { view: 'content', live: 'all' })).items.filter(i => i.format === 'video');
    await ready(w, tiktok, T0 + 13 * H);
    assert.ok((await rows()).every(r => r.poster === undefined));
    await w.page('edit', { ref: tiktok, revision: 1, cover: { root: 'MARKETING_ROOT', path: pick } });
    const row = (await rows()).find(r => r.review);
    assert.deepEqual(row.poster, { root: 'MARKETING_ROOT', path: pick });
  } finally { cleanup(root); }
});
