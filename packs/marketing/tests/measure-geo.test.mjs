// measure (one composite read of GSC, campaigns and video numbers) and geo_record (the monthly GEO check as data).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../tools/marketing.mjs';
import { fakeStore } from './fake-store.mjs';

const T0 = Date.parse('2026-12-14T02:00:00Z'); // a Monday, mid-month
const FIRST_WEEK = Date.parse('2026-12-03T02:00:00Z');
const world = (env = {}, now = T0) => {
  const w = { now, env, store: fakeStore({ clock: () => w.now }) };
  w.fetch = async () => { throw new TypeError('offline'); };
  w.call = (name, input, extra = {}) => run(name, { input }, { store: w.store, now: w.now, env: w.env, fetchImpl: w.fetch, ...extra });
  return w;
};
const gone = { YT_DLP_BIN: '/nonexistent/yt-dlp' };

test('measure with no Google sign-in is ok and names gsc as missing data, the other inputs still read', async () => {
  const w = world(gone);
  await w.store.insert('posts', { ref: 'P-V1', channel: 'tiktok-x', kind: 'video', state: 'published', revision: 1, body: 'b', url: 'https://www.tiktok.com/@x/video/1' });
  const out = await w.call('measure', { schedule: true });
  assert.equal(out.ok, true);
  assert.ok(out.missing.includes('gsc'));
  assert.deepEqual([out.gsc.ok, out.gsc.missing], [true, ['gsc']]);
  assert.deepEqual([out.campaign.ok, out.campaign.missing], [true, ['campaign']]);
  assert.deepEqual([out.video_stats.ok, out.video_stats.missing], [true, ['video_stats']]);
  assert.equal(out.needs_person, undefined, 'a never-connected Google raises no sign-in item');
});

test('measure notifies once a week and tolerates the extra keys a schedule step hands on', async () => {
  const w = world(gone);
  const first = await w.call('measure', { schedule: true, read: [{ source: 'x' }], new_total: 3, notify: false, wake: false, ok: false });
  assert.equal(first.notify, true);
  assert.match(first.summary, /missing inputs gsc/);
  const again = await w.call('measure', { schedule: true });
  assert.equal(again.notify, false, 'the same week says nothing twice');
  w.now += 7 * 86_400_000;
  assert.equal((await w.call('measure', { schedule: true })).notify, true);
  assert.equal((await w.call('measure', {})).notify, false, 'only the schedule carries the weekly note');
});

test('measure names the products whose GEO check is owed in the first week of a month, once, and not later in the month', async () => {
  const root = mkdtempSync(join(tmpdir(), 'geo-'));
  writeFileSync(join(root, 'products.json'), JSON.stringify([{ id: 'alpha' }, { id: 'beta' }]));
  const w = world({ ...gone, MARKETING_ROOT: root }, FIRST_WEEK);
  const out = await w.call('measure', { schedule: true });
  assert.deepEqual(out.geo_due, ['alpha', 'beta']);
  assert.match(out.summary, /GEO check due for alpha, beta/);
  await w.call('geo_record', { product: 'alpha', engine: 'chatgpt', question: 'Truyện nào hay?', mentioned: true });
  assert.deepEqual((await w.call('measure', { schedule: true })).geo_due, ['beta'], 'a recorded product is no longer owed');
  assert.deepEqual((await world({ ...gone, MARKETING_ROOT: root }, T0).call('measure', { schedule: true })).geo_due, [], 'mid-month owes nothing');
});

test('measure non-happy: a failing part is reported as that part and never throws; a revoked Google sign-in raises the sign-in signal', async () => {
  const root = mkdtempSync(join(tmpdir(), 'gsc-'));
  writeFileSync(join(root, 'products.json'), JSON.stringify([{ id: 'alpha', site: 'alpha.example' }]));
  const w = world({ ...gone, GSC_GOOGLE: 'not json', MARKETING_ROOT: root });
  await w.store.insert('settings', { key: 'gsc', value: { state: 'ok' } });
  const out = await w.call('measure', { schedule: true });
  assert.equal(out.ok, false);
  assert.equal(out.gsc.ok, false);
  assert.equal(out.needs_person.credential, 'GSC_GOOGLE');
  assert.equal(out.campaign.ok, true, 'the other parts still ran');
});

test('geo_record keeps one row per product, engine, question and day; a rerun replays, a changed rerun updates', async () => {
  const w = world();
  const a = { product: 'alpha', engine: 'perplexity', question: 'Đọc truyện chữ ở đâu?', mentioned: false, cited: ['https://a.example/x'] };
  const first = await w.call('geo_record', a);
  assert.deepEqual([first.ok, first.recorded], [true, true]);
  const again = await w.call('geo_record', a);
  assert.deepEqual([again.recorded, again.replayed], [false, true]);
  const changed = await w.call('geo_record', { ...a, mentioned: true });
  assert.equal(changed.updated, true);
  assert.equal((await w.store.query('geo_checks', [], { limit: 10 })).length, 1);
  assert.equal((await w.store.one('geo_checks', [])).mentioned, true);
  await w.call('geo_record', { ...a, engine: 'gemini' });
  await w.call('geo_record', { ...a, day: '2026-12-13' });
  assert.equal((await w.store.query('geo_checks', [], { limit: 10 })).length, 3, 'another engine or another day is another row');
});

test('geo_record non-happy: bad input is refused, a preflight writes nothing', async () => {
  const w = world();
  await assert.rejects(() => w.call('geo_record', { product: 'Alpha!', engine: 'x', question: 'q', mentioned: true }), /product/);
  await assert.rejects(() => w.call('geo_record', { product: 'alpha', engine: 'x', question: '  ', mentioned: true }), /question/);
  await assert.rejects(() => w.call('geo_record', { product: 'alpha', engine: 'x', question: 'q' }), /mentioned/);
  await assert.rejects(() => w.call('geo_record', { product: 'alpha', engine: 'x', question: 'q', mentioned: true, day: '2026-13-45' }), /day/);
  const pre = await run('geo_record', { input: { product: 'alpha', engine: 'x', question: 'q', mentioned: true }, hook: 'tool.preflight' }, { store: w.store, now: T0, env: {} });
  assert.equal(pre.ok, true);
  assert.equal((await w.store.query('geo_checks', [], { limit: 10 })).length, 0);
});

test('retro inputs: with no Search Console, no metrics and no video numbers the weekly read still answers, as data', async () => {
  const w = world(gone);
  const health = await w.call('inputs_health', {});
  assert.equal(health.error, undefined, JSON.stringify(health));
  assert.ok(Array.isArray(health.starving ?? health.inputs ?? health.lines ?? Object.keys(health)), 'a report of what is missing, not an error');
  const m = await w.call('measure', { schedule: true });
  assert.equal(m.ok, true, 'a missing input never ends the run blocked');
  assert.match(m.summary, /gsc/, 'and the summary names what is missing so the retro can write it as data');
});
