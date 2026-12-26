// history_import: the builds small-business started before this plugin existed, out of a `soot export` file, once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { machine } from './world.mjs';

const table = (name, rows, columns = [], scope = 'plugin:small-business') => ({ catalog: { scope, name, columns: JSON.stringify(columns) }, rows });
const build = (handoff, extra = {}) => ({ _id: `b-${handoff}`, _created_at: '2026-11-01T00:00:00Z', handoff, product: 'shop', title: 'Cũ', state: 'delivered', repo: '/src/shop', ticket: 'bs-old00001', pushed: 'handover', ...extra });
function exported(tables) {
  const home = mkdtempSync(join(tmpdir(), 'pl-export-'));
  mkdirSync(join(home, 'soot-import'));
  writeFileSync(join(home, 'soot-import', 'workspace.json'), JSON.stringify({ tables }));
  return machine({ home });
}

test('builds, handoffs built on this machine and the reported topics come over; a repeat changes nothing', async () => {
  const w = exported([
    table('builds', [build('OP-00000001'), build('OP-00000002', { state: 'released' })]),
    table('builds', [build('OP-0000DEAD')], [], 'plugin:other'),
    table('handoffs', [{ opportunity: 'OP-00000003', product: 'shop', repo: '/src/shop', state: 'asking', ticket: 'bs-old00003', asked: 'x' }, { opportunity: 'OP-00000004', state: 'approved', repo: null }, { opportunity: 'OP-00000005', state: 'released', repo: '/src/shop' }]),
    table('opportunities', [{ ref: 'OP-00000003', title: 'Hoàn tiền' }]),
    table('state', [{ key: 'topics_reported', value: '{"OP-00000009:content":"2026-11-08T00:00:00Z"}' }, { key: 'sync:shop', value: '{}' }], [{ name: 'value', type: 'json' }]),
  ]);
  assert.deepEqual(await w.call('history_import', { dry_run: true }), { dry_run: true, imported: 3, kept: 0, refused: [] });
  assert.equal(w.rows('builds').length, 0);
  assert.deepEqual(await w.call('history_import'), { imported: 3, kept: 0, refused: [] });
  const local = w.rows('builds').find(b => b.handoff === 'OP-00000003');
  assert.deepEqual([local.title, local.state, local.ticket, local.pushed], ['Hoàn tiền', 'asking', 'bs-old00003', null], 'its question is told again as an event');
  assert.equal(w.rows('builds').find(b => b.handoff === 'OP-00000001').pushed, 'handover', 'what was told is not told again');
  assert.deepEqual(w.rows('state').map(r => r.key), ['topics_reported']);
  assert.deepEqual(await w.call('history_import'), { imported: 0, kept: 3, refused: [] });
});

test('no file, an unreadable one and one with no build say what to do', async () => {
  await assert.rejects(machine({ home: mkdtempSync(join(tmpdir(), 'pl-none-')) }).call('history_import'), /soot-import\/workspace\.json/);
  await assert.rejects(machine({ home: 'relative' }).call('history_import'), /HOME is not granted/);
  await assert.rejects(exported([table('goals', [{ id: 'x' }])]).call('history_import'), /no build of small-business/);
});
