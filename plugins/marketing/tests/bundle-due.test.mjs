// The weekly publish run asks this first: with no draft to publish and no post to report, nobody is woken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world } from './desk-world.mjs';
import { DRAFT_DAYS } from '../tools/lib/bundle-due.mjs';

const DAY = 86_400_000;
const setup = async () => {
  const w = await world({ hub: false }), at = d => new Date(w.now - d * DAY).toISOString();
  const item = (ref, meta = {}, product = 'acme') => w.store.insert('library', { path: `content/${ref}`, kind: 'item', product, title: ref, ref, mtime: at(1), meta: { state: 'drafting', revision: 1, channels: ['blog'], revised_at: at(1), ...meta } });
  const release = (ref, row = {}) => w.store.insert('releases', { key: `k-${ref}-${row.revision ?? 1}`, bundle: 'b', ref, product: 'acme', channel: 'blog', revision: 1, state: 'posted', slot_at: at(1), ...row });
  return { w, at, item, release, due: () => w.call('bundle_due', {}, {}, { env: { ...w.env, SOOT_TEAM: 'acme' } }) };
};

test('a draft nobody published wakes the run; a scheduled, live, stopped, old or social one does not, nor another product\'s', async () => {
  const s = await setup();
  assert.deepEqual([(await s.due()).notify, (await s.due()).reason], [false, 'nothing_to_publish']);
  await s.item('MK-SCHED1'); await s.release('MK-SCHED1', { state: 'scheduled' });
  await s.item('MK-LIVE01'); await s.release('MK-LIVE01');
  await s.item('MK-STOP01', { state: 'stopped' });
  await s.item('MK-OLD001', { revised_at: s.at(DRAFT_DAYS + 1) });
  await s.item('MK-SOC001', { channels: ['x'] });
  await s.item('MK-BETA01', {}, 'beta');
  assert.equal((await s.due()).notify, false);
  await s.item('MK-NEW001');
  await s.item('MK-REV002', { revision: 2 }); await s.release('MK-REV002');
  const out = await s.due();
  assert.deepEqual([out.notify, out.drafts.map(d => d.ref).sort(), out.live], [true, ['MK-NEW001', 'MK-REV002'], []], 'a post changed after it went live waits again');
  assert.equal((await s.w.call('bundle_due', {})).error.code, 'invalid_request');
});

test('a post that went live this week for a topic of the business team wakes the run, so it is reported', async () => {
  const s = await setup();
  await s.item('MK-TOPIC1', { note: 'Chủ đề OP-0A1B2C3D' }); await s.release('MK-TOPIC1');
  await s.item('MK-TOPIC2', { note: 'Chủ đề OP-0A1B2C3E' }); await s.release('MK-TOPIC2', { slot_at: s.at(20) });
  const out = await s.due();
  assert.deepEqual([out.notify, out.live.map(x => [x.ref, x.topic])], [true, [['MK-TOPIC1', 'OP-0A1B2C3D']]]);
});
