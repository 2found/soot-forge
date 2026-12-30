// scoreboard_sync: the address and key of the settings, a quiet skip without them, one plain line for a refused key, one
// card for an address that is gone. metrics_record: the numbers a Soot writes, and how they join the board.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { world, PAGE } from './loop-world.mjs';
import { startBoardApi, KEY } from './loop-fixtures.mjs';

const api = await startBoardApi();
after(() => api.close());
const reset = () => { api.mode = 'ok'; api.calls.length = 0; api.over = {}; };
const live = ({ key = KEY, url = api.url, ...over } = {}) => world({ board: { url, key }, ...over });
const QUEUE = { args: ['SUPPORT_QUEUE_URL=https://shop.example/admin/support'] };

test('no address, or one that is not https: a quiet skip or a plain line, and no key is sent anywhere', async () => {
  reset();
  const none = await world().call('scoreboard_sync');
  assert.deepEqual([none.skipped, none.reason_code, none.key, none.notify, none.raise], [true, 'optional_credential', 'SCOREBOARD_URL', false, undefined]);
  assert.equal((await live({ url: 'http://example.com/admin/analysis/scoreboard' }).call('scoreboard_sync')).reason_code, 'bad_url');
  assert.equal(api.calls.length, 0);
});

test('for_digest without a board goes on: the digest is written from the signals, not skipped', async () => {
  const out = await world().call('scoreboard_sync', { for_digest: true });
  assert.deepEqual([out.ok, out.synced, out.skipped, out.key, out.raise], [true, false, undefined, 'SCOREBOARD_URL', undefined]);
});

test('a scoreboard that was read before and has no address now is one card, in a chain too, and it closes once it is read again', async () => {
  reset();
  const w = live(), { board } = w;
  await w.call('scoreboard_sync');
  w.board = null;
  const out = await w.call('scoreboard_sync');
  assert.deepEqual([out.skipped, out.raise.id], [true, 'sb:scoreboard:address']);
  assert.match(out.raise.why, /Cài đặt.*Địa chỉ bảng số.*Khoá bảng số/);
  assert.equal((await w.call('scoreboard_sync', { for_digest: true })).raise.id, out.raise.id);
  w.board = board;
  assert.ok((await w.call('scoreboard_sync')).settle.includes(out.raise.group));
});

test('two teams of one machine never share a card id: the machine files each id once', async () => {
  reset();
  api.over = { support: { by_state: { waiting_human: 12 }, handoff_reasons: [] } };
  const ids = async team_id => {
    const open = live({ key: 'a-reader-key' }), refused = await open.call('scoreboard_sync', {}, { team_id });
    open.board = null;
    return [refused.raise.id, (await open.call('scoreboard_sync', {}, { team_id })).raise.id, (await live().call('scoreboard_sync', {}, { team_id })).raise.id];
  };
  const [a, b] = [await ids('shoes'), await ids('books')];
  assert.equal(new Set([...a, ...b]).size, 6);
  api.over = {};
});

test('a sync stores one row per period, sends the key only as X-API-Key, asks for the last 7 full days and answers {done}', async () => {
  reset();
  const w = live();
  const out = await w.call('scoreboard_sync');
  assert.equal(out.done, true);
  assert.equal(out.period, '2026-11-02..2026-11-08');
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
  assert.match(first.message, /từ chối khoá bảng số: nhập lại Khoá bảng số trong Cài đặt/);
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
  assert.deepEqual([closed.resolves_need, closed.done, closed.raise, closed.settle], [true, true, undefined, ['sb:support:waiting', 'sb:scoreboard:address']]);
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

test('no scoreboard address: a Soot records numbers (metrics_record) with its own labels, units, targets and north star', async () => {
  const w = world(), page = () => w.call('overview_view', {}, PAGE), record = (metrics, more = {}) => w.call('metrics_record', { metrics, ...more }, { soot: 'numbers' });
  const prev = { from: '2026-10-26', to: '2026-11-01' }, cur = { from: '2026-11-02', to: '2026-11-08' };
  await record([{ key: 'mrr_usd', value: 9000, unit: 'usd', label: 'MRR' }], { period: prev });
  const out = await record([
    { key: 'mrr_usd', value: 9900, unit: 'usd', label: 'MRR', target: 12000, north_star: true },
    { key: 'churn_pct', value: 3.1, previous: 2.5, unit: 'percent', label: 'Churn', good: 'down' },
    { key: 'signups', value: 50, previous: 40 },
  ], { period: cur, source: 'Stripe export' });
  assert.deepEqual(out, { ok: true, saved: 3, period: '2026-11-02..2026-11-08' });
  const p = await page(), of = k => p.numbers.find(x => x.key === k);
  assert.deepEqual([p.has_source, p.source_error, p.period], [true, null, cur]);
  assert.deepEqual(p.numbers[0], { key: 'mrr_usd', label: 'MRR', unit: 'usd', good: 'up', value: 9900, previous: 9000, pct: 10 }, 'the north star comes first');
  assert.deepEqual([of('churn_pct').label, of('churn_pct').unit, of('churn_pct').good, of('churn_pct').pct], ['Churn', 'percent', 'down', 24]);
  assert.equal(of('signups').label, 'Đăng ký mới', 'a contract key keeps its default words');
  // Writing the same period again replaces it, one row per metric.
  await record([{ key: 'signups', value: 55 }], { period: cur });
  assert.deepEqual(w.rows('metrics').filter(r => r.metric === 'signups').map(r => [r.value, r.recorded_by]), [[55, 'numbers']]);
  assert.ok((await w.call('signals')).packet.metrics.some(m => m.k === 'mrr_usd' && m.u === 'usd'), 'the weekly packet reads the recorded board');
  // NORTH_STAR wins over the recorded flag.
  w.args = ['NORTH_STAR=signups'];
  assert.equal((await page()).numbers[0].key, 'signups');
  await assert.rejects(record([{ key: 'x', value: 'many' }, { key: 'x', value: 1 }]), /tất cả hoặc không/);
  for (const period of [{ from: '2026-01-01', to: '2026-03-01' }, { from: '2026-02-30', to: '2026-03-01' }, { from: '2026-11-02', to: '2026-13-01' }]) await assert.rejects(record([{ key: 'x', value: 1 }], { period }), /31 ngày/);
});

test('a period of the HTTP board is filled by the recorded keys it lacks; its own number wins', async () => {
  reset();
  const w = live();
  await w.call('scoreboard_sync');
  const { period_from: from, period_to: to } = w.rows('scoreboard')[0];
  await w.call('metrics_record', { period: { from, to }, metrics: [{ key: 'nps', value: 41, label: 'NPS' }, { key: 'signups', value: 1 }] });
  w.board = null; // the stored board
  const { metrics } = await w.call('board_read');
  assert.deepEqual([metrics.signups.value, metrics.nps.value, metrics.nps.label], [120, 41, 'NPS']);
  const { numbers } = await w.call('overview_view', {}, PAGE);
  assert.ok(numbers.length === 6 && new Set(numbers.map(n => n.key)).size === 6, 'the page shows six at most');
});
