// Builds started the old way (a bbs ticket and a coding session) when this version comes in: none is lost and none is done
// again. An open one is followed from its ticket; a stopped one goes to the factory with what was begun; one that never
// started goes there by itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pair, PAGE } from './world.mjs';
import { answered } from './fake-factory.mjs';
import { scratchRepo } from './fake-bbs.mjs';
import { QUIET_MS } from '../tools/lib/legacy.mjs';

const T1 = 'bs-tkt00001', A1 = '2026-11-09T02:00:00Z';
const ask = (note, at = A1) => ({ state: 'pending', kind: 'spec', note, at });
const resolves = p => p.m.b.calls().filter(c => c.argv.includes('resolve'));

/** The two halves with one build row as the version before left it. */
async function old(row = {}, ticket = { status: 'in_progress' }) {
  const p = await pair(), repo = scratchRepo();
  await p.m.w.store.insert('builds', { handoff: p.ref, product: 'shop', title: 'Hoàn tiền', state: 'spawned', repo, ticket: T1, command: `cd '${repo}' && claude`, pushed: null, ...row });
  if (ticket) p.m.b.ticket(T1, { updated_at: new Date(p.m.w.now).toISOString(), ...ticket });
  return { ...p, repo, say: state => p.m.b.ticket(T1, { updated_at: new Date(p.m.w.now).toISOString(), ...state }) };
}
/** Thử lại, a minute later: the requirement carries the time of the new yes. */
const retry = async p => { p.s.w.now += 60_000; await p.page('retry_build'); };

test('a running build is followed from its ticket to its end and never sent to the factory', async () => {
  const p = await old();
  assert.equal((await p.pull()).done, true);
  await p.watch(); await p.fold();
  assert.deepEqual([p.h().state, p.h().ticket], ['building', T1]);
  p.say({ status: 'in_review' });
  await p.watch(); await p.fold(); await p.pull();
  assert.equal(p.h().state, 'delivered');
  p.m.w.now += 2 * QUIET_MS;
  await p.watch();
  assert.equal(p.build().state, 'delivered', 'a finished build is not a quiet one');
  await p.page('shipped'); await p.fold();
  assert.deepEqual((await p.watch()).changed, [{ ref: p.ref, state: 'released' }]);
  assert.equal(p.f.calls.length, 0);
});

test('its question is still answered on the page and written to the ticket, once', async () => {
  const p = await old({}, { status: 'backlog', approval: ask('Hỏi chủ: Hoàn tiền tới mức nào?') });
  await p.watch();
  const folded = await p.fold();
  assert.equal(folded.raise.length, 1);
  const w = (await p.s.w.call('overview_view', {}, PAGE)).waiting[0];
  assert.deepEqual([w.kind, w.in_needs], ['question', undefined]);
  await p.page('answer', { action: 'redirect', note: 'Chỉ tới $(100) nghìn' });
  p.m.b.fail('resolve');
  assert.match((await p.watch()).answers_unsent[0].why, /locked/);
  p.m.b.fail('resolve', false);
  await p.watch(); await p.watch();
  assert.deepEqual(resolves(p).slice(-1)[0].argv, ['ticket', 'approval', 'resolve', '--action', 'redirect', '--note', 'Chỉ tới $(100) nghìn']);
  assert.equal(resolves(p).length, 2, 'one refused, one written');
  assert.equal(p.f.calls.length, 0);
});

test('an answer to an older question never reaches a newer one', async () => {
  const p = await old({}, { status: 'backlog', approval: ask('Hỏi chủ: Một?') });
  await p.watch(); await p.fold();
  await p.page('answer', { action: 'approve' });
  p.say({ status: 'backlog', approval: ask('Hỏi chủ: Hai?', '2026-11-09T03:00:00Z') });
  await p.watch(); await p.fold();
  assert.equal(resolves(p).length, 0);
  assert.deepEqual([p.h().state, /Hai\?/.test(p.h().detail)], ['asking', true]);
});

test('a session that went quiet stops on the page; Thử lại gives the factory the same request with what was begun', async () => {
  const p = await old({}, { status: 'in_progress', approval: { ...ask('Hỏi chủ: Mức nào?'), state: 'approved', resolved: { note: 'Tới 500 nghìn' } } });
  await p.m.w.store.update('builds', p.build().id, { checkout: JSON.stringify({ base: {} }) });
  writeFileSync(join(p.repo, 'refund.js'), 'half done');
  await p.watch(); await p.fold();
  p.m.w.now += QUIET_MS - 60_000;
  await p.watch();
  assert.equal(p.build().state, 'building');
  p.m.w.now += 120_000;
  await p.watch(); await p.fold();
  assert.equal(p.h().state, 'blocked');
  assert.match((await p.s.w.call('overview_view', {}, PAGE)).waiting[0].note, /Phiên dựng cũ.*Thử lại/);
  assert.equal((await p.pull()).done, true, 'not without the owner');
  await retry(p);
  await p.pull(); await p.pull(); await p.fold();
  assert.equal(p.f.tasks.length, 1);
  const { detail, request_id } = p.f.tasks[0].sent;
  assert.equal(request_id, p.ref);
  assert.match(detail, /## Work already begun/);
  for (const bit of [p.repo, T1, 'refund.js', 'Tới 500 nghìn']) assert.ok(detail.includes(bit), bit);
  assert.deepEqual([p.h().state, p.h().ticket], ['spawned', 'task:task-1']);
  // From here the work is the factory's: the ticket is not read any more, and a later try still knows of it.
  p.f.set(answered('failed', 'Không dựng được.'));
  await p.watch(); await p.fold(); await retry(p); await p.pull();
  assert.equal(p.f.tasks[1].request_id, `${p.ref}-2`);
  assert.ok(p.f.tasks[1].sent.detail.includes(T1));
});

test('what never started goes to the factory by itself: no checkout, waiting its turn, a session that never opened', async () => {
  for (const [row, ticket, left] of [
    [{ state: 'no_repo', repo: null, ticket: null, command: null }, null, false],
    [{ state: 'queued', ticket: null, command: null }, null, false],
    [{ state: 'draft_ready', ticket: null, command: null }, null, false],
    [{ state: 'draft_ready' }, {}, false],
  ]) {
    const p = await old(row, ticket);
    assert.equal((await p.pull()).started?.length, 1, JSON.stringify(row));
    await p.pull();
    assert.equal(p.f.tasks.length, 1);
    assert.equal(p.f.tasks[0].sent.detail.includes('## Work already begun'), left);
  }
  // The owner had run the command by hand: that session is followed.
  const p = await old({ state: 'draft_ready' }, { status: 'in_progress' });
  assert.equal((await p.pull()).done, true);
  await p.watch();
  assert.deepEqual([p.build().state, p.f.calls.length], ['building', 0]);
});

test('without the factory a stopped old build says what is missing and is kept', async () => {
  const p = await old({}, { status: 'blocked' });
  await p.watch(); await p.fold();
  await retry(p);
  p.f.team = 'other';
  await p.pull(); await p.fold();
  assert.deepEqual([p.h().state, /đội xưởng/.test(p.h().detail)], ['blocked', true]);
  p.f.team = 'xuong';
  await p.pull();
  assert.ok(p.f.tasks[0].sent.detail.includes(T1), 'what was begun is still told');
});

test('a ticket that cannot be read, and a machine without bbs, change nothing and say so', async () => {
  const p = await old();
  await p.watch();
  p.m.b.fail('get');
  assert.match((await p.watch()).unread[0].why, /Chưa đọc được ticket bs-tkt00001/);
  assert.equal(p.build().state, 'building');
  p.m.w.env.BBS_BIN = '/nonexistent/bbs';
  assert.match((await p.watch()).unread[0].why, /không còn bbs/);
  assert.equal(p.f.calls.length, 0);
});

test('a build of the bbs:team days is not read; the owner closes it', async () => {
  const p = await old({ team_id: 'loop-x', state: 'building', pushed: 'progress', pushed_detail: null, detail: null });
  await p.watch(); await p.pull();
  assert.equal(p.m.b.calls().length, 0);
});

test('bbs never inherits the storage grant or the runtime token', async () => {
  const p = await old();
  Object.assign(p.m.w.env, { SOOT_STORAGE_TOKEN: 'sps_x' });
  await p.watch();
  assert.ok(p.m.b.calls().length > 0);
  for (const c of p.m.b.calls()) assert.deepEqual(c.envKeys.filter(k => /^SOOT_(STORAGE|RUNTIME)_/.test(k)), []);
});
