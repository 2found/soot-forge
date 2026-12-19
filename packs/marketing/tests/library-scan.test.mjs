// The campaign scan: mvf's current layout (channels/<channel>/<slug>) and the older one (channels/<channel>/campaigns/<slug>),
// side by side; the library index rows come from library-scan.mjs. Neutral fixtures only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { campaignDirs, campaignRows } from '../tools/lib/library-scan.mjs';
import { collect, refFor } from '../tools/lib/library.mjs';

const put = (root, rel, data = '') => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, typeof data === 'string' ? data : JSON.stringify(data)); };
const rootWith = (fn) => { const root = realpathSync(mkdtempSync(join(tmpdir(), 'mk-scan-'))); fn(root); return root; };
const OPTS = { known: new Set(['acme']), channelProduct: new Map([['acme-video', 'acme']]) };

test('both layouts are scanned; a slug in both is the campaigns/ one; the channel\'s own folders are not episodes', async () => {
  const root = rootWith(r => {
    put(r, 'channels/acme-video/campaigns/ep-1/campaign.json', { slug: 'ep-1', product: 'acme' });
    put(r, 'channels/acme-video/ep-2/campaign.json', { slug: 'ep-2', product: 'acme', series: 'weekly' });
    put(r, 'channels/acme-video/ep-1/campaign.json', { slug: 'ep-1', product: 'stale' }); // same slug at the root: the old folder wins
    put(r, 'channels/acme-video/pack/campaign.json', { product: 'acme' }); // the channel's product pack, not an episode
    put(r, 'channels/acme-video/docs/readme.md', '# docs');
    put(r, 'channels/acme-video/brand/logo.txt', 'x');
    put(r, 'channels/acme-video/notes/todo.md', '# no campaign.json: not an episode');
    put(r, 'channels/acme-video/.hidden/campaign.json', {});
  });
  try {
    const dirs = await campaignDirs(root, 'acme-video');
    assert.deepEqual(dirs.map(d => [d.slug, d.dir]), [['ep-1', 'channels/acme-video/campaigns/ep-1'], ['ep-2', 'channels/acme-video/ep-2']]);
    const { rows, camps } = await campaignRows(root, 'acme-video', OPTS);
    assert.deepEqual(rows.map(r => [r.path, r.campaign, r.product, r.series]), [
      ['channels/acme-video/campaigns/ep-1/campaign.json', 'ep-1', 'acme', null],
      ['channels/acme-video/ep-2/campaign.json', 'ep-2', 'acme', 'weekly'],
    ]);
    assert.deepEqual(camps, ['acme', 'acme']);
    assert.equal(rows[0].ref, refFor('video:acme-video/ep-1'), 'the same ref in either layout: a move keeps the item');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a delivered cut is found in the new 08-delivery/<script>-<canvas>/tiktok folder, with its caption and stages', async () => {
  const root = rootWith(r => {
    put(r, 'channels/acme-video/ep-3/campaign.json', { slug: 'ep-3', platforms: ['tiktok'] });
    put(r, 'channels/acme-video/ep-3/00-material/n.md', 'n');
    put(r, 'channels/acme-video/ep-3/08-delivery/s1-9x16/tiktok/s1-tiktok.mp4', 'v');
    put(r, 'channels/acme-video/ep-3/08-delivery/s1-9x16/tiktok/caption.txt', 'Demo caption #tag\n');
    put(r, 'channels/acme-video/ep-3/08-delivery/s1-9x16/delivery.json', {});
    put(r, 'channels/acme-video/ep-3/owner.json', { approved: true, note: 'ok' });
  });
  try {
    const [row] = (await campaignRows(root, 'acme-video', OPTS)).rows;
    assert.deepEqual(row.meta.stages, ['00-material', '08-delivery']);
    assert.deepEqual(row.meta.delivery, ['s1-9x16']);
    assert.deepEqual(row.meta.tiktok, { file: 'channels/acme-video/ep-3/08-delivery/s1-9x16/tiktok/s1-tiktok.mp4', caption: 'Demo caption #tag' });
    assert.equal(row.meta.owner.approved, true);
    assert.ok(row.meta.delivered_at, 'how long it has waited is the delivery folder\'s age');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('collect puts the campaigns of both layouts in the index with the radar and numbers beside them; a missing channels/ folder is no campaigns', async () => {
  const root = rootWith(r => {
    put(r, 'products.json', { products: [{ id: 'acme', name: 'Acme', video_channels: ['acme-video'] }] });
    put(r, 'channels/acme-video/campaigns/ep-1/campaign.json', { product: 'acme' });
    put(r, 'channels/acme-video/ep-2/campaign.json', { product: 'acme' });
    put(r, 'channels/acme-video/metrics/videos.csv', 'posted,series,slug,script,platform,url,duration_s,views_48h,views_7d\n');
  });
  const empty = rootWith(() => {});
  try {
    const rows = await collect(root);
    assert.deepEqual(rows.filter(r => r.kind === 'campaign').map(r => r.campaign), ['ep-1', 'ep-2']);
    assert.ok(rows.some(r => r.kind === 'metrics'));
    assert.deepEqual(await collect(empty), []);
    assert.deepEqual(await campaignDirs(empty, 'acme-video'), []);
  } finally { rmSync(root, { recursive: true, force: true }); rmSync(empty, { recursive: true, force: true }); }
});
