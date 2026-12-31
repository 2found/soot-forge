// An in-memory plugin store over this plugin's declared tables, with the route semantics the tools rely on
// (contract plugin-storage v1): declared columns only, `where` as a condition list, `update` by id or by where
// (the compare-and-set on revision), `unique` → conflict (NULLs never collide), enum and required checks.
import { readFileSync } from 'node:fs';
import { wrap, SbError } from '../tools/lib/base.mjs';
import { run } from '../tools/sb.mjs';

const own = JSON.parse(readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8'));

/** `plugin` and `Refusal` let product-loop's tests run its own tables on the same store. */
export function fakeStore({ clock = () => Date.now(), plugin = own, Refusal = SbError } = {}) {
  const decl = Object.fromEntries(plugin.storage.tables.map(t => [t.name, t]));
  const data = Object.fromEntries(plugin.storage.tables.map(t => [t.name, []]));
  let seq = 0, tick = 0;
  const stamp = () => new Date(clock() + (tick++)).toISOString();
  const no = (code, msg) => { throw new Refusal(code, msg); };
  const cols = t => new Set(['id', 'created_at', 'updated_at', ...decl[t].columns.map(c => c.name)]);
  const checkCols = (t, row) => {
    for (const k of Object.keys(row)) if (!cols(t).has(k)) no('invalid', `${t} has no column ${k}`);
    for (const c of decl[t].columns) if (c.enum && row[c.name] != null && !c.enum.includes(row[c.name])) no('invalid', `${t}.${c.name} is one of ${c.enum}`);
  };
  const conds = (t, where = []) => { for (const c of where) if (!cols(t).has(c.column)) no('invalid', `${t} has no column ${c.column}`); return where; };
  const match = (row, list) => list.every(c => {
    const v = row[c.column] ?? null;
    switch (c.op) {
      case 'eq': return v === c.value;
      case 'gt': return v !== null && v > c.value;
      case 'gte': return v !== null && v >= c.value;
      case 'lte': return v !== null && v <= c.value;
      case 'in': return c.values.includes(v);
      case 'is_null': return v === null;
    }
    return no('invalid', `op ${c.op}`);
  });
  const unique = (t, row, self) => {
    for (const c of decl[t].columns.filter(c => c.unique)) {
      if (row[c.name] == null) continue;
      if (data[t].some(r => r !== self && r[c.name] === row[c.name])) no('conflict', `unique_violation ${t}.${c.name}`);
    }
  };
  const required = (t, row) => { for (const c of decl[t].columns.filter(c => c.required)) if (row[c.name] == null) no('invalid', `${t}.${c.name} is required`); };
  const copy = r => structuredClone(r);
  const calls = [];

  async function call(t, op, body = {}) {
    calls.push({ t, op });
    if (!decl[t]) no('table_not_found', t);
    switch (op) {
      case 'insert': {
        const row = body.row;
        checkCols(t, row); required(t, row); unique(t, row);
        const now = stamp();
        const full = { ...Object.fromEntries(decl[t].columns.map(c => [c.name, null])), ...copy(row), id: `r_${++seq}`, created_at: now, updated_at: now };
        data[t].push(full);
        return { id: full.id, affected: 1 };
      }
      case 'query': {
        let rows = data[t].filter(r => match(r, conds(t, body.where)));
        const order = body.order ?? 'created_at';
        rows = rows.slice().sort((a, b) => (a[order] ?? '') < (b[order] ?? '') ? -1 : (a[order] ?? '') > (b[order] ?? '') ? 1 : 0);
        if (body.desc) rows.reverse();
        return { rows: rows.slice(0, body.limit ?? 50).map(copy) };
      }
      case 'get': return { row: copy(data[t].find(r => r.id === body.id) ?? null) };
      case 'update': {
        checkCols(t, body.set);
        const hit = body.id ? data[t].filter(r => r.id === body.id) : data[t].filter(r => match(r, conds(t, body.where)));
        for (const r of hit) { unique(t, { ...r, ...body.set }, r); Object.assign(r, copy(body.set), { updated_at: stamp() }); }
        return { affected: hit.length };
      }
      case 'delete': {
        const keep = data[t].filter(r => (body.id ? r.id !== body.id : !match(r, conds(t, body.where)))), affected = data[t].length - keep.length;
        data[t].splice(0, data[t].length, ...keep);
        return { affected };
      }
    }
    return no('not_found', op);
  }
  return Object.assign(wrap(call), { data, calls });
}

/** A world: one store, a clock, and `tool(name, input, ctx)` that runs a tool the way the runtime would. */
export function world({ now = Date.parse('2026-12-21T02:00:00Z'), settings = {}, env = {}, fetchImpl, apiTimeoutMs } = {}) {
  const w = { now, env };
  const store = fakeStore({ clock: () => w.now });
  const args = Object.entries({ CYCLE_WEEKS: '${user_config.CYCLE_WEEKS}', MAX_ACTIVE_GOALS: '', OPS_WARN_RATIO: '', ...settings }).map(([k, v]) => `${k}=${v}`);
  w.store = store;
  w.tool = (name, input = {}, ctx = {}) => run(name, { soot: 'lead', ...ctx, input }, { args, env: w.env, store, now: w.now, fetchImpl, apiTimeoutMs });
  /** The error code a call fails with, or null. */
  w.code = async (...a) => { try { await w.tool(...a); return null; } catch (e) { if (e instanceof SbError) return e.code; throw e; } };
  return w;
}

export const PERSON = { approval: { id: 'AP-1' } };
export const team = id => ({ team_id: id, soot: `${id}-coordinator` });
export const page = { miniapp: { soot: 'lead', miniapp: 'overview', mode: 'view', teams: ['growth'] }, viewer: { kind: 'operator', id: 'owner' } };
