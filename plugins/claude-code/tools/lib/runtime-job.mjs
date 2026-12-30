// Reports a job to the Soot runtime's background-job API (POST/PATCH /v1/runtime/jobs, scopes jobs.write) so the app shows
// it in the chat that started it. The runtime only records what this plugin says; the plugin's own job folder stays the
// truth, and nothing here ever fails a job: every call answers `{error: <code>}` instead of throwing, and a runtime
// with no jobs API (no URL or token in the environment, a 404, a refused scope, a down server) is quiet.
// The token comes from the tool's own environment only; it is sent as a bearer header and never written to disk.
import { promises as fsp } from 'node:fs';
import { basename, join } from 'node:path';
import { iso, readJson, readResult, readLog, failureOf } from './jobs.mjs';

const TIMEOUT_MS = 3000;
const PROGRESS_MAX = 200;
const DETAIL_MAX = 300;
/** A finished job whose end the runtime never took (it was down) is tried again for this long. */
const END_RETRY_MS = 24 * 3600 * 1000;
const TRANSPORT = ['unreachable', 'timeout', 'no_runtime'];

/** The runtime's loopback address and this call's token, or null when this call has none. */
export function runtimeOf(env) {
  const url = String(env?.SOOT_RUNTIME_URL ?? '').trim().replace(/\/+$/, '');
  const token = String(env?.SOOT_RUNTIME_TOKEN ?? '').trim();
  return /^https?:\/\//.test(url) && token ? { url, token } : null;
}

/** One request: `{ok, status, data}` on an answer, `{ok: false, error}` when none came. Never throws. */
async function call(rt, method, path, body, timeoutMs = TIMEOUT_MS) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(`${rt.url}${path}`, {
      method, signal: ctl.signal,
      headers: { Authorization: `Bearer ${rt.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    let data = null;
    try { data = await res.json(); } catch { /* an old runtime answers a bare 404 */ }
    if (res.ok) return { ok: true, status: res.status, data };
    const code = typeof data?.code === 'string' && /^[a-z][a-z_]{0,39}$/.test(data.code) ? data.code : null;
    // A runtime without the route answers 404/405 with no code of ours.
    return { ok: false, status: res.status, error: code ?? (res.status === 404 || res.status === 405 ? 'not_supported' : `http_${res.status}`) };
  } catch (e) {
    return { ok: false, error: e?.name === 'AbortError' ? 'timeout' : 'unreachable' };
  } finally { clearTimeout(timer); }
}

const oneLine = (text, max) => {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  const chars = [...s];
  return chars.length > max ? `${chars.slice(0, max - 1).join('')}…` : s;
};

/** Writes a JSON file whole or not at all: a reader (inspect) never sees a half-written job.json. */
async function writeJson(path, value) {
  const tmp = `${path}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  await fsp.writeFile(tmp, JSON.stringify(value, null, 1) + '\n');
  await fsp.rename(tmp, path);
}

/**
 * Registers a job with the runtime, keyed by the job's id (the plugin's own `key` can repeat once a job ended, the id
 * never does), so a second call adopts the first. Returns `{runtime_job: {id, conversation_id}}` or `{error}`, and
 * remembers the answer in job.json. `null` when this call has no runtime token at all (nothing to report).
 */
export async function registerJob(env, dir, job, { progress } = {}) {
  const rt = runtimeOf(env);
  if (!rt) return null;
  const timeoutS = Math.min(86400, Math.max(60, Math.round((job.timeout_ms ?? 0) / 1000)));
  const body = { key: job.id, title: job.title, timeout_s: timeoutS, state: 'running', started_at: job.started_at };
  if (progress) body.progress = oneLine(progress, PROGRESS_MAX);
  const res = await call(rt, 'POST', '/v1/runtime/jobs', body);
  if (!res.ok) return { error: res.error };
  const id = res.data?.job?.id, conversation = res.data?.job?.conversation_id;
  if (typeof id !== 'string' || !id) return { error: 'bad_answer' };
  const runtimeJob = { id, conversation_id: typeof conversation === 'string' ? conversation : undefined };
  const fresh = await readJson(join(dir, 'job.json'));
  if (fresh) await writeJson(join(dir, 'job.json'), { ...fresh, runtime_job: runtimeJob }).catch(() => {});
  if (body.progress) await writeJson(join(dir, 'runtime-progress.json'), { text: body.progress }).catch(() => {});
  return { runtime_job: runtimeJob };
}

/** The `runtime_job` / `runtime_job_error` fields a tool answer carries for a registration result. */
export const answerFields = reg => !reg ? {} : reg.error ? { runtime_job_error: reg.error } : { runtime_job: reg.runtime_job };

/** Why a finished job ended, as the runtime's state and reason code (the reasons the plan names). */
export function endOf(j, result) {
  const { exit, state } = j;
  if (state === 'stopped') return { state: 'stopped', reason: 'stopped' };
  if (state === 'timed_out') return { state: 'timed_out', reason: 'timed_out' };
  if (exit?.runner_gone) return { state: 'failed', reason: 'runner_gone' };
  if (state === 'failed') return { state: 'failed', reason: 'exit_nonzero' };
  if (result.status === 'missing') return { state: 'failed', reason: 'no_result' };
  if (result.status === 'invalid') return { state: 'failed', reason: 'result_invalid' };
  if (result.value.ok === false) return { state: 'failed', reason: 'reported_failure' };
  return { state: 'done' };
}

/**
 * Brings the runtime's record of one job up to date: adopts a job the runtime has not seen (a job that was running
 * before this plugin knew the API, or one whose start could not reach it), reports progress when the session's last
 * words changed, and reports the end once. The end is guarded twice: runtime-end.json here, and the runtime's own
 * refusal of a second end (409 job_ended, which counts as done). Returns an error code, or null; never throws.
 */
export async function syncJob(env, j, now) {
  try {
    const rt = runtimeOf(env);
    if (!rt) return 'no_runtime';
    const { dir, job } = j;
    const running = j.state === 'running';
    if (!running) {
      if (await readJson(join(dir, 'runtime-end.json'))) return null;
      if (now - Date.parse(j.exit?.ended_at) > END_RETRY_MS) return null;
    }
    let runtimeJob = job.runtime_job;
    const last = running ? readLog(dir).last_text : undefined;
    if (!runtimeJob?.id) {
      const reg = await registerJob(env, dir, job, { progress: last });
      if (reg?.error) return reg.error;
      runtimeJob = reg.runtime_job;
    }
    const path = `/v1/runtime/jobs/${encodeURIComponent(runtimeJob.id)}`;
    if (running) {
      const text = oneLine(last, PROGRESS_MAX);
      const sent = (await readJson(join(dir, 'runtime-progress.json')))?.text ?? '';
      if (!text || text === sent) return null;
      const res = await call(rt, 'PATCH', path, { progress: text });
      if (!res.ok) return res.error === 'job_ended' ? null : res.error;
      await writeJson(join(dir, 'runtime-progress.json'), { text }).catch(() => {});
      return null;
    }
    const result = readResult(dir);
    const end = endOf(j, result);
    const body = { state: end.state };
    if (end.reason) body.reason = end.reason;
    // A stopped or timed-out job's state already says why; the detail is only for what the state cannot tell.
    const why = end.state === 'stopped' || end.state === 'timed_out' ? null : failureOf(j, result);
    if (why) body.detail = oneLine(why, DETAIL_MAX);
    // Relative to the plugin's state, never an absolute path of this machine: conversations are read by others too.
    if (end.state === 'done') body.result_ref = oneLine(`jobs/${basename(dir)}/result.json`, DETAIL_MAX);
    const res = await call(rt, 'PATCH', path, body);
    if (!res.ok && res.error !== 'job_ended') return res.error;
    await writeJson(join(dir, 'runtime-end.json'), { at: iso(now), state: end.state, already: res.ok ? undefined : true }).catch(() => {});
    return null;
  } catch { return 'failed'; }
}

/** Syncs jobs in turn and stops at the first transport failure, so a down runtime costs one wait, not one per job. */
export async function syncJobs(env, jobs, now) {
  if (!runtimeOf(env)) return;
  for (const j of jobs) if (TRANSPORT.includes(await syncJob(env, j, now))) return;
}
