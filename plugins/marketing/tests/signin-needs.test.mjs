// One sign-in need per signed-out account, and the desk reads signed_out from the plugin's own channel rows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world } from './desk-world.mjs';

const X = { id: 'x-acme', account: '@acme', rules: { product: 'acme' } };

test('desk: an X channel row paused signed_out shows signed_out, a blocker with its fix, and the profile gives its sign-in', async () => {
  const w = await world({ hub: false });
  await w.call('channels_setup', { channels: [X] });
  assert.equal(w.store.data.channels.find(c => c.key === 'x-acme').paused_reason, 'signed_out');
  const ch = await w.view({ view: 'channels' });
  const cell = ch.rows.find(r => r.product === 'acme').cells.x;
  assert.deepEqual([cell.state, cell.via, cell.accounts.map(a => [a.channel, a.state])], ['signed_out', 'browser', [['x-acme', 'signed_out']]]);
  const today = await w.view({ view: 'today' });
  const b = today.blockers.find(x => x.kind === 'signed_out' && x.channel === 'x');
  assert.ok(b, JSON.stringify(today.blockers.map(x => x.id)));
  // Signed in again (the row resumed): the cell is ok and the blocker is gone.
  await w.store.update('channels', [{ column: 'key', op: 'eq', value: 'x-acme' }], { paused: false, paused_reason: null });
  const after = await w.view({ view: 'channels' });
  assert.equal(after.rows.find(r => r.product === 'acme').cells.x.state, 'ok');
  assert.equal((await w.view({ view: 'today' })).blockers.some(x => x.kind === 'signed_out'), false);
});

test('desk non-happy: another product\'s signed-out X row never turns acme\'s X cell signed_out', async () => {
  const w = await world({ hub: false });
  await w.call('channels_setup', { channels: [{ id: 'x-beta', account: '@beta', rules: { product: 'beta' } }] });
  const ch = await w.view({ view: 'channels' });
  assert.notEqual(ch.rows.find(r => r.product === 'acme').cells.x.state, 'signed_out');
});

test('due: three signed-out platforms on one profile are one card; a hand channel and a channel set to a person raise none', async () => {
  const w = await world({ hub: false });
  await w.call('channels_setup', { channels: [
    { id: 'x-acme', account: '@acme', profile: 'social' },
    { id: 'facebook-acme', account: 'https://www.facebook.com/acme', profile: 'social' },
    { id: 'reddit-acme', account: 'acme', profile: 'social' },
  ] });
  // A channel a person posts by hand is off: nothing to sign in.
  await w.store.update('channels', [{ column: 'key', op: 'eq', value: 'reddit-acme' }], { publisher: 'hand' });
  await w.call('channels_setup', { channels: [{ id: 'x-other', account: '@other' }] });
  await w.store.update('channels', [{ column: 'key', op: 'eq', value: 'x-other' }], { rules: { publisher_by: 'person' } });
  const due = await w.call('due', { schedule: true });
  const needs = due.needs.filter(n => n.reason === 'signed_out');
  assert.deepEqual(needs.map(n => n.channel).sort(), ['facebook-acme', 'x-acme']);
  const cards = due.raise.filter(c => c.group === 'signin:social');
  assert.equal(cards.length, 1, 'one card for the one account');
  assert.equal(cards[0].title, 'Đăng nhập X, Facebook');
  assert.equal(due.raise.some(c => /reddit|x-other/.test(JSON.stringify(c))), false, 'an off channel raises nothing');
  assert.deepEqual(due.needs_person.map(n => n.channel).sort(), ['facebook-acme', 'x-acme']);
});

test('desk with the hub bound: the X cell reads the plugin\'s own signed-out row, never the retired hub queue\'s account as ok', async () => {
  const w = await world();
  await w.call('channels_setup', { channels: [X] });
  const cell = (await w.view({ view: 'channels' })).rows.find(r => r.product === 'acme').cells.x;
  assert.deepEqual([cell.state, cell.via], ['signed_out', 'browser']);
});

test('due: two channels of one account on one profile name it once; two accounts of one platform are told apart', async () => {
  const w = await world({ hub: false });
  await w.call('channels_setup', { channels: [
    { id: 'x-acme', account: '@acme', profile: 'social' },
    { id: 'x-acme-blog', account: '@acme', profile: 'social' },
    { id: 'facebook-acme', account: 'https://www.facebook.com/acme', profile: 'social' },
    { id: 'facebook-acme-2', account: 'https://www.facebook.com/acme', profile: 'social' },
  ] });
  const due = await w.call('due', { schedule: true });
  const card = due.raise.find(c => c.group === 'signin:social');
  assert.equal(card.title, 'Đăng nhập X, Facebook', 'never "X, X, Facebook, Facebook"');
  assert.match(due.sign_in.summary, /^Đăng nhập X, Facebook/);
  assert.equal(due.sign_in.options.length, 2);
  // Two X accounts on one profile: each is named with its account, once.
  const v = await world({ hub: false });
  await v.call('channels_setup', { channels: [{ id: 'x-acme', account: '@acme', profile: 'social' }, { id: 'x-beta', account: '@beta', profile: 'social' }] });
  const two = (await v.call('due', { schedule: true })).raise.find(c => c.group === 'signin:social');
  assert.equal(two.title, 'Đăng nhập X @acme, X @beta');
});
