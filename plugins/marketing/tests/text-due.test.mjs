// The daily text run asks this first: no signed-in channel, or a week of drafts already waiting, wakes nobody.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world } from './desk-world.mjs';
import { MAX_WAITING } from '../tools/lib/text-due.mjs';

const KEY = key => [{ column: 'key', op: 'eq', value: key }];
const setup = async () => {
  const w = await world({ hub: false });
  await w.call('channels_setup', { channels: [{ id: 'x-acme', account: '@acme', rules: { product: 'acme' } }, { id: 'facebook-acme', account: 'Acme', rules: { product: 'acme' } }] });
  for (const k of ['x-acme', 'facebook-acme']) await w.store.update('channels', KEY(k), { paused: null, paused_reason: null });
  return w;
};

test('an open channel wakes the run; a signed-out one is named, not written for', async () => {
  const w = await setup();
  await w.store.update('channels', KEY('facebook-acme'), { paused: '2026-11-20T00:00:00Z', paused_reason: 'signed_out' });
  const out = await w.call('text_due', {}, {}, { env: { ...w.env, SOOT_TEAM: 'acme' } });
  assert.equal(out.notify, true);
  assert.deepEqual(out.channels, [{ channel: 'x-acme', waiting: 0 }]);
  assert.deepEqual(out.skipped, [{ channel: 'facebook-acme', why: 'signed_out' }]);
});

test('nobody is woken: every channel signed out, a week of drafts waiting, or a product with no text channel', async () => {
  const w = await setup();
  await w.store.update('channels', KEY('facebook-acme'), { paused: '2026-11-20T00:00:00Z', paused_reason: 'signed_out' });
  for (let i = 0; i < MAX_WAITING; i++) await w.store.insert('posts', { ref: `P-000000000${i}`, kind: 'social', channel: 'x-acme', body: `t${i}`, state: i % 2 ? 'draft' : 'ready', revision: 1 });
  const full = await w.call('text_due', { product: 'acme' });
  assert.deepEqual([full.notify, full.reason, full.skipped.map(s => s.why).sort()], [false, 'no_channel_open', ['enough_waiting', 'signed_out']]);
  const none = await w.call('text_due', { product: 'beta' });
  assert.deepEqual([none.notify, none.reason], [false, 'no_text_channel']);
  assert.equal((await w.call('text_due', {})).error.code, 'invalid_request');
});
