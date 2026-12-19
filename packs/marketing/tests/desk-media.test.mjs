// What the desk says about the team's files: whose folder the library is (a block with no raw path unless asked) and a
// delivered cut's media as a path under MARKETING_ROOT. Neutral fixtures only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile, realpath, symlink, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { world } from './desk-world.mjs';
import { rootBlock, mediaOf } from '../tools/lib/desk-media.mjs';

const CUT = 'channels/acme-video/campaigns/ep-1/08-delivery/s1-9x16/tiktok';
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100, 1), Buffer.from([0xff, 0xd9])]);

async function delivered(w, { poster = true } = {}) {
  await mkdir(join(w.root, CUT), { recursive: true });
  await writeFile(join(w.root, CUT, 's1-tiktok.mp4'), Buffer.alloc(2048, 3));
  await writeFile(join(w.root, CUT, 'caption.txt'), 'Demo caption\n');
  if (poster) await writeFile(join(w.root, CUT, 'cover.jpg'), JPEG);
  await w.call('library_scan', { hub: false });
  const video = (await w.view({ view: 'content' })).items.find(i => i.format === 'video');
  return w.view({ view: 'item', ref: video.ref });
}

test('an item\'s delivered cut is media under MARKETING_ROOT with its poster, and the root block says whose folder it is', async () => {
  const w = await world({ hub: false, teamFolder: true });
  const item = await delivered(w);
  assert.deepEqual(item.video.media, { root: 'MARKETING_ROOT', path: `${CUT}/s1-tiktok.mp4`, size: 2048 });
  assert.deepEqual(item.video.poster, { root: 'MARKETING_ROOT', path: `${CUT}/cover.jpg`, size: JPEG.length });
  assert.deepEqual(item.root, { ok: true, kind: 'team', team: null, label: null }, 'the team\'s folder: no path, no folder name');
  assert.doesNotMatch(JSON.stringify(item.root), new RegExp(await realpath(w.root)));
  const asked = await w.view({ view: 'item', ref: item.ref, with_path: true });
  assert.equal(asked.root.path, await realpath(w.root), 'a copyable path only when the viewer asked');
});

test('a folder the operator chose is named by its own folder name, not its path; the library view carries the block too', async () => {
  const w = await world({ hub: false });
  const lib = await w.view({ view: 'library' });
  assert.deepEqual([lib.root.ok, lib.root.kind, lib.root.label], [true, 'chosen', (await realpath(w.root)).split('/').pop()]);
  assert.equal(lib.root.path, undefined);
});

test('non-happy: no poster, no cut, a root that is not set, and a path that leaves the root', async () => {
  const w = await world({ hub: false });
  const noPoster = await delivered(w, { poster: false });
  assert.equal(noPoster.video.media.path, `${CUT}/s1-tiktok.mp4`);
  assert.equal(noPoster.video.poster, null, 'a missing poster is null, not an error');
  const bare = await world({ hub: false });
  await bare.call('library_scan', { hub: false });
  const campaign = (await bare.view({ view: 'content' })).items.find(i => i.format === 'video');
  const item = await bare.view({ view: 'item', ref: campaign.ref });
  assert.deepEqual([item.video.media, item.video.poster], [null, null], 'a campaign with no cut has no media');
  // No root: the block says so, with the why.
  const unset = await bare.call('page_view', { view: 'library' }, {}, { env: {} });
  assert.deepEqual([unset.root.ok, unset.root.kind, unset.root.error], [false, null, 'not_configured']);
  // mediaOf reads nothing outside the root: a link out, a parent part, a folder, a hidden path.
  const outside = await mkdtemp(join(tmpdir(), 'mk-media-out-'));
  await writeFile(join(outside, 'secret.mp4'), 'x');
  await symlink(join(outside, 'secret.mp4'), join(bare.root, 'leak.mp4'));
  const W = { root: await realpath(bare.root) };
  for (const path of ['leak.mp4', '../x.mp4', '/etc/passwd', 'channels', '.hidden/x.mp4', 'nothing.mp4', null]) assert.equal(await mediaOf(W, path), null, String(path));
  assert.equal(await mediaOf({ root: null }, 'a.mp4'), null);
  // A container the host does not stream (415 at play) is no media at all.
  await writeFile(join(bare.root, 'cut.mov'), 'x');
  assert.equal(await mediaOf(W, 'cut.mov'), null, 'a .mov cut has no preview');
});

test('rootBlock names the team when the host says which one', () => {
  assert.equal(rootBlock({ root: '/data/team-folders/growth/MARKETING_ROOT', rootKind: 'team', teams: [{ id: 'growth' }] }).team, 'growth');
  assert.equal(rootBlock({ root: '/data/x', rootKind: 'chosen', teams: ['growth'] }).team, 'growth');
});
