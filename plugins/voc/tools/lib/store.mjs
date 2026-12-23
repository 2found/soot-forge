// The two runtime services the ledger tools use: this plugin's own tables (contract plugin-storage v1, per-call
// SOOT_STORAGE_URL/TOKEN) and, for the one-time import only, the plugin's folder in the team's Files (runtime scope
// files.write, per-call SOOT_RUNTIME_URL/TOKEN). Neither address nor token is ever tool input.
import { fail } from './rules.mjs';

export function storage(env, fetchImpl = fetch) {
  const url = env.SOOT_STORAGE_URL, token = env.SOOT_STORAGE_TOKEN;
  const call = async (table, op, body) => {
    if (!url || !token) fail('storage_unavailable', 'The host gave this call no plugin storage.');
    const res = await fetchImpl(`${url.replace(/\/+$/, '')}/${table}/${op}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) fail(out.code || (res.status === 409 ? 'conflict' : 'storage_failed'), out.error || `plugin storage answered ${res.status}`);
    return out;
  };
  return wrap(call);
}

export function wrap(call) {
  return {
    call,
    async query(table, where = [], { order = 'day', desc = false, limit = 500 } = {}) {
      return (await call(table, 'query', { where, order, desc, limit })).rows ?? [];
    },
    async one(table, where) { return (await call(table, 'query', { where, limit: 1 })).rows?.[0] ?? null; },
    async insert(table, row) { return (await call(table, 'insert', { row })).id; },
    async update(table, id, set) { return (await call(table, 'update', { id, set })).affected ?? 0; },
  };
}

export const eq = (column, value) => ({ column, op: 'eq', value });
export const gte = (column, value) => ({ column, op: 'gte', value });
export const lte = (column, value) => ({ column, op: 'lte', value });

function runtimeFiles(env) {
  const base = env.SOOT_RUNTIME_URL, token = env.SOOT_RUNTIME_TOKEN;
  if (!base || !String(token ?? '').startsWith('srt_')) {
    fail('runtime_token_required', 'Reading the import file needs the runtime scope files.write, which this call was not given: pass the rows inline instead (rows, as operator/ledger-export --stdout prints them).');
  }
  return { url: path => `${base.replace(/\/+$/, '')}/v1/runtime/files?path=${encodeURIComponent(path)}`, auth: `Bearer ${token}` };
}

/** Read one file of this plugin's folder in the calling team's Files (else the calling Soot's): `voc/<path>`. */
export async function readPluginFile(env, path, fetchImpl = fetch) {
  const f = runtimeFiles(env);
  const res = await fetchImpl(f.url(path), { method: 'GET', headers: { Authorization: f.auth } });
  if (res.status === 404) fail('not_found', `No file voc/${path} in the Files of this call (a schedule of one Soot reads that Soot's own Files, soot:<id>; a call inside a team reads the team's). Run operator/ledger-export first (--to names the level).`);
  if (!res.ok) fail('files_failed', `runtime files answered ${res.status}`);
  return res.text();
}

/** Replace one file of this plugin's folder (the import empties its file so no contact stays in the Files). */
export async function writePluginFile(env, path, body, fetchImpl = fetch) {
  const f = runtimeFiles(env);
  const res = await fetchImpl(f.url(path), { method: 'PUT', headers: { Authorization: f.auth, 'Content-Type': 'application/json' }, body });
  return res.ok;
}
