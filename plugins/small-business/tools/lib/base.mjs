// Shared helpers of the small-business tools: errors, the plugin-storage client (contract plugin-storage v1),
// the plugin settings as the runtime passes them (`KEY=value` arguments from ${user_config.KEY}), who is
// calling (from the host-set ToolContext, never from model input), and dates.

export class SbError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
export const fail = (code, message) => { throw new SbError(code, message); };

/** An optional setting that is not set: nothing to do, said quietly (the runtime reads it as `skipped`). */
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

export function wrap(call) {
  return {
    call,
    async query(table, where = [], { order = 'created_at', desc = false, limit = 500 } = {}) {
      return (await call(table, 'query', { where, order, desc, limit })).rows ?? [];
    },
    async one(table, where) { return (await call(table, 'query', { where, limit: 1 })).rows?.[0] ?? null; },
    async get(table, id) { return (await call(table, 'get', { id })).row ?? null; },
    async insert(table, row) { return (await call(table, 'insert', { row })).id; },
    async update(table, target, set) {
      const body = typeof target === 'string' ? { id: target, set } : { where: target, set };
      return (await call(table, 'update', body)).affected ?? 0;
    },
  };
}

export const eq = (column, value) => ({ column, op: 'eq', value });
export const gt = (column, value) => ({ column, op: 'gt', value });
export const gte = (column, value) => ({ column, op: 'gte', value });
export const isNull = column => ({ column, op: 'is_null' });
export const inList = (column, values) => ({ column, op: 'in', values });

/** A small key/value row (`state` table). */
export async function getState(store, key) { return (await store.one('state', [eq('key', key)]))?.value ?? null; }
export async function setState(store, key, value) {
  if (await store.update('state', [eq('key', key)], { value }) === 0) {
    try { await store.insert('state', { key, value }); } catch (e) { if (e.code !== 'conflict') throw e; await store.update('state', [eq('key', key)], { value }); }
  }
}

// ---------- settings ----------
// The runtime fills ${user_config.KEY} in the tool's arguments; a key with no value and no default stays as
// written, or is empty. Either means "not set" and the documented default applies.
const unset = v => v === undefined || v === null || String(v).trim() === '' || String(v).includes('${user_config.');
export const DEFAULTS = Object.freeze({ cycle_weeks: 6, max_per_project: 3, max_per_team: 3, ops_warn_ratio: 0.3, approve_team_goals: 'person', loop_team: '', scoreboard_url: '', north_star: '', support_queue_url: '' });

export function settingsOf(args = []) {
  const raw = {};
  for (const a of args) { const i = String(a).indexOf('='); if (i > 0) raw[a.slice(0, i)] = a.slice(i + 1); }
  const num = (key, def, lo, hi, whole = true) => {
    if (unset(raw[key])) return def;
    const n = Number(raw[key]);
    if (!Number.isFinite(n)) return def;
    const v = Math.min(hi, Math.max(lo, n));
    return whole ? Math.round(v) : v;
  };
  // A cap of 0 is the default, as in the workspace goals config it replaces.
  const cap = key => num(key, 3, 0, 20) || 3;
  const text = key => (unset(raw[key]) ? '' : String(raw[key]).trim());
  return {
    cycle_weeks: num('CYCLE_WEEKS', DEFAULTS.cycle_weeks, 1, 26),
    max_per_project: cap('MAX_PER_PROJECT'),
    max_per_team: cap('MAX_PER_TEAM'),
    ops_warn_ratio: num('OPS_WARN_RATIO', DEFAULTS.ops_warn_ratio, 0, 1, false),
    approve_team_goals: raw.APPROVE_TEAM_GOALS === 'lead' ? 'lead' : 'person',
    loop_team: text('LOOP_TEAM'),
    scoreboard_url: text('SCOREBOARD_URL'), north_star: text('NORTH_STAR'), support_queue_url: text('SUPPORT_QUEUE_URL'),
  };
}

// ---------- the caller ----------
// Only the host sets these fields. `approval` is present on a call that runs because a person approved it;
// `miniapp` with an operator viewer is the person acting on the page. `team_id` is the run's team; a run with
// no team ("", "standalone", "auto") is a workspace-level caller: the person's Lead.
const NO_TEAM = new Set(['', 'standalone', 'auto']);
export function callerOf(ctx = {}) {
  const given = String(ctx.team_id ?? '');
  const onPage = !!(ctx.miniapp ?? ctx.page) && ctx.viewer?.kind === 'operator';
  const person = !!ctx.approval?.id || onPage;
  const team = NO_TEAM.has(given) ? null : given;
  return { person, onPage, team, soot: String(ctx.soot ?? ''), by: person ? 'person' : (String(ctx.soot ?? '') || 'soot') };
}

// ---------- days ----------
const DAY = 86_400_000;
export const iso = ms => new Date(ms).toISOString();
export const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const validDate = s => DATE.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
export const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
/** The Asia/Ho_Chi_Minh day of a timestamp: the business's calendar for the scoreboard window. */
export const ictDay = ms => new Date(ms + 7 * 3_600_000).toISOString().slice(0, 10);
/** The Monday of the ISO week containing the day. */
export const mondayOf = day => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
/** The last complete Monday..Sunday week before `now`. */
export const lastFullWeek = now => { const from = addDays(mondayOf(ictDay(now)), -7); return { from, to: addDays(from, 6) }; };
export const lastSevenDays = now => { const to = addDays(ictDay(now), -1); return { from: addDays(to, -6), to }; };

export const short = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
/** Like short, but keeps line breaks (a card's why is shown as lines). */
export const cut = (s, n) => { const t = String(s ?? '').replace(/[^\S\n]+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
/** Lower case without Vietnamese marks, to compare two phrases. */
export const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
export const bytes = s => Buffer.byteLength(String(s ?? ''), 'utf8');
export const runes = s => [...String(s ?? '')].length;

// ---------- addresses ----------
const HTTPS = /^https:\/\/[^/\s]+/, LOCAL = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/;
/** A key travels only over https (plain http only to this machine). Returns a URL or null. */
export function safeUrl(raw) {
  const s = String(raw ?? '').trim();
  if (!s || !(HTTPS.test(s) || LOCAL.test(s))) return null;
  try { return new URL(s); } catch { return null; }
}

/**
 * One GET with a key: {out} or {error: {code: unreachable|forbidden|failed|bad, host, message}}; never throws for the other
 * side's failures. `why` words each failure in one plain Vietnamese line.
 */
export async function getJson(deps, url, headers, why) {
  const host = url.host;
  let res;
  try { res = await deps.fetch(url.toString(), { method: 'GET', headers: { Accept: 'application/json', ...headers }, signal: AbortSignal.timeout(deps.apiTimeoutMs ?? 10_000), redirect: 'error' }); }
  catch { return { error: { code: 'unreachable', host, message: why.unreachable(host) } }; }
  if (res.status === 401 || res.status === 403) return { error: { code: 'forbidden', host, message: why.forbidden(host) } };
  if (!res.ok) return { error: { code: res.status >= 500 ? 'unreachable' : 'failed', host, message: (res.status >= 500 ? why.unreachable : why.failed)(host, res.status) } };
  const out = await res.json().catch(() => null);
  return out && typeof out === 'object' ? { out } : { error: { code: 'bad', host, message: why.bad(host) } };
}
