// The `soot` CLI. Two uses, both without a model: team-contract items (`data.read`, `data.insert`), read and written
// against this tool's own runtime with the per-call token the host grants for `needs.runtime` (SOOT_RUNTIME_URL +
// SOOT_RUNTIME_TOKEN, never the operator token, passes no --config); and the AI use per team, read from the workspace's
// own runtime when LOOP_SOOT_CONFIG names it (ai_use).
import { execFile } from 'node:child_process';
import { accessSync, constants, statSync } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';
import { short, skippedFor } from './base.mjs';

/** A runnable file. */
export const exe = f => { try { accessSync(f, constants.X_OK); return statSync(f).isFile(); } catch { return false; } };
/** LOOP_SOOT_BIN, else `soot` on PATH, else ~/.local/bin/soot. Null when none is runnable. */
export function findSoot(env) {
  if (env.LOOP_SOOT_BIN) return isAbsolute(env.LOOP_SOOT_BIN) && exe(env.LOOP_SOOT_BIN) ? env.LOOP_SOOT_BIN : null;
  for (const dir of String(env.PATH ?? '').split(delimiter).filter(Boolean)) if (exe(join(dir, 'soot'))) return join(dir, 'soot');
  return env.HOME && exe(join(env.HOME, '.local', 'bin', 'soot')) ? join(env.HOME, '.local', 'bin', 'soot') : null;
}

/** One `soot … --json` call: {ok, json, why}. `why` is the CLI's own error line (it never prints the token). */
export const cli = (bin, call, args) => new Promise(resolve => {
  execFile(bin, [...args, '--json'], { timeout: 30_000, maxBuffer: 16 * 1024 * 1024, env: { PATH: process.env.PATH, HOME: process.env.HOME, SOOT_RUNTIME_URL: call.url, SOOT_RUNTIME_TOKEN: call.token } }, (err, stdout, stderr) => {
    const why = short(String(stderr ?? '') || (err ? err.message : ''), 200);
    try { resolve({ ok: !err, json: JSON.parse(stdout), why }); } catch { resolve({ ok: false, json: null, why }); }
  });
});

/** {bin, call} when the runtime gave this call a token and a `soot` binary exists, else {skip}: the quiet skipped shape. */
export function runtimeOf(env, reason_code) {
  const call = { url: env.SOOT_RUNTIME_URL, token: env.SOOT_RUNTIME_TOKEN };
  if (!call.url || !call.token) return { skip: { ok: true, skipped: true, reason_code, reason: 'no_runtime_token', notify: false, wake: false } };
  const bin = findSoot(env);
  if (!bin) return { skip: { ok: true, skipped: true, reason_code, reason: 'no_soot', notify: false, wake: false } };
  return { bin, call };
}

const ITEM = /^[a-z][a-z0-9_-]{0,47}$/;
/** A team as an address: `<team>`, or `<team>@<machine>` for one on another machine of the owner. */
export const TEAM = /^[a-z0-9][a-z0-9_-]{0,47}(@[a-z0-9][a-z0-9_-]{0,62})?$/;
const rowsOf = json => (Array.isArray(json) ? json : json?.rows ?? json?.items ?? json?.data ?? []);

/** Rows of a team-contract item: `soot data query --team <t> --item <i> [--filter json] [--limit n]`. {rows} or {error}. */
export async function dataQuery({ bin, call }, team, item, { filter, limit = 50 } = {}) {
  if (!TEAM.test(team) || !ITEM.test(item)) return { error: 'bad_item' };
  const r = await cli(bin, call, ['data', 'query', '--team', team, '--item', item, ...(filter ? ['--filter', JSON.stringify(filter)] : []), '--limit', String(limit)]);
  if (!r.ok || !r.json) return { error: r.why || 'data_query_failed' };
  const rows = rowsOf(r.json);
  return Array.isArray(rows) ? { rows } : { error: 'bad_answer' };
}

/** One row into another team's queue: `soot data insert --team <t> --queue <q> --row json`. {ok} or {error}. */
export async function dataInsert({ bin, call }, team, queue, row) {
  if (!TEAM.test(team) || !ITEM.test(queue)) return { error: 'bad_item' };
  const r = await cli(bin, call, ['data', 'insert', '--team', team, '--queue', queue, '--row', JSON.stringify(row)]);
  return r.ok ? { ok: true } : { error: r.why || r.json?.code || 'data_insert_failed' };
}

/** The team that owns the handoffs, the topics and their event queues: `BUSINESS_TEAM`, else the team of the run. */
export const businessTeam = env => [env.BUSINESS_TEAM, env.SOOT_TEAM].find(t => TEAM.test(String(t ?? ''))) ?? 'business';

const num = v => (Number.isFinite(v) ? v : 0);
/**
 * AI use per team over the last 7 days, for the weekly money review: [{t: team, k: tokens in thousands, pct: share of the
 * team's budget used}], most first. Null when LOOP_SOOT_CONFIG is unset or that runtime cannot be read.
 */
export async function teamUse(env) {
  const bin = findSoot(env), config = env.LOOP_SOOT_CONFIG;
  if (!bin || !config || !isAbsolute(config)) return null;
  const out = await new Promise(resolve => execFile(bin, ['teams', 'health', '--json', '--config', config], { timeout: 15_000, maxBuffer: 16 * 1024 * 1024, env: { PATH: process.env.PATH, HOME: process.env.HOME } },
    (err, stdout) => { try { resolve(err ? null : JSON.parse(stdout)); } catch { resolve(null); } }));
  // A remote team runs and spends on its own server: its tokens are not this runtime's to count.
  const rows = (Array.isArray(out?.teams) ? out.teams : []).filter(h => h && !h.remote && h.team)
    .map(h => ({ t: short(h.team, 32), k: Math.round((Array.isArray(h.tokens?.last_7_days) ? h.tokens.last_7_days : []).reduce((n, d) => n + num(d), 0) / 1000), ...(num(h.tokens?.percent) ? { pct: h.tokens.percent } : {}) }))
    .filter(r => r.k > 0).sort((a, b) => b.k - a.k).slice(0, 8);
  return rows.length ? rows : null;
}

/** ai_use: teamUse as a tool, for the weekly money review. */
export async function ai_use(_input, { env }) {
  const teams = await teamUse(env);
  return teams ? { teams } : skippedFor('LOOP_SOOT_CONFIG');
}
