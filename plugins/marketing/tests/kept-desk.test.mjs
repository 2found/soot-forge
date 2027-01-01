// The desk opens on what it showed last: the kept answer is found only under the very question `load` asks.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../page/src/model.js';

const key = (name, input = {}) => JSON.stringify([name, input]);
/** What the app keeps after one `load`, and `soot.cached` over it. */
function kept(approvals, waits, output) {
  const body = M.viewBody('today', { cards: M.cardCount(waits) ?? undefined, with_summary: true }, approvals ? M.compactApprovals(approvals) : null);
  const held = new Map([[key('approvals'), approvals], [key('team_waits'), waits], [key('view', { args: body }), output]]);
  return { held, cached: (name, input) => held.get(key(name, input)) };
}
const approvals = { approvals: [{ id: 'AP-1', ref: 'MK-1', reason: 'x' }] };

test('the last desk is found with the approvals and the count of its moment', () => {
  const { cached } = kept(approvals, { total: 3 }, { summary: { setup: {} }, jobs: [1] });
  assert.deepEqual(M.keptDesk(cached), { view: { jobs: [1] }, summary: { setup: {} }, approvals: M.compactApprovals(approvals), cards: 3 });
});
test('a host without approvals or counts still opens on the last desk', () => {
  assert.deepEqual(M.keptDesk(kept(undefined, undefined, { summary: {} }).cached), { view: {}, summary: {}, approvals: null, cards: null });
});
test('nothing is drawn from another question, a failure or an empty start', () => {
  const moved = kept(approvals, { total: 3 }, { summary: {} });
  moved.held.set(key('team_waits'), { total: 4 });
  assert.equal(M.keptDesk(moved.cached), null);
  assert.equal(M.keptDesk(kept(approvals, { total: 3 }, { error: { code: 'failed' }, summary: {} }).cached), null);
  assert.equal(M.keptDesk(() => undefined), null);
});
