// Review fixes: a model cannot give the owner's Go, nulls in the contract are allowed, a redirect never carries the key.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { world, ITEM, PAGE } from './loop-world.mjs';
import { startBoardApi, KEY } from './loop-fixtures.mjs';

const api = await startBoardApi();
after(() => api.close());
const ready = async () => {
  const w = world({ boards: { shop: { url: api.url, key: KEY } } });
  await w.call('scoreboard_sync');
  return { w };
};
const refOf = (w, kind) => w.rows('opportunities').find(o => o.kind === kind).ref;

test('overview_action without the page context (a model call) can neither Go, answer for the owner nor mark a release', async () => {
  const { w } = await ready();
  await w.call('digest_save', { opportunities: [ITEM.product] });
  const ref = refOf(w, 'product');
  for (const extra of [{}, { miniapp: null }, { ...PAGE, viewer: { kind: 'member', id: 'm' } }]) {
    await assert.rejects(w.call('overview_action', { op: 'go', id: ref}, extra), /Soot không tự quyết/);
  }
  assert.equal(w.rows('opportunities').find(o => o.ref === ref).state, 'proposed');
  assert.equal(w.rows('handoffs').length, 0);
  assert.equal(w.rows('decisions').filter(d => d.decision === 'go').length, 0);
  // Once a session asks, only the page (a person's tap) may answer it or say the change shipped.
  await w.call('overview_action', { op: 'go', id: ref}, PAGE);
  await w.store.insert('handoff_events', { handoff: ref, state: 'asking', ticket: 'bs-tkt00001', asked: 'x', note: 'Confirm the spec', product: 'shop', at: '2026-11-09T02:00:00Z' });
  await w.call('handoff_events_apply');
  for (const op of [{ op: 'answer', action: 'approve' }, { op: 'shipped' }]) await assert.rejects(w.call('overview_action', { ...op, id: ref}), /Soot không tự quyết/);
  assert.equal(w.rows('handoffs')[0].state, 'asking');
});

test('a metric whose value is null is part of the contract: the board is kept and the page shows no change', async () => {
  const { w } = await ready();
  api.over = { metrics: { revenue_vnd: { label: 'Doanh thu', unit: 'vnd', value: null, previous: null }, signups: { label: 'Đăng ký', unit: 'count', value: 5, previous: null } } };
  try {
    w.now += 86_400_000;
    const out = await w.call('scoreboard_sync');
    assert.equal(out.done, true, JSON.stringify(out));
    const { numbers } = (await w.call('overview_view', {}, PAGE)).products[0];
    assert.deepEqual(numbers.map(t => [t.key, t.value, t.pct]), [['signups', 5, null]], 'an unknown number is left out, never 0');
    const sig = await w.call('signals');
    assert.ok(sig.packet.metrics.every(m => m.pct === null));
  } finally { api.over = {}; }
});

test('a redirect from the scoreboard address is a failure, never followed with the key', async () => {
  const seen = [];
  const target = createServer((req, res) => { seen.push(req.headers['x-api-key']); res.end('{}'); });
  await new Promise(r => target.listen(0, '127.0.0.1', r));
  const hop = createServer((req, res) => { res.writeHead(302, { Location: `http://127.0.0.1:${target.address().port}/x` }); res.end(); });
  await new Promise(r => hop.listen(0, '127.0.0.1', r));
  try {
    const w = world({ boards: { shop: { url: `http://127.0.0.1:${hop.address().port}/s`, key: KEY } } });
    const out = await w.call('scoreboard_sync');
    assert.equal(out.ok, false);
    assert.deepEqual(seen, []);
  } finally { hop.closeAllConnections?.(); target.closeAllConnections?.(); hop.close(); target.close(); }
});
