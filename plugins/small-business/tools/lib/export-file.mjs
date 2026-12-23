// The old tables and goals out of a `soot export` folder: its workspace.json, put by the operator at one fixed place.
// Rows there are the store's own: system columns start with `_` and a json column is text. The rest of the file (other
// plugins' tables, tasks) is never answered or kept.
import { readFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { fail } from './base.mjs';

export const EXPORT_FILE = 'soot-import/workspace.json';
const OLD_LEVEL = 'plugin:company-loop';
const parsed = v => { if (typeof v !== 'string') return v ?? null; try { return v ? JSON.parse(v) : null; } catch { return null; } };

/** {tables, goals, checkins} of a parsed workspace.json, in the shapes goals_import and history_import take. */
export function fromExport(doc) {
  const tables = {};
  for (const { catalog, rows } of doc?.tables ?? []) {
    if (catalog?.scope !== OLD_LEVEL) continue;
    const columns = parsed(catalog.columns) ?? [], json = new Set(columns.filter(c => c.type === 'json').map(c => c.name));
    tables[catalog.name] = (rows ?? []).map(row => Object.fromEntries(Object.entries(row).map(([k, v]) => [k.replace(/^_/, ''), json.has(k) ? parsed(v) : v])));
  }
  const goals = (doc?.goals ?? []).map(g => ({ ...g, metric: parsed(g.metric), guardrails: parsed(g.guardrails) ?? [], last_checkin: parsed(g.last_checkin), start: g.start ?? g.start_date, end: g.end ?? g.end_date }));
  return { tables, goals, checkins: doc?.checkins ?? [] };
}

export async function readExport(env) {
  if (!env.HOME || !isAbsolute(env.HOME)) fail('unavailable', 'HOME is not granted to this plugin, so the export cannot be found.');
  let doc;
  try { doc = JSON.parse(await readFile(join(env.HOME, EXPORT_FILE), 'utf8')); }
  catch (e) { fail('not_found', e?.code === 'ENOENT' ? `Put workspace.json of a \`soot export\` folder at ~/${EXPORT_FILE} on the machine of this Nest.` : `~/${EXPORT_FILE} cannot be read as an export.`); }
  const out = fromExport(doc);
  if (!Object.keys(out.tables).length && !out.goals.length) fail('not_found', `~/${EXPORT_FILE} holds no company-loop table and no goal. Make it before Soot is updated and before company-loop is removed.`);
  return out;
}
