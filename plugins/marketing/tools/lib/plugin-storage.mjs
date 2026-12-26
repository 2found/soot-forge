// The plugin storage client (contract plugin-storage v1), one source for every plugin that keeps tables.
// Written into a plugin by scripts/sync-plugin-storage.mjs, since an installed plugin has no sibling to import:
// change scripts/support/plugin_storage.mjs in the forge, never the copy.
//
// POST {SOOT_STORAGE_URL}/{table}/{op} with the per-call token. The level always comes from the token, so a plugin
// reads and writes only its own tables of the runtime that runs the call; neither value is ever tool input. `update`
// with a `where` list is a compare-and-set, and a `unique` column answers `conflict` on a repeat.

/** The host's page cap. */
export const PAGE = 500;
/** The host's limit on one `in` filter: 1 to 100 values. */
export const IN_MAX = 100;

/** An `in` over no values matches no row; the host refuses to be asked it, so the answer is given here. */
const matchesNothing = where => Array.isArray(where) && where.some(w => w?.op === 'in' && Array.isArray(w.values) && w.values.length === 0);
const slices = values => Array.from({ length: Math.ceil(values.length / IN_MAX) }, (_, i) => values.slice(i * IN_MAX, (i + 1) * IN_MAX));

/**
 * The client of one plugin. `fail(code, message)` throws the plugin's own error; the rest are the defaults of `query`
 * (`order`, `desc`) and `search` (`searchLimit`).
 */
export function storageClient({ fail, order: byDefault = 'created_at', desc: descByDefault = false, searchLimit = 20 }) {
  /** Helpers over a raw `call(table, op, body)`; tests wrap an in-memory store the same way. */
  function wrap(call) {
    const byTarget = target => (typeof target === 'string' ? { id: target } : { where: target });
    return {
      call,
      async query(table, where = [], { order = byDefault, desc = descByDefault, limit = PAGE } = {}) {
        if (matchesNothing(where)) return [];
        const big = where.findIndex(w => w.op === 'in' && w.values.length > IN_MAX);
        if (big < 0) return (await call(table, 'query', { where, order, desc, limit })).rows ?? [];
        // More values than one `in` takes: ask per slice, then order and cut the union here.
        const rows = [];
        for (const values of slices(where[big].values)) {
          const part = where.map((w, i) => (i === big ? { ...w, values } : w));
          rows.push(...((await call(table, 'query', { where: part, order, desc, limit })).rows ?? []));
        }
        const key = r => r?.[order] ?? '';
        return rows.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * (desc ? -1 : 1)).slice(0, limit);
      },
      async one(table, where) {
        if (matchesNothing(where)) return null;
        return (await call(table, 'query', { where, limit: 1 })).rows?.[0] ?? null;
      },
      async get(table, id) { return (await call(table, 'get', { id })).row ?? null; },
      async insert(table, row) { return (await call(table, 'insert', { row })).id; },
      async update(table, target, set) {
        if (matchesNothing(target)) return 0;
        return (await call(table, 'update', { ...byTarget(target), set })).affected ?? 0;
      },
      async remove(table, target) {
        if (matchesNothing(target)) return 0;
        return (await call(table, 'delete', byTarget(target))).affected ?? 0;
      },
      async search(table, query, where = [], limit = searchLimit) {
        if (matchesNothing(where)) return [];
        return (await call(table, 'search', { query, where, limit })).rows ?? [];
      },
    };
  }

  function storage(env, fetchImpl = fetch) {
    const url = env.SOOT_STORAGE_URL, token = env.SOOT_STORAGE_TOKEN;
    return wrap(async (table, op, body) => {
      if (!url || !token) fail('storage_unavailable', 'The host gave this call no plugin storage.');
      const res = await fetchImpl(`${url.replace(/\/+$/, '')}/${table}/${op}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) fail(out.code || (res.status === 409 ? 'conflict' : 'storage_failed'), out.error || `plugin storage answered ${res.status}`);
      return out;
    });
  }

  return { storage, wrap };
}

export const eq = (column, value) => ({ column, op: 'eq', value });
export const gt = (column, value) => ({ column, op: 'gt', value });
export const gte = (column, value) => ({ column, op: 'gte', value });
export const lte = (column, value) => ({ column, op: 'lte', value });
export const isNull = column => ({ column, op: 'is_null' });
export const inList = (column, values) => ({ column, op: 'in', values });

/** A small key/value row (a `state` table with a unique `key`). */
export async function getState(store, key) { return (await store.one('state', [eq('key', key)]))?.value ?? null; }
export async function setState(store, key, value) { await upsert(store, 'state', 'key', { key, value }); }
/** Update the row that holds this unique key, or insert it. */
export async function upsert(store, table, keyColumn, row) {
  const { [keyColumn]: key, ...set } = row, where = [eq(keyColumn, key)];
  if (await store.update(table, where, set) > 0) return;
  try { await store.insert(table, row); } catch (e) { if (e.code !== 'conflict') throw e; await store.update(table, where, set); }
}
