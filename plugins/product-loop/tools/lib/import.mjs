// history_import: the one-time move of the builds that small-business started before the builds had a plugin of their own.
// It reads workspace.json of a `soot export` folder, put by the operator at one fixed place, and takes three things from the
// level plugin:small-business: the `builds` rows; a handoff built on this same machine (it has a repo) as the build it
// is; and the topics reported in the last 48 hours. A build already here is kept, so a repeat changes nothing. The rest of the
// file (other tables, other plugins) is never answered or kept.
import { readFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { LoopError, eq, fail, getState, setState } from './base.mjs';
import { HOLDING } from './launch.mjs';
import { REPORTED } from './topics.mjs';

export const EXPORT_FILE = 'soot-import/workspace.json';
const LEVEL = 'plugin:small-business';
const COLUMNS = ['handoff', 'product', 'title', 'repo', 'requirement_path', 'team_id', 'ticket', 'state', 'command', 'note', 'detail', 'url', 'released_at', 'pushed', 'pushed_detail', 'asked', 'checkout'];
const parsed = v => { if (typeof v !== 'string') return v ?? null; try { return v ? JSON.parse(v) : null; } catch { return null; } };

/** {builds, handoffs, opportunities, state} of a parsed workspace.json: system columns lose their `_`, a json column is parsed. */
export function fromExport(doc) {
  const out = { builds: [], handoffs: [], opportunities: [], state: [] };
  for (const { catalog, rows } of doc?.tables ?? []) {
    if (catalog?.scope !== LEVEL || !Object.hasOwn(out, catalog.name)) continue;
    const json = new Set((parsed(catalog.columns) ?? []).filter(c => c.type === 'json').map(c => c.name));
    out[catalog.name] = (rows ?? []).map(row => Object.fromEntries(Object.entries(row).map(([k, v]) => [k.replace(/^_/, ''), json.has(k) ? parsed(v) : v])));
  }
  return out;
}

export async function history_import(input, { store, env }) {
  if (!env.HOME || !isAbsolute(env.HOME)) fail('unavailable', 'HOME is not granted to this plugin, so the export cannot be found.');
  let doc;
  try { doc = JSON.parse(await readFile(join(env.HOME, EXPORT_FILE), 'utf8')); }
  catch (e) { fail('not_found', e?.code === 'ENOENT' ? `Put workspace.json of a \`soot export\` folder at ~/${EXPORT_FILE} on this machine.` : `~/${EXPORT_FILE} cannot be read as an export.`); }
  const old = fromExport(doc), titles = new Map(old.opportunities.map(o => [o.ref, o.title]));
  // A handoff with a repo was built where it was decided. Its last state is told again as an event (`pushed` empty).
  const local = old.handoffs.filter(h => h.repo && [...HOLDING, 'queued', 'task'].includes(h.state)).map(({ opportunity, ...h }) => ({ ...h, handoff: opportunity, title: titles.get(opportunity) ?? null, pushed: null, pushed_detail: null }));
  const rows = [...old.builds, ...local].sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')));
  const told = old.state.find(r => r.key === REPORTED)?.value;
  if (!rows.length && !told) fail('not_found', `~/${EXPORT_FILE} holds no build of small-business.`);
  const refused = [];
  let imported = 0, kept = 0;
  const seen = new Set();
  for (const row of rows) {
    if (typeof row.handoff !== 'string' || !row.handoff) { refused.push({ id: row.id ?? null, code: 'no_key' }); continue; }
    if (seen.has(row.handoff) || await store.one('builds', [eq('handoff', row.handoff)])) { kept++; continue; }
    seen.add(row.handoff);
    if (input.dry_run) { imported++; continue; }
    try { await store.insert('builds', Object.fromEntries(COLUMNS.filter(c => row[c] !== undefined && row[c] !== null).map(c => [c, row[c]]))); imported++; }
    catch (e) { if (!(e instanceof LoopError)) throw e; if (e.code === 'conflict') kept++; else refused.push({ id: row.handoff, code: e.code }); }
  }
  if (told && !input.dry_run) await setState(store, REPORTED, { ...told, ...(await getState(store, REPORTED)) });
  return { ...(input.dry_run ? { dry_run: true } : {}), imported, kept, refused };
}
