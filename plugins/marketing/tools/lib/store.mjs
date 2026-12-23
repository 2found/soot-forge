// Plugin storage client (contract plugin-storage v1): POST {SOOT_STORAGE_URL}/{table}/{op}
// with the per-call token. `update` with a `where` list is the compare-and-set
// the claim relies on; a `unique` column answers 409 on a repeat.

export class MarketingError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
export const fail = (code, message) => { throw new MarketingError(code, message); };
/** Post states being posted, posted or unconfirmed: the words may not change. */
export const IN_FLIGHT = ['publishing', 'published', 'unpublishing', 'uncertain'];

/** Where a person enters a key; Nest opens it from this link. */
export const SETUP_LINK = 'nest://settings/setup';
/** An optional credential a sub-op needs and the host did not give: a decided answer, never a crash. */
export const needsCredential = (key, why) => {
  const message = `${why} Mở Kho khóa để nhập ${key} (${SETUP_LINK}).`;
  return { ok: false, reason_code: 'needs_credential', key, message, link: SETUP_LINK, error: { code: 'needs_credential', message } };
};
/** An optional credential that is not set: the tool has nothing to do and says so quietly. */
export const skippedFor = key => ({ ok: true, skipped: true, reason_code: 'optional_credential', key, notify: false, wake: false });

export function storage(env, fetchImpl = fetch) {
  const url = env.SOOT_STORAGE_URL, token = env.SOOT_STORAGE_TOKEN;
  const call = async (table, op, body) => {
    if (!url || !token) fail('storage_unavailable', 'The host gave this call no plugin storage.');
    const res = await fetchImpl(`${url.replace(/\/+$/, '')}/${table}/${op}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) fail(out.code || 'storage_failed', out.error || `plugin storage answered ${res.status}`);
    return out;
  };
  return wrap(call);
}

/** Helpers over a raw `call(table, op, body)`; tests wrap an in-memory store the same way. */
export function wrap(call) {
  return {
    call,
    async query(table, where = [], { order = 'created_at', desc = true, limit = 500 } = {}) {
      if (matchesNothing(where)) return [];
      const big = where.findIndex(w => w.op === 'in' && w.values.length > IN_MAX);
      if (big < 0) return (await call(table, 'query', { where, order, desc, limit })).rows ?? [];
      // The host takes at most IN_MAX values in one `in`: ask per slice, then order and cut the union here.
      const rows = [];
      for (const part of slices(where[big].values)) {
        const w = where.map((x, i) => (i === big ? { ...x, values: part } : x));
        rows.push(...((await call(table, 'query', { where: w, order, desc, limit })).rows ?? []));
      }
      const key = r => r?.[order] ?? '';
      return rows.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * (desc ? -1 : 1)).slice(0, limit);
    },
    async one(table, where) {
      if (matchesNothing(where)) return null;
      return (await call(table, 'query', { where, limit: 1 })).rows?.[0] ?? null;
    },
    async insert(table, row) { return (await call(table, 'insert', { row })).id; },
    async update(table, target, set) {
      if (typeof target !== 'string' && matchesNothing(target)) return 0;
      const body = typeof target === 'string' ? { id: target, set } : { where: target, set };
      return (await call(table, 'update', body)).affected ?? 0;
    },
    async remove(table, target) {
      if (typeof target !== 'string' && matchesNothing(target)) return 0;
      return (await call(table, 'delete', typeof target === 'string' ? { id: target } : { where: target })).affected ?? 0;
    },
    async search(table, query, where = [], limit = 50) { return (await call(table, 'search', { query, where, limit })).rows ?? []; },
  };
}

/** The host's limit on one `in` filter: 1 to 100 values. */
export const IN_MAX = 100;
/** An `in` over no values matches no row; the host refuses to be asked it, so the answer is given here. */
const matchesNothing = where => Array.isArray(where) && where.some(w => w?.op === 'in' && Array.isArray(w.values) && w.values.length === 0);
const slices = values => Array.from({ length: Math.ceil(values.length / IN_MAX) }, (_, i) => values.slice(i * IN_MAX, (i + 1) * IN_MAX));

export const eq = (column, value) => ({ column, op: 'eq', value });
export const gte = (column, value) => ({ column, op: 'gte', value });
export const lte = (column, value) => ({ column, op: 'lte', value });
export const isNull = column => ({ column, op: 'is_null' });
export const inList = (column, values) => ({ column, op: 'in', values });
