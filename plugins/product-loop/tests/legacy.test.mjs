// Builds from before the factory (a coding session of their own): this version reads none of them. None is lost: an open one
// is stopped with what to press, and the factory then gets the requirement; one that never started goes there by itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pair } from './world.mjs';

/** The two halves with one build row as the version before left it. */
async function old(row) {
  const p = await pair();
  await p.m.w.store.insert('builds', { handoff: p.ref, title: 'Hoàn tiền', repo: '/code/shop', ticket: 'bs-tkt00001', command: "cd '/code/shop' && claude", pushed: null, ...row });
  return p;
}

test('an open one is stopped once with what to do; Thử lại gives it to the factory', async () => {
  for (const state of ['spawned', 'starting', 'building', 'asking', 'answered']) {
    const p = await old({ state });
    assert.equal((await p.pull()).done, true, 'not without the owner');
    await p.watch(); await p.fold();
    assert.deepEqual([p.h().state, /Thử lại/.test(p.h().detail)], ['blocked', true], state);
    assert.equal((await p.watch()).done, true, 'said once');
    p.s.w.now += 60_000;
    await p.page('retry_build');
    await p.pull(); await p.pull(); await p.fold();
    assert.deepEqual([p.f.tasks.length, p.h().state, p.h().ticket], [1, 'spawned', 'task:task-1'], state);
  }
});

test('one that never started goes to the factory by itself; one that is done waits for the release', async () => {
  for (const state of ['no_repo', 'queued', 'draft_ready']) {
    const p = await old({ state, ticket: null, command: null });
    assert.equal((await p.pull()).started?.length, 1, state);
    await p.pull();
    assert.equal(p.f.tasks.length, 1);
  }
  const p = await old({ state: 'delivered', pushed: 'handover' });
  await p.watch(); await p.pull();
  assert.deepEqual([p.build().state, p.f.tasks.length], ['delivered', 0]);
});
