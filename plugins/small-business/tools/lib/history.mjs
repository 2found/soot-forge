// history_import: the one-time move of company-loop's tables into this plugin. `export_file: true` reads the goals and
// the tables from this machine's export (export-file.mjs) in one approved call. Or pass each table's rows as
// `soot data query --json` prints them, `tables: {opportunities: [...], decisions: [...], ...}`; call it again with the next
// part of a large table. A row already here (same natural key) is kept, so a second run changes nothing. Retired columns
// (part, moat, and what the store itself writes) are left out, a goal id is mapped through goals_import (goals.old_id), and
// what a row says about time in its own columns is kept. The store stamps created_at itself: imported rows are written in
// their old order, so a list by creation keeps its order, not its dates.
import { SbError, eq, fail } from './base.mjs';
import { skipQueue } from './queue.mjs';
import { productId } from './products.mjs';
import { goals_import } from './import.mjs';
import { readExport } from './export-file.mjs';

const MAX_ROWS = 5000;
const str = v => typeof v === 'string' && v.length > 0;
/** Columns kept per table and the natural key of a row: a query that finds it here, or null when the row has none. */
const TABLES = {
  scoreboard: { columns: ['key', 'product', 'period_from', 'period_to', 'metrics', 'comparison', 'cohorts', 'plans', 'sources', 'support', 'fetched_at'], key: r => str(r.key) && [eq('key', r.key)] },
  metrics: { columns: ['key', 'product', 'period_from', 'period_to', 'metric', 'label', 'unit', 'value', 'previous', 'target', 'good', 'north_star', 'source', 'recorded_by', 'recorded_at'], key: r => str(r.key) && [eq('key', r.key)] },
  opportunities: { goal: true, columns: ['ref', 'title', 'product', 'kind', 'query', 'summary', 'evidence_refs', 'signal_count', 'est_effort', 'est_value', 'confidence', 'awareness', 'pain', 'goal', 'target_outcome', 'expected_delta', 'check_after_days', 'digest_week', 'state'], key: r => str(r.ref) && [eq('ref', r.ref)] },
  decisions: { goal: true, columns: ['at', 'stage', 'opportunity_ref', 'product', 'goal', 'decision', 'by', 'note', 'evidence_refs', 'target_outcome', 'expected_delta', 'check_after_days', 'baseline_value', 'actual_delta', 'reviewed_at'], key: r => str(r.opportunity_ref) && str(r.at) && str(r.decision) && [eq('opportunity_ref', r.opportunity_ref), eq('at', r.at), eq('decision', r.decision)] },
  handoffs: { columns: ['opportunity', 'product', 'state', 'repo', 'requirement_path', 'requirement', 'team_id', 'ticket', 'command', 'note', 'detail', 'url', 'asked', 'answer', 'answer_note', 'answer_for', 'target_outcome', 'expected_delta', 'released_at'], key: r => str(r.opportunity) && [eq('opportunity', r.opportunity)] },
  topics: { columns: ['query', 'reason', 'opportunity_ref', 'product', 'awareness', 'kind', 'state', 'post', 'post_url', 'published_at', 'post_clicks', 'post_signups'], key: r => (str(r.opportunity_ref) && str(r.kind) ? [eq('opportunity_ref', r.opportunity_ref), eq('kind', r.kind)] : str(r.query) && [eq('query', r.query)]) },
  handoff_events: { columns: ['handoff', 'state', 'ticket', 'asked', 'url', 'note', 'at', 'product'], key: r => str(r.handoff) && str(r.at) && str(r.state) && [eq('handoff', r.handoff), eq('at', r.at), eq('state', r.state)] },
  builds: { columns: ['handoff', 'product', 'title', 'state', 'repo', 'requirement_path', 'team_id', 'ticket', 'command', 'note', 'detail', 'url', 'asked', 'released_at', 'pushed', 'pushed_detail'], key: r => str(r.handoff) && [eq('handoff', r.handoff)] },
  state: { columns: ['key', 'value'], key: r => str(r.key) && [eq('key', r.key)] },
};
/** State this plugin keeps for itself, or that only makes sense in the old tables. */
const STATE_SKIP = key => ['health', 'draft_groups', 'changes_seen', 'events_cursor', 'events_done'].includes(key) || key.includes('guardrail:');
const oldest = (a, b) => String(a?.created_at ?? a?.at ?? '').localeCompare(String(b?.created_at ?? b?.at ?? ''));

/** Everything at once from the `soot export` file of this machine: goals with their check-ins, then the tables. */
async function importFile(input, deps) {
  const { tables, goals, checkins } = await readExport(deps.home), dry = input.dry_run ? { dry_run: true } : {};
  const { goals: _named, map, ...moved } = goals.length ? await goals_import({ goals, checkins, ...dry }, deps) : { map: {}, imported: 0, kept: 0, refused: [], checkins: 0 };
  const rows = Object.keys(tables).length ? await importTables({ tables, ...dry }, deps, map) : { tables: {}, imported: 0, kept: 0, refused: [] };
  return { ...rows, goals: moved };
}

export async function history_import(input, deps) {
  if (!input.export_file) return importTables(input, deps);
  if (input.tables) fail('invalid_request', 'Pass export_file or tables, not both.');
  return importFile(input, deps);
}

/** `mapped` is goals_import's old id → new id, which on a dry run is known nowhere else. */
async function importTables(input, deps, mapped = {}) {
  const { store } = deps, tables = input.tables;
  if (!tables || typeof tables !== 'object' || Array.isArray(tables) || !Object.keys(tables).length) fail('invalid_request', 'Pass tables: {opportunities: [...], decisions: [...], ...} as exported from company-loop.');
  const unknown = Object.keys(tables).filter(t => t !== 'parts' && !Object.hasOwn(TABLES, t));
  if (unknown.length) fail('invalid_request', `Unknown table ${unknown.join(', ')}; known: ${Object.keys(TABLES).join(', ')}.`);
  let rows = 0;
  for (const [t, list] of Object.entries(tables)) { if (!Array.isArray(list)) fail('invalid_request', `tables.${t} is a list of rows.`); rows += list.length; }
  if (rows > MAX_ROWS) fail('invalid_request', `At most ${MAX_ROWS} rows per call; send the rest in another call.`);

  const goals = new Map(Object.entries(mapped));
  const goalFor = async old => {
    if (!goals.has(old)) goals.set(old, (await store.one('goals', [eq('old_id', old)]))?.id ?? (await store.get('goals', old).catch(() => null))?.id ?? null);
    return goals.get(old);
  };
  const counts = {}, refused = [], unmapped = [];
  for (const [table, { columns, key, goal }] of Object.entries(TABLES)) {
    if (!tables[table]) continue;
    const n = counts[table] = { imported: 0, kept: 0, refused: 0 }, seen = new Set();
    for (const row of tables[table].slice().sort(oldest)) {
      const refuse = (id, code, message) => { n.refused++; if (refused.length < 100) refused.push({ table, id: id ?? null, code, message }); };
      const where = row && typeof row === 'object' ? key(row) : null, id = where ? where.map(w => w.value).join(' ') : row?.id;
      if (!where) { refuse(id, 'no_key', 'The row has no natural key.'); continue; }
      if (table === 'state' && STATE_SKIP(row.key)) { n.kept++; continue; }
      if (seen.has(id) || await store.one(table, where)) { n.kept++; continue; }
      seen.add(id);
      const next = Object.fromEntries(columns.filter(c => row[c] !== undefined && row[c] !== null).map(c => [c, row[c]]));
      if (goal && next.goal) {
        const mapped = await goalFor(next.goal);
        if (!mapped) unmapped.push({ table, id, goal: next.goal });
        next.goal = mapped;
      }
      if (input.dry_run) { n.imported++; continue; }
      try { await store.insert(table, next); n.imported++; }
      catch (e) { if (!(e instanceof SbError)) throw e; if (e.code === 'conflict') { n.kept++; n.imported += 0; } else refuse(id, e.code, e.message); }
    }
  }
  if (!input.dry_run && counts.handoff_events?.imported) await skipQueue(store, 'handoff_events'); // already folded into the handoffs that came with them
  const host = productId((tables.state ?? []).find(r => r?.key === 'host_product')?.value);
  const total = k => Object.values(counts).reduce((a, c) => a + c[k], 0);
  return {
    ...(input.dry_run ? { dry_run: true } : {}), tables: counts, imported: total('imported'), kept: total('kept'), refused,
    ...(unmapped.length ? { goals_unmapped: unmapped.slice(0, 100) } : {}), ...(tables.parts ? { retired: { parts: tables.parts.length } } : {}), ...(host ? { host_product: host } : {}),
  };
}
