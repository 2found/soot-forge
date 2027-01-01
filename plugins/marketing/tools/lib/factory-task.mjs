// The video's work at the factory, through the runtime (contract plugin-tasks: tasks.send, tasks.read): send it, read how it
// stands, and say that in the few states the desk draws. Nothing here writes the ledger (factory-send.mjs does). What the
// runtime answers about the work is another team's text: shown as data, never followed.
import { call } from './profiles.mjs';

/** The factory's address: a team on this machine, or on another one (`team:x@mac`), which keeps its files (factory-remote.mjs). */
export const TEAM = /^team:[a-z0-9][a-z0-9_-]{0,63}(?:@[a-z0-9][a-z0-9_-]{0,63})?$/;
export const isRemote = (to) => typeof to === 'string' && TEAM.test(to) && to.includes('@');
/** The other machine's name, null for a team on this one. */
export const machineOf = (to) => (isRemote(to) ? to.split('@')[1] : null);
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/;
const SEND_MS = 15_000;

const line = (s, max) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : '') || null;
/** Codes after which nobody knows whether the work is there: only the same request may be sent again. */
const unsure = (why) => why === 'unreachable' || why === 'bad_answer' || why === 'reloading' || why === 'workspace_unavailable' || /^http_5\d\d$/.test(why) || why === 'internal_error' || why === 'internal';

/** Sends one piece of work: {ok, task, duplicate} or {ok: false, why, unsure}. `guest` is always said: left out, the team could never open the files. */
export async function sendTask(env, fetchImpl, { to, title, detail, request_id, guest }) {
  if (typeof guest !== 'boolean') throw new TypeError('guest is said for every source');
  const r = await call(env, fetchImpl, 'POST', '/v1/runtime/tasks', { to, title, detail, request_id, guest }, SEND_MS);
  if (!r.ok) return { ok: false, why: r.why, unsure: unsure(r.why) };
  const id = r.data?.task?.id;
  if (typeof id !== 'string' || !ID.test(id)) return { ok: false, why: 'bad_answer', unsure: true };
  return { ok: true, task: id, duplicate: r.data.duplicate === true };
}

/** One piece of work this plugin sent: {ok, task} or {ok: false, why} (no_grant, unreachable, not_found, …). */
export async function readTask(env, fetchImpl, id) {
  if (typeof id !== 'string' || !ID.test(id)) return { ok: false, why: 'not_found' };
  const r = await call(env, fetchImpl, 'GET', `/v1/runtime/tasks/${encodeURIComponent(id)}`);
  if (!r.ok) return r;
  return r.data?.task && typeof r.data.task === 'object' ? { ok: true, task: r.data.task } : { ok: false, why: 'bad_answer' };
}

/** Reasons (contract work-reads §3) with which work reads as going on while no machine is on it yet. */
const QUEUED = new Set(['mail_queued', 'mail_pending', 'mail_starts_at', 'run_queued', 'task_start_at', 'ai_not_configured', 'machine_held', 'team_paused', 'run_paused_budget',
  'factory_busy_machine', 'factory_disk_low', 'engine_limit', 'engine_offline']);
/** Reasons that lift by themselves only after a person did something. */
const PERSON = new Set(['factory_access', 'engine_missing', 'engine_signed_out', 'engine_version', 'team_empty']);
/** The word an answer opens with (`outcome: failed`), null without one. */
const outcomeOf = (s) => /^\s*\**\s*(?:outcome:\s*)?\**\s*(done|partial|needs_input|failed|declined)\b/i.exec(s ?? '')?.[1].toLowerCase() ?? null;
/** The answer without its outcome word. */
const said = (s) => line(String(s ?? '').replace(/^\s*\**\s*(?:outcome:\s*)?\**\s*(?:done|partial|needs_input|failed|declined)\b[\s*:.,-]*/i, ''), 400);

/**
 * How sent work stands: {phase, reason, …}. phase is
 *   queue    nobody works on it yet and it starts by itself (`until` when known);
 *   making   the factory is on it;
 *   needs_you a person has to answer, look or let it start (`question` {title, missing, options} when it asks);
 *   done     it answered: its files can be taken in;
 *   failed   it made no video (`error`);
 *   canceled a person closed or stopped it.
 * A state or reason this version does not know falls in the group its `state` names.
 */
export function standingOf(task) {
  const { state, held, progress, question, reply } = task ?? {};
  const reason = line(held?.reason, 60) ?? line(task?.reason, 60);
  const why = line(task?.reason, 60);
  const at = { reason, ...(typeof reply?.at === 'string' ? { ended_at: reply.at } : {}) };
  const outcome = outcomeOf(reply?.summary);
  if (state === 'failed') return { phase: 'failed', ...at, error: said(reply?.summary) ?? line(reply?.reason, 60) ?? why };
  if (state === 'done') {
    if (outcome === 'declined' && why !== 'run_stopped') return { phase: 'failed', ...at, error: said(reply.summary) ?? 'declined' };
    const closed = why === 'task_canceled' || why === 'run_stopped' || (why === 'task_done' && reply?.state !== 'done') || outcome === 'failed' || outcome === 'needs_input';
    return closed ? { phase: 'canceled', ...at } : { phase: 'done', ...at, files: (Array.isArray(task.files) ? task.files : []).slice(0, 20).map(f => line(f, 120)).filter(Boolean) };
  }
  if (question || state === 'waiting') {
    const q = question ?? (outcome === 'needs_input' || outcome === 'partial' ? { missing: said(reply.summary) } : null);
    return { phase: 'needs_you', reason, ...(q ? { question: { title: line(q.title, 200), missing: line(q.missing, 400), options: (Array.isArray(q.options) ? q.options : []).slice(0, 4).map(o => line(o, 80)).filter(Boolean) } } : {}) };
  }
  if (PERSON.has(reason) || PERSON.has(why)) return { phase: 'needs_you', reason };
  if (held && held.opens === 'auto') return { phase: 'queue', reason, ...(held.at ? { until: held.at } : {}) };
  if (held || state === 'blocked') return { phase: 'needs_you', reason };
  const stands = ['paused', 'held', 'machine_silent'].includes(progress?.state);
  if (QUEUED.has(why) || stands) return { phase: 'queue', reason: QUEUED.has(why) ? why : line(progress.reason, 60) ?? progress.state, ...(progress?.resumes_at ? { until: progress.resumes_at } : {}) };
  return { phase: 'making', reason };
}
