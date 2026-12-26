// scoreboard_sync: a product's own address and key, a quiet skip without them, one plain line for a refused key, one card
// for an address that is gone since addresses are settings.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { world } from './loop-world.mjs';
import { startBoardApi, KEY } from './loop-fixtures.mjs';

const api = await startBoardApi();
after(() => api.close());
const reset = () => { api.mode = 'ok'; api.calls.length = 0; api.over = {}; };
const live = ({ key = KEY, url = api.url, ...over } = {}) => world({ boards: { shop: { url, key } }, ...over });
const QUEUE = { args: ['SUPPORT_QUEUE_URL=https://shop.example/admin/support'] };

test('no address, or one that is not https: a quiet skip or a plain line, and no key is sent anywhere', async () => {
  reset();
  const none = await world().call('scoreboard_sync', { product: 'shop' });
  assert.deepEqual([none.skipped, none.reason_code, none.key, none.notify, none.raise], [true, 'optional_credential', 'SCOREBOARD_URL', false, undefined]);
  assert.equal((await live({ url: 'http://example.com/admin/analysis/scoreboard' }).call('scoreboard_sync')).reason_code, 'bad_url');
  assert.equal(api.calls.length, 0);
});

test('for_digest without a board goes on: the digest is written from the signals, not skipped', async () => {
  const out = await world().call('scoreboard_sync', { for_digest: true, product: 'studio' });
  assert.deepEqual([out.ok, out.synced, out.skipped, out.key, out.reason], [true, false, undefined, 'SCOREBOARD_URL', 'no_source_for_product']);
});

test('a product that was read before and has no address now is one card, in a chain too, and the card closes once it is read again', async () => {
  reset();
  for (const [key, host] of [['sync:shop', null], ['sync', 'shop']]) {
    const w = world();
    await w.store.insert('state', { key, value: { ok: true, at: '2026-11-01T00:00:00Z' } });
    if (host) await w.store.insert('state', { key: 'host_product', value: host });
    const out = await w.call('scoreboard_sync', { product: 'shop' });
    assert.deepEqual([out.skipped, out.raise.id], [true, 'sb:scoreboard:address:shop']);
    assert.match(out.raise.why, /Cài đặt.*Địa chỉ bảng số.*Khoá bảng số/);
    assert.equal((await w.call('scoreboard_sync', { product: 'shop', for_digest: true })).raise.id, out.raise.id);
    assert.equal((await w.call('scoreboard_sync', { product: 'studio' })).raise, undefined, 'another product was never read');
    w.boards.shop = { url: api.url, key: KEY };
    assert.ok((await w.call('scoreboard_sync', { product: 'shop' })).settle.includes(out.raise.id));
  }
});

test('a sync stores one row per period, sends the key only as X-API-Key, asks for the last 7 full days and answers {done}', async () => {
  reset();
  const w = live();
  const out = await w.call('scoreboard_sync');
  assert.equal(out.done, true);
  assert.equal(out.period, 'shop|2026-11-02..2026-11-08');
  assert.deepEqual([api.calls[0].from, api.calls[0].to, api.calls[0].key, api.calls[0].auth], ['2026-11-02', '2026-11-08', KEY, null]);
  assert.equal(w.rows('scoreboard').length, 1);
  assert.equal(w.rows('scoreboard')[0].metrics.signups.value, 120);
  await w.call('scoreboard_sync'); // the same period again updates, never duplicates
  assert.equal(w.rows('scoreboard').length, 1);
  w.now += 86_400_000; // the next day: a new rolling period
  await w.call('scoreboard_sync');
  assert.equal(w.rows('scoreboard').length, 2);
});

test('a refused key is one plain line naming the setting, one card id per incident', async () => {
  reset();
  const w = live({ key: 'a-reader-key' });
  const first = await w.call('scoreboard_sync');
  assert.equal(first.ok, false);
  assert.equal(first.reason_code, 'forbidden');
  assert.match(first.message, /shop: nhập lại Khoá bảng số trong Cài đặt/);
  assert.doesNotMatch(first.message, /a-reader-key/);
  assert.deepEqual([first.notify, first.wake, first.raise.group], [false, false, 'sb:scoreboard:forbidden']);
  assert.match(first.raise.id, /^sb:scoreboard:forbidden:/);
  const again = await w.call('scoreboard_sync');
  assert.equal(again.raise.id, first.raise.id, 'the same incident is the same card id: the host files it once');
  assert.equal(w.rows('scoreboard').length, 0);
});

test('an unreachable or malformed answer keeps old numbers and says so without leaking the key', async () => {
  reset();
  const w = live();
  await w.call('scoreboard_sync');
  api.mode = 'error';
  const down = await w.call('scoreboard_sync');
  assert.deepEqual([down.ok, down.reason_code], [false, 'unreachable']);
  api.mode = 'bad';
  w.now += 86_400_000;
  const bad = await w.call('scoreboard_sync');
  assert.deepEqual([bad.ok, bad.reason_code], [false, 'bad_board']);
  assert.equal(w.rows('scoreboard').length, 1, 'the last good period stays');
  for (const o of [down, bad]) assert.doesNotMatch(JSON.stringify(o), new RegExp(KEY));
  const dead = await live({ url: 'http://127.0.0.1:1/x' }).call('scoreboard_sync');
  assert.equal(dead.reason_code, 'unreachable');
});

test('readers waiting for a person: one card id per bucket, settled by the sync that finds fewer than 5', async () => {
  reset();
  const w = live(QUEUE);
  const waiting = n => { api.over = { support: { by_state: { soot: 20, waiting_human: n, human: 1, resolved: 3 }, handoff_reasons: [] } }; };
  waiting(4);
  const quiet = await w.call('scoreboard_sync');
  assert.deepEqual([quiet.done, quiet.raise], [true, undefined]);
  waiting(22);
  const first = await w.call('scoreboard_sync');
  assert.ok(first.wake !== true && first.notify !== true, 'a card needs no model');
  assert.equal(first.raise.title, '22 khách đang chờ người trả lời');
  assert.equal(first.raise.group, 'sb:support:waiting');
  assert.equal(first.raise.link, 'https://shop.example/admin/support');
  waiting(24);
  w.now += 86_400_000;
  assert.equal((await w.call('scoreboard_sync')).raise.id, first.raise.id, 'same bucket on the next day: same id, filed once');
  waiting(51);
  w.now += 86_400_000;
  assert.equal((await w.call('scoreboard_sync')).raise.title, '51 khách đang chờ người trả lời');
  waiting(2);
  w.now += 86_400_000;
  const closed = await w.call('scoreboard_sync');
  assert.deepEqual([closed.resolves_need, closed.done, closed.raise, closed.settle], [true, true, undefined, ['sb:support:waiting', 'sb:scoreboard:address:shop']]);
  waiting(9);
  w.now += 86_400_000;
  assert.ok((await w.call('scoreboard_sync')).raise, 'and raised again when it climbs back');
  assert.doesNotMatch(JSON.stringify(first), /agent-mod/);
  api.over = {};
});

test('readers_waiting (reader spoke last) wins over by_state.waiting_human; without it the old count is used', async () => {
  reset();
  const w = live(QUEUE);
  api.over = { support: { by_state: { soot: 140, waiting_human: 22, human: 1, resolved: 5 }, readers_waiting: 3, handoff_reasons: [] } };
  const few = await w.call('scoreboard_sync');
  assert.deepEqual([few.raise, few.resolves_need], [undefined, true], '3 readers really wait: no card, an old one settles');
  api.over = { support: { by_state: { soot: 140, waiting_human: 22, human: 1, resolved: 5 }, readers_waiting: 6, handoff_reasons: [] } };
  w.now += 86_400_000;
  assert.equal((await w.call('scoreboard_sync')).raise.title, '6 khách đang chờ người trả lời');
  api.over = { support: { by_state: { soot: 1, waiting_human: 7, human: 0, resolved: 0 }, readers_waiting: 'n/a', handoff_reasons: [] } };
  w.now += 86_400_000;
  assert.equal((await w.call('scoreboard_sync')).raise.title, '7 khách đang chờ người trả lời', 'a malformed readers_waiting falls back');
  api.over = {};
});

test('the first step of a chain answers its cards too, and is neither done nor skipped, so the chain goes on', async () => {
  reset();
  const w = live();
  api.over = { support: { by_state: { soot: 1, waiting_human: 30, human: 0, resolved: 0 }, handoff_reasons: [] } };
  const out = await w.call('scoreboard_sync', { for_digest: true });
  assert.deepEqual([out.ok, out.synced, out.done, out.skipped, out.raise.id], [true, true, undefined, undefined, 'sb:support:waiting:20']);
  api.over = {};
});
