// history_import: the old plugin's tables into this one, once, with nothing invented and nothing lost quietly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { world, ITEM, PAGE } from './loop-world.mjs';
import { SbError } from '../tools/lib/base.mjs';

const AT = '2026-10-05T03:00:00.000Z', SYS = { id: 'row-9', created_at: AT, updated_at: AT };
const { query: _q, ...PRODUCT } = { query: null, ...ITEM.product };
const exported = () => ({
  opportunities: [
    { ...SYS, ...PRODUCT, ref: 'OP-B0000002', title: 'Sau', state: 'later', part: 'sales', moat: 'brand', goal: 'g_gone', created_at: '2026-10-06T03:00:00.000Z' },
    { ...SYS, ...PRODUCT, ref: 'OP-B0000001', title: 'Trước', state: 'go', part: 'value', moat: 'none', goal: 'g_old_1', query: null },
  ],
  decisions: [{ ...SYS, at: AT, stage: 'gate', opportunity_ref: 'OP-B0000001', product: 'shop', decision: 'go', by: 'person', part: 'value', moat: 'none', goal: 'g_old_1', target_outcome: 'signups', expected_delta: 4, check_after_days: 30, actual_delta: 3, reviewed_at: '2026-11-06T03:00:00.000Z' }],
  handoffs: [{ ...SYS, opportunity: 'OP-B0000001', product: 'shop', state: 'released', released_at: '2026-10-07T03:00:00.000Z' }],
  topics: [{ ...SYS, query: 'giày trẻ em', product: 'shop', kind: 'content', state: 'written', post: 'P-1', published_at: AT }],
  scoreboard: [{ ...SYS, key: '2026-09-28..2026-10-04', product: 'shop', period_from: '2026-09-28', period_to: '2026-10-04', metrics: { signups: { value: 9, previous: 8 } }, fetched_at: AT }],
  metrics: [{ ...SYS, key: 'shop|2026-09-28..2026-10-04|nps', product: 'shop', period_from: '2026-09-28', period_to: '2026-10-04', metric: 'nps', value: 40 }],
  handoff_events: [{ ...SYS, handoff: 'OP-B0000001', state: 'building', at: AT, product: 'shop', team_id: 'old' }],
  builds: [{ ...SYS, handoff: 'OP-B0000001', product: 'shop', state: 'released', title: 'Trước' }],
  state: [{ ...SYS, key: 'host_product', value: 'shop' }, { ...SYS, key: 'health', value: { stages: [] } }],
  parts: [{ ...SYS, key: 'shop|value', part: 'value' }],
});
const ready = async () => {
  const w = world();
  const goal = await w.store.insert('goals', { old_id: 'g_old_1', level: 'cycle', status: 'active', project: 'shop', title: 'Đăng ký', revision: 1 });
  return { w, goal, load: (extra = {}, tables = exported()) => w.call('history_import', { tables, ...extra }, { approval: { id: 'AP-1' } }) };
};
const rows = w => Object.fromEntries(Object.entries(w.store.data).filter(([, list]) => list.length));

test('a dry run counts and writes nothing', async () => {
  const { w, load } = await ready(), before = JSON.stringify(rows(w));
  const out = await load({ dry_run: true });
  assert.equal(out.dry_run, true);
  assert.deepEqual([out.tables.opportunities, out.tables.decisions, out.imported, out.refused], [{ imported: 2, kept: 0, refused: 0 }, { imported: 1, kept: 0, refused: 0 }, 10, []]);
  assert.equal(JSON.stringify(rows(w)), before);
});

test('the import keeps what a row says, drops the retired columns and maps goal ids; a goal it cannot find is named', async () => {
  const { w, goal, load } = await ready(), out = await load();
  assert.deepEqual([out.imported, out.refused, out.retired, out.host_product], [10, [], { parts: 1 }, 'shop']);
  assert.deepEqual(w.rows('opportunities').map(o => [o.ref, o.goal]), [['OP-B0000001', goal], ['OP-B0000002', null]], 'oldest first, as they were');
  assert.deepEqual(out.goals_unmapped, [{ table: 'opportunities', id: 'OP-B0000002', goal: 'g_gone' }]);
  for (const t of ['opportunities', 'decisions']) for (const r of w.rows(t)) assert.ok(!('part' in r) && !('moat' in r), t);
  const [d] = w.rows('decisions');
  assert.deepEqual([d.at, d.reviewed_at, d.actual_delta, d.goal], [AT, '2026-11-06T03:00:00.000Z', 3, goal]);
  assert.equal(w.rows('handoffs')[0].released_at, '2026-10-07T03:00:00.000Z');
  assert.ok(!w.rows('state').some(r => r.key === 'health'), 'state of a removed feature stays behind');
  // The page reads it at once: the measured decision is a result, the put-off one can be opened again.
  const v = await w.call('overview_view', { project: 'shop', history: true }, PAGE);
  assert.deepEqual([v.results.items.map(x => x.verdict), v.running], [['hit'], []]);
});

test('a second run changes nothing', async () => {
  const { w, load } = await ready();
  await load();
  const before = JSON.stringify(rows(w)), again = await load();
  assert.deepEqual([again.imported, again.refused], [0, []]);
  assert.equal(JSON.stringify(rows(w)), before);
});

test('old events are not applied again; a new one is', async () => {
  const { w, load } = await ready();
  await load();
  assert.equal((await w.call('handoff_events_apply')).done, true);
  assert.equal(w.rows('handoffs')[0].state, 'released');
});

test('a row the store refuses is reported, the rest goes in; a table that is not one is refused whole', async () => {
  const { w, load } = await ready(), tables = exported();
  tables.opportunities.push({ ...PRODUCT, title: 'Không có mã' }, { ...PRODUCT, ref: 'OP-B0000003' });
  // The store's own word for a row it does not take (a type, a limit).
  const { insert } = w.store;
  w.store.insert = async (t, row) => { if (row.ref === 'OP-B0000003') throw new SbError('invalid', 'opportunities.title is text'); return insert(t, row); };
  const out = await load({}, tables);
  assert.deepEqual(out.tables.opportunities, { imported: 2, kept: 0, refused: 2 });
  assert.deepEqual(out.refused.map(r => [r.table, r.id, r.code]), [['opportunities', null, 'no_key'], ['opportunities', 'OP-B0000003', 'invalid']]);
  assert.equal(w.rows('opportunities').length, 2);
  await assert.rejects(load({}, { customers: [] }), /Unknown table customers/);
  await assert.rejects(load({}, {}), /Pass tables/);
});

test('export_file moves goals, check-ins and tables from the machine\'s export in one call; without the file it says where to put it', async () => {
  const home = mkdtempSync(join(tmpdir(), 'sb-export-')), w = world({ home }), ctx = { approval: { id: 'AP-1' } };
  try {
    await assert.rejects(w.call('history_import', { export_file: true }, ctx), e => e.code === 'not_found' && /soot-import\/workspace\.json/.test(e.message));
    const raw = row => Object.fromEntries(Object.entries(row).map(([k, v]) => [['id', 'created_at', 'updated_at'].includes(k) ? `_${k}` : k, v && typeof v === 'object' ? JSON.stringify(v) : v]));
    const all = exported();
    const table = (scope, name, rows, json = []) => ({ catalog: { scope, name, columns: JSON.stringify(json.map(n => ({ name: n, type: 'json' }))) }, rows: rows.map(raw), grams: [] });
    const goal = { id: 'g_old_1', project: 'shop', level: 'cycle', parent: '', team: '', title: 'Đăng ký 8 → 20', status: 'active', revision: 3, start_date: '2026-10-05', end_date: '2026-11-15',
      metric: JSON.stringify({ ref: 'company-loop:signups', good: 'up', baseline: 8, target: 20 }), guardrails: '[{"ref":"company-loop:refunds","good":"down","limit":null}]', last_checkin: JSON.stringify({ at: AT, value: 9, confidence: 6, by: 'soot' }) };
    mkdirSync(join(home, 'soot-import'));
    writeFileSync(join(home, 'soot-import/workspace.json'), JSON.stringify({ goals: [goal], checkins: [], tasks: [{ id: 'T-1' }], tables: [
      ...Object.entries(all).map(([name, rows]) => table('plugin:company-loop', name, rows, { scoreboard: ['metrics'], state: ['value'], opportunities: ['evidence_refs'] }[name])),
      table('plugin:cs-console', 'state', [{ ...SYS, key: 'secret', value: 'x' }], ['value'])] }));
    all.state[0].value = JSON.stringify('shop');
    const dry = await w.call('history_import', { export_file: true, dry_run: true }, ctx);
    assert.deepEqual([dry.goals.imported, dry.goals_unmapped.length, Object.keys(rows(w)).length], [1, 1, 0], 'a dry run maps the goals it would import');
    const out = await w.call('history_import', { export_file: true }, ctx);
    assert.deepEqual([out.goals.imported, out.goals.checkins, out.goals.refused, out.refused], [1, 1, [], []]);
    const [g] = w.rows('goals');
    assert.deepEqual([g.old_id, g.metric_ref, g.status], ['g_old_1', 'company-loop:signups', 'active']);
    assert.equal(w.rows('opportunities').find(o => o.ref === 'OP-B0000001').goal, g.id);
    assert.deepEqual(w.rows('scoreboard')[0].metrics, { signups: { value: 9, previous: 8 } });
    assert.ok(!w.rows('state').some(r => r.key === 'secret'), 'another plugin\'s rows stay out');
    const before = JSON.stringify(rows(w));
    await w.call('history_import', { export_file: true }, ctx);
    assert.equal(JSON.stringify(rows(w)), before);
  } finally { rmSync(home, { recursive: true, force: true }); }
});
