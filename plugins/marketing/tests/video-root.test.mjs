// The video import reads MARKETING_ROOT, the team's one data root, and mvf's real output layout under it
// (08-delivery/<script>-<canvas>/delivery.json), with the older layouts as fallback. Neutral fixtures only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { run } from '../tools/marketing.mjs';
import { fakeStore } from './fake-store.mjs';
import { claimAssets, videoView } from '../tools/lib/video.mjs';
import { deliveries, pickDelivery, readerOf } from '../tools/lib/video-root.mjs';

const KEY = 'k'.repeat(32);
const T0 = Date.parse('2026-12-01T03:00:00Z');
const CAMP = 'channels/acme-video/campaigns/ep-1';
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(500, 7), Buffer.from([0xff, 0xd9])]);
const MP4 = Buffer.from('demo mp4 bytes');
const put = (root, rel, data) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data)); };

/** An mvf campaign: script s1 (hooks H1, H2), a pretest round, and the delivered x file under `folder` (campaign-relative). */
function campaign({ folder = '08-delivery/s1-9x16', method = 'agent-panel', winner = 's1/H2', draft = false, video = true, base = CAMP, root = mkdtempSync(join(tmpdir(), 'mvf-root-')) } = {}) {
  put(root, `${base}/campaign.json`, { slug: 'ep-1', product: 'acme' });
  put(root, `${base}/05-scripts/s1.json`, { id: 's1', spine: { question: 'Nine demo stories' }, beats: [{ role: 'hook', onscreen: 'Hook one' }], variants: [{ id: 'H2', onscreen: 'Hook two' }] });
  const decision = { method, winner, decided_at: '2026-11-30T02:00:00Z', evidence: 'n=3', ...(method === 'agent-panel' ? { feed: { ranks: { reader1: ['s1/H2', 's1/H1', 'bench:x'] } } } : {}) };
  put(root, `${base}/06-pretest/r1/decision.json`, decision);
  const files = { x: { video: `${folder}/x/s1-H2-x.mp4`, fails: 0, warns: 0, qa: [{ level: 'PASS', code: 'Q0', msg: '1080x1920 30fps 12.5s 1MB' }] } };
  if (video) { put(root, `${base}/${folder}/x/s1-H2-x.mp4`, MP4); put(root, `${base}/${folder}/x/cover.jpg`, JPEG); put(root, `${base}/${folder}/x/post.txt`, 'Demo post text.\n'); }
  put(root, `${base}/${folder}/delivery.json`, { script: 's1', hook: 'H2', canvas: '9x16', files, draft });
  return root;
}

function world(env) {
  const w = { now: T0 };
  w.store = fakeStore({ clock: () => w.now });
  w.env = { MARKETING_CLAIM_KEY: KEY, ...env };
  w.call = (name, input) => run(name, { input }, { store: w.store, now: w.now, env: w.env, fetchImpl: async () => { throw new Error('no network'); } });
  w.import = (over = {}) => w.call('video_import', { request_id: 'v-1', campaign: CAMP, channels: ['x-acme'], ...over });
  return w;
}
async function seeded(root) { const w = world({ MARKETING_ROOT: root }); await w.call('channels_setup', { channels: [{ id: 'x-acme', account: 'acct' }] }); return w; }
const cleanup = (...roots) => { for (const r of roots) rmSync(r, { recursive: true, force: true }); };

test('mvf\'s real layout: 08-delivery/<script>-<canvas>/delivery.json is found by what it says, and the asset path is inside MARKETING_ROOT', async () => {
  const root = campaign();
  try {
    const w = await seeded(root);
    const out = await w.import();
    assert.deepEqual([out.script, out.hook, out.pretest.passed], ['s1', 'H2', true]);
    assert.deepEqual(out.posts.map(p => [p.state, p.hold ?? null]), [['draft', null]]);
    const assets = w.store.data.assets;
    const video = assets.find(a => a.kind === 'video');
    assert.equal(video.path, `${CAMP}/08-delivery/s1-9x16/x/s1-H2-x.mp4`, 'relative to the root, never absolute');
    assert.equal(assets.find(a => a.kind === 'poster').path, `${CAMP}/08-delivery/s1-9x16/x/cover.jpg`);
    assert.equal(w.store.data.posts[0].body, 'Demo post text.');
    assert.equal(w.store.data.posts[0].brief.campaign_dir, CAMP);
    // The same import with only the delivery folder's name different (a script id with a dash, another canvas) still matches on delivery.json.
    put(root, `${CAMP}/08-delivery/other-name/delivery.json`, { script: 's1', hook: 'H1', canvas: '1x1', draft: false, files: {} });
    const again = await w.import({ request_id: 'v-2' });
    assert.equal(again.posts[0].unchanged, true, 'a delivery of another canvas does not disturb the 9x16 one');
  } finally { cleanup(root); }
});

test('the older layouts still import: <script>/<canvas>/ and <script>/<hook>/<canvas>/; the flat folder wins when both exist', async () => {
  for (const folder of ['08-delivery/s1/9x16', '08-delivery/s1/H2/9x16']) {
    const root = campaign({ folder });
    try {
      const w = await seeded(root);
      const out = await w.import();
      assert.equal(out.posts[0].hold ?? null, null, folder);
      assert.equal(w.store.data.assets.find(a => a.kind === 'video').path, `${CAMP}/${folder}/x/s1-H2-x.mp4`);
    } finally { cleanup(root); }
  }
  const root = campaign({ folder: '08-delivery/s1/9x16' });
  try {
    // A flat delivery next to the old one: mvf's current output is read, not the leftover.
    put(root, `${CAMP}/08-delivery/s1-9x16/x/s1-H2-x.mp4`, 'newer mp4');
    put(root, `${CAMP}/08-delivery/s1-9x16/delivery.json`, { script: 's1', hook: 'H2', canvas: '9x16', files: { x: { video: '08-delivery/s1-9x16/x/s1-H2-x.mp4', fails: 0, qa: [] } } });
    const w = await seeded(root);
    await w.import();
    assert.match(w.store.data.assets.find(a => a.kind === 'video').path, /08-delivery\/s1-9x16\/x\//);
    const all = await deliveries(readerOf(root), CAMP);
    assert.deepEqual(all.map(d => d.layout).sort(), ['flat', 'legacy']);
    assert.equal(pickDelivery(all, { script: 's1', canvas: '9x16', hook: 'H2' }).layout, 'flat');
    assert.equal(pickDelivery(all, { script: 's1', canvas: '1x1' }), null);
  } finally { cleanup(root); }
});

test('pickDelivery prefers the finished render of the wanted hook over a draft', () => {
  const mk = (layout, hook, draft) => ({ layout, hook, script: 's1', canvas: '9x16', delivery: { draft } });
  const all = [mk('flat', 'H1', true), mk('legacy', 'H2', false), mk('legacy', 'H1', false)];
  assert.equal(pickDelivery(all, { script: 's1', canvas: '9x16', hook: 'H2' }).hook, 'H2');
  assert.equal(pickDelivery(all, { script: 's1', canvas: '9x16', hook: 'H3' }).layout, 'legacy', 'a finished render beats a draft');
  assert.equal(pickDelivery([mk('flat', 'H1', true)], { script: 's1', canvas: '9x16' }).delivery.draft, true, 'with only a draft, the draft (the import holds it)');
});

test('agent-panel is a pretest: the winner is the gate (no watch-through bar), hooks come with their rank', async () => {
  const root = campaign({ method: 'agent-panel' });
  try {
    const w = await seeded(root);
    const out = await w.import();
    assert.deepEqual([out.pretest.method, out.pretest.passed, out.pretest.chosen], ['agent-panel', true, 'H2']);
    assert.deepEqual(out.pretest.hooks, [{ id: 'H2', score: null }, { id: 'H1', score: null }]);
    const v = videoView(w.store.data.assets);
    assert.equal(v.method, 'agent-panel');
    assert.deepEqual(v.hooks.map(h => [h.id, h.chosen, h.rank]), [['H2', true, 1], ['H1', false, 2]]);
    assert.equal(v.hooks[0].text, 'Hook two');
  } finally { cleanup(root); }
  const none = campaign({ method: 'agent-panel', winner: 'bench:x' });
  try {
    const w = await seeded(none);
    const out = await w.import();
    assert.deepEqual([out.posts[0].hold, out.pretest.passed], ['weak_hook', false], 'no winner among this script\'s hooks stays a draft');
  } finally { cleanup(none); }
});

test('a draft imported before the root moved keeps working: its old marketing/ lead is dropped', () => {
  const assets = [{ kind: 'video', path: 'marketing/channels/c/campaigns/k/08-delivery/s1/cut.mp4', meta: { sha256: 'a'.repeat(64), bytes: 9 } }];
  assert.equal(claimAssets(assets)[0].path, 'channels/c/campaigns/k/08-delivery/s1/cut.mp4');
  assert.equal(videoView(assets).media.path, 'channels/c/campaigns/k/08-delivery/s1/cut.mp4');
  const fresh = [{ kind: 'video', path: 'channels/c/x.mp4', meta: { sha256: 'a'.repeat(64) } }];
  assert.equal(claimAssets(fresh)[0].path, 'channels/c/x.mp4', 'a root-relative path is left alone');
});

test('the claim and the page block name the root: a path under MARKETING_ROOT, its size, never an absolute path', async () => {
  const root = campaign();
  try {
    const w = await seeded(root);
    await w.import();
    const assets = w.store.data.assets;
    const [claim] = claimAssets(assets);
    assert.deepEqual(claim, { kind: 'video', root: 'MARKETING_ROOT', path: `${CAMP}/08-delivery/s1-9x16/x/s1-H2-x.mp4`, sha256: assets.find(a => a.kind === 'video').meta.sha256, bytes: MP4.length });
    const v = videoView(assets);
    assert.deepEqual(v.media, { root: 'MARKETING_ROOT', path: claim.path, size: MP4.length });
    assert.ok(v.poster.startsWith('data:image/jpeg;base64,'));
    assert.doesNotMatch(JSON.stringify(v), new RegExp(root.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'no absolute path in the block');
  } finally { cleanup(root); }
});

test('a campaign path that still starts with the root folder\'s own name (the old repository layout) is read as the same folder', async () => {
  const parent = mkdtempSync(join(tmpdir(), 'mvf-old-'));
  const root = join(parent, 'marketing');
  campaign({ root });
  try {
    const w = await seeded(root);
    const out = await w.import({ campaign: `marketing/${CAMP}` });
    assert.equal(out.posts[0].hold ?? null, null);
    assert.equal(w.store.data.assets.find(a => a.kind === 'video').path, `${CAMP}/08-delivery/s1-9x16/x/s1-H2-x.mp4`, 'stored relative to the root');
    assert.equal(w.store.data.posts[0].brief.video_key, `${CAMP}#s1/H2/9x16`, 'the same key as the root-relative path');
  } finally { cleanup(parent); }
});

test('non-happy: a missing video file, a missing delivery, a draft export and an unset root', async () => {
  const gone = campaign({ video: false });
  try {
    const w = await seeded(gone);
    const out = await w.import();
    assert.equal(out.posts[0].hold, 'render_failed');
    assert.match(out.posts[0].reason, /Không thấy tệp video s1-H2-x\.mp4/);
    assert.equal(w.store.data.assets[0].path, null, 'no asset path for a file that is not there');
  } finally { cleanup(gone); }
  const none = campaign({ folder: '08-delivery/s1-9x16' });
  try {
    rmSync(join(none, CAMP, '08-delivery'), { recursive: true });
    const w = await seeded(none);
    assert.match((await w.import()).posts[0].reason, /Chưa có video đã dựng/);
    await assert.rejects(w.import({ campaign: 'channels/acme-video/campaigns/missing' }), { code: 'not_found' });
  } finally { cleanup(none); }
  const draft = campaign({ draft: true });
  try {
    const w = await seeded(draft);
    assert.match((await w.import()).posts[0].reason, /bản nháp/);
  } finally { cleanup(draft); }
  const w = world({ FILE_ROOT: tmpdir() });
  await w.call('channels_setup', { channels: [{ id: 'x-acme', account: 'acct' }] });
  await assert.rejects(w.import(), { code: 'not_configured' }, 'FILE_ROOT is no longer a second root');
});

test('non-happy: the reader stays inside the root: hidden folders (the mvf library), parents and links are refused', async () => {
  const root = campaign();
  const outside = mkdtempSync(join(tmpdir(), 'mvf-out-'));
  try {
    put(root, '.mvf-library/products/acme/campaign.json', {});
    put(outside, 'campaign.json', {});
    symlinkSync(outside, join(root, 'linked'));
    const w = await seeded(root);
    for (const campaignPath of ['.mvf-library/products/acme', '../x', '/etc', 'channels//x']) await assert.rejects(w.import({ campaign: campaignPath }), { code: 'invalid_request' }, campaignPath);
    await assert.rejects(w.import({ campaign: 'linked' }), /liên kết tượng trưng/);
  } finally { cleanup(root, outside); }
});
