// A finished video leaves the desk's waiting list by itself when the owner posted it by hand, or when they say it will not
// go up; and the numbers a posted one has are read back from the daily reads. A stub yt-dlp, never the network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile, chmod } from 'node:fs/promises';
import { join } from 'node:path';
import { world, DAY, T0 } from './desk-world.mjs';
import { refFor } from '../tools/lib/library.mjs';
import { postedDay, sameVideos, wordsOf } from '../tools/lib/video-posted.mjs';

const REF = refFor('video:acme-video/ep-1');
const CAPTION = 'Map tân thủ khó nhất: thầy đồ là Thánh nhân, ông bán thuốc giậm chân là trời đất im. #kiemlai';
/** A TikTok id made at `ms`: its first 32 bits are the second. */
const idAt = (ms) => String((BigInt(Math.floor(ms / 1000)) << 32n) + 77n);
const urlAt = (ms) => `https://www.tiktok.com/@acmevid/video/${idAt(ms)}`;

async function setup(list) {
  const w = await world({ hub: false });
  const dir = join(w.root, 'channels/acme-video/campaigns/ep-1/08-delivery/s1-9x16/tiktok');
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'ep.mp4'), 'mp4');
  await writeFile(join(dir, 'caption.txt'), CAPTION);
  await writeFile(join(w.root, 'list.jsonl'), list.map(v => JSON.stringify(v)).join('\n'));
  const bin = join(w.root, 'yt-dlp');
  await writeFile(bin, `#!/bin/sh\ncase "$*" in *--flat-playlist*) cat "${join(w.root, 'list.jsonl')}";; *) exit 1;; esac\n`);
  await chmod(bin, 0o755);
  w.env = { ...w.env, YT_DLP_BIN: bin };
  await w.store.insert('channels', { key: 'tiktok-acmevid', platform: 'tiktok', kind: 'social', publisher: 'hand', account: '@acmevid', paused: false, rules: { video_channel: 'acme-video' } });
  await w.call('library_scan', {});
  w.item = () => w.view({ view: 'item', ref: REF });
  w.csv = () => readFile(join(w.root, 'channels/acme-video/metrics/videos.csv'), 'utf8');
  return w;
}

test('a video posted by hand is recognised by its caption, with the day TikTok says, and leaves the waiting list', async () => {
  const up = T0 - 3 * DAY;
  const w = await setup([{ url: urlAt(up), description: CAPTION.replace('#kiemlai', '🎬 #kiemlai #tienhiep') }, { url: urlAt(T0 - DAY), description: 'Một video khác hẳn của cùng tài khoản này, không liên quan.' }]);
  assert.equal((await w.item()).state, 'handoff');
  const out = await w.call('measure', {});
  assert.deepEqual(out.linked?.map(l => [l.ref, l.url]), [[REF, urlAt(up)]]);
  const it = await w.item();
  assert.deepEqual([it.state, it.video.url ?? it.plan[0].url], ['posted', urlAt(up)]);
  assert.match(await w.csv(), /^2026-11-21,/m);
  assert.equal((await w.call('measure', {})).linked, undefined, 'a second read writes nothing more');
});

test('a caption the owner rewrote, or one two videos share, is never guessed', async () => {
  const w = await setup([{ url: urlAt(T0 - DAY), description: 'Thầy đồ này là ai mà cả trấn phải nể? Giải mã trấn nhỏ.' }]);
  assert.equal((await w.call('measure', {})).linked, undefined);
  assert.equal((await w.item()).state, 'handoff');
  const it = (ref) => ({ ref, video: { tiktok: { caption: CAPTION } } });
  const up = [{ url: 'u1', caption: CAPTION }];
  assert.deepEqual(sameVideos([it('a'), it('b')], up), []);
  assert.deepEqual(sameVideos([it('a')], [...up, { url: 'u2', caption: CAPTION }]), []);
  assert.deepEqual(sameVideos([{ video: { tiktok: { caption: 'Ngắn quá' } } }, { video: { tiktok: null } }], [{ url: 'u', caption: 'Ngắn quá' }]), []);
  assert.equal(wordsOf('A🎬 b https://x.example/1 #tag'), 'a b');
});

test('an unreadable account list, or no yt-dlp, leaves every video waiting and the measuring whole', async () => {
  const w = await setup([]);
  assert.equal((await w.call('measure', {})).linked, undefined);
  w.env = { ...w.env, YT_DLP_BIN: '/nonexistent/yt-dlp' };
  assert.equal((await w.call('measure', {})).linked, undefined);
  assert.equal((await w.item()).state, 'handoff');
});

test('a video the founder will not post is set aside and can be put back; its link still counts', async () => {
  const w = await setup([]);
  assert.equal((await w.act({ op: 'stop', ref: REF })).ok, true);
  await w.call('library_scan', {});
  let it = await w.item();
  assert.deepEqual([it.stage, it.state, it.format, !!it.video], ['making', 'stopped', 'video', true]);
  const today = await w.view({ view: 'today' });
  assert.doesNotMatch(JSON.stringify(today), /"kind":"handoff"/);
  assert.equal((await w.act({ op: 'restore', ref: REF })).ok, true);
  it = await w.item();
  assert.equal(it.state, 'handoff');
  assert.equal((await w.act({ op: 'restore', ref: REF })).error.code, 'conflict');
  await w.act({ op: 'stop', ref: REF });
  await w.act({ op: 'confirm', ref: REF, outcome: 'posted', url: urlAt(T0 - 9 * DAY) });
  assert.equal((await w.item()).state, 'posted');
  assert.match(await w.csv(), /^2026-11-15,/m, 'the day it went up, not the day its link was pasted');
});

test('views after 48 hours and 7 days come from the daily reads; an age nobody read stays empty', async () => {
  const w = await setup([]);
  const url = urlAt(T0 - 9 * DAY);
  await w.act({ op: 'confirm', ref: REF, outcome: 'posted', url });
  const read = (day, views) => w.store.insert('metrics', { url, source: 'tiktok', day, query: '', views });
  await read('2026-11-16', 100); await read('2026-11-17', 900); await read('2026-11-18', 1200);
  let row = (await w.view({ view: 'library', node: 'metrics:acme-video' })).detail.rows[0];
  assert.deepEqual([row.views_48h, row.views_7d], [900, null]);
  await read('2026-11-23', 5000);
  row = (await w.view({ view: 'library', node: 'metrics:acme-video' })).detail.rows[0];
  assert.equal(row.views_7d, 5000);
  const tk = (await w.view({ view: 'numbers', week: '2026-W46' })).rows.find(r => r.channel === 'tiktok');
  assert.deepEqual([tk.published, tk.views], [1, 5000]);
});

test('the day of a TikTok id, and none from an id that says nothing', () => {
  assert.equal(postedDay(`${urlAt(T0)}?lang=vi`, T0), '2026-11-24');
  assert.equal(postedDay('https://www.tiktok.com/@a/video/12345678', T0), null);
  assert.equal(postedDay(urlAt(T0 + 5 * DAY), T0), null);
});
