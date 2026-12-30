// The videos being made on the desk's Hôm nay. One the plugin sent to the factory is read with tasks.read each time the desk
// is (factory-task.mjs): `phase` says where it stands. One a Soot sent by hand the runtime does not let the plugin read: its
// row is the ledger's, and `unread` says why, as it does when the grant is missing or the read fails. For the claude-code plugin's, the ledger (video-jobs.mjs, the plugin's own record) read together
// with the runtime's record of each job (`GET /v1/runtime/jobs/{id}`, scope jobs.read), which knows the chat that started it
// and the step it is on. The ledger is the truth for what a job made; the runtime only adds `conversation_id`, `step` and
// a state that is fresher than the ledger's. A runtime that is down, an old one or a missing grant leaves the ledger row
// as it is and marks the answer `partial` (with the first reason), so the desk never loses a job because a read failed.
import { readJobs, jobsView, makerOf } from './video-jobs.mjs';
import { call } from './profiles.mjs';
import { readTask, standingOf } from './factory-task.mjs';

const DAY = 86_400_000;
const MAX_ROWS = 8;
/** An ended job shows on Hôm nay for a day; a failed one stays a blocker for two. */
const ENDED_SHOWN_MS = DAY;
const FAILED_BLOCKS_MS = 2 * DAY;
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/;
/** The runtime's states folded to the three the desk draws. */
const FOLD = { running: 'running', waiting: 'running', stale: 'running', done: 'done', failed: 'failed', timed_out: 'failed', stopped: 'failed' };

const one = (s, max) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : '') || null;
const ms = (iso) => { const t = Date.parse(iso ?? ''); return Number.isFinite(t) ? t : null; };

/** The runtime's view of one job: `{ok, job}` or `{ok: false, why}` (no_grant, unreachable or the runtime's code). */
async function readOne(env, fetchImpl, id) {
  if (!ID.test(id)) return { ok: false, why: 'bad_id' };
  const r = await call(env, fetchImpl, 'GET', `/v1/runtime/jobs/${encodeURIComponent(id)}`);
  if (!r.ok) return r;
  const job = r.data?.job ?? r.data;
  return job && typeof job === 'object' ? { ok: true, job } : { ok: false, why: 'bad_answer' };
}

/** Whether how a job goes is read from the runtime as work the plugin sent. */
const readable = (j) => j.maker === 'factory' && j.sent_by === 'plugin' && j.task && j.state === 'running';

/** What the runtime says of work the plugin sent, laid over the ledger's row; a read that failed says why. */
function overlay(row, rt) {
  if (!rt) return row;
  if (!rt.ok) return { ...row, unread: rt.why };
  const s = standingOf(rt.task);
  const over = { ...row, phase: s.phase, reason: s.reason, source: 'runtime', ...(s.until ? { until: s.until } : {}), ...(s.question ? { question: s.question } : {}) };
  // Not in the ledger yet (video_job {follow} writes it within ten minutes): the desk already says so.
  if (s.phase === 'failed' || s.phase === 'canceled') return { ...over, state: 'failed', ended_at: s.ended_at ?? row.ended_at ?? rt.task.updated_at ?? null, error: s.error ?? null, ...(s.phase === 'canceled' ? { canceled: true } : {}) };
  return over;
}

/** The step a runtime job is on: its newest step line, else its progress text. */
const stepOf = (job) => one([...(Array.isArray(job.steps) ? job.steps : [])].reverse().find(s => one(s?.text, 200))?.text ?? job.progress, 200);

/** One desk row from a ledger entry and, when it was read, the runtime's job. */
function rowOf(j, rt, now) {
  const runtime = rt?.ok ? rt.job : null;
  const state = runtime ? FOLD[runtime.state] ?? j.state : j.state;
  const started = ms(runtime?.started_at) ?? ms(j.started_at) ?? ms(j.at);
  const ended = ms(runtime?.ended_at) ?? ms(j.ended_at);
  const live = state === 'running' || state === 'waiting';
  return {
    key: j.key, title: j.title, product: j.product ?? null, ...makerOf(j), state, runtime_state: runtime?.state ?? null,
    conversation_id: runtime?.conversation_id ?? j.runtime_job?.conversation_id ?? null,
    step: runtime ? stepOf(runtime) : null,
    started_at: j.started_at ?? runtime?.started_at ?? null, ended_at: runtime?.ended_at ?? j.ended_at ?? null,
    minutes: started != null && (live || ended != null) ? Math.max(0, Math.round(((live ? now : ended) - started) / 60000)) : null,
    // How long a job the runtime calls stale has said nothing: the desk's "Không thấy tin · N phút".
    ...(runtime?.state === 'stale' && ms(runtime.updated_at) != null ? { quiet_minutes: Math.max(0, Math.round((now - ms(runtime.updated_at)) / 60000)) } : {}),
    reason: one(runtime?.reason, 40), error: one(runtime?.detail, 300) ?? j.error ?? null,
    posts: j.posts ?? [], source: runtime ? 'runtime' : 'ledger',
  };
}

/**
 * The jobs block of Hôm nay: {rows, partial, why?} or null when the plugin has no job to show. Running ones first, then the
 * ended of the last day; at most MAX_ROWS. Each running row with a runtime job is read once, all at the same time.
 */
export async function jobsOf({ store, env, fetch: fetchImpl, now, product = null }) {
  const ledger = (await readJobs(store, now).catch(() => [])).filter(j => !product || !j.product || j.product === product);
  const shown = ledger.filter(j => j.state === 'running' || j.state === 'waiting' || now - (ms(j.ended_at) ?? ms(j.at) ?? 0) < Math.max(ENDED_SHOWN_MS, FAILED_BLOCKS_MS));
  if (!shown.length) return null;
  const order = { running: 0, waiting: 1, failed: 2, done: 3 };
  const picked = shown.sort((a, b) => order[a.state] - order[b.state] || String(b.at).localeCompare(String(a.at))).slice(0, MAX_ROWS);
  const work = await Promise.all(picked.map(j => (readable(j) ? readTask(env, fetchImpl, j.task) : null)));
  const read = await Promise.all(picked.map(j => (j.runtime_job?.id && (j.state === 'running' || j.state === 'failed') ? readOne(env, fetchImpl, j.runtime_job.id) : null)));
  const rows = picked.map((j, i) => overlay(rowOf(j, read[i], now), work[i]));
  const failed = read.find(r => r && !r.ok);
  // A runtime that cannot be asked is not a failure of the job: the row stays as the ledger has it.
  return { rows: rows.filter(r => (r.state !== 'done' && !r.canceled) || now - (ms(r.ended_at) ?? 0) < ENDED_SHOWN_MS), partial: !!failed, ...(failed ? { why: failed.why } : {}) };
}

/** A failed job is a blocker for two days: what Hôm nay's list of "needs you" shows, with the chat that holds the log. */
export function jobBlockers(jobs, now) {
  return (jobs?.rows ?? []).filter(r => r.state === 'failed' && !r.canceled && now - (ms(r.ended_at) ?? now) < FAILED_BLOCKS_MS).map(r => ({
    id: `job_failed:${r.key}`, kind: 'job_failed', tone: 'err', product: r.product, at: r.ended_at, title_code: 'job_failed', title_args: { title: r.title },
    meta_code: 'job_failed_why', meta_args: { reason: r.reason ?? null, error: r.error ?? null },
    do: { label_code: 'open_job', ...(r.conversation_id ? { conversation_id: r.conversation_id } : {}), ...(r.task_id ? { task_id: r.task_id } : {}) },
  }));
}

/** Hôm nay with its jobs first: `jobs` right after the day, a failed job at the head of the blockers, `partial` when a read failed. */
export async function withJobs(view, W, input, deps) {
  const jobs = await jobsOf({ store: deps.store, env: deps.env, fetch: deps.fetch, now: W.now, product: input.product ?? null });
  const { view: name, now, day, blockers, ...rest } = view;
  return { view: name, now, day, jobs, blockers: [...jobBlockers(jobs, W.now), ...blockers], ...rest, ...(jobs?.partial ? { partial: true } : {}) };
}

/**
 * Nội dung's videos being made: the ledger's view (jobsView) with what the runtime knows of each running job laid over
 * it, the same way as Hôm nay, so the two tabs never disagree on a job that went quiet. A read that fails keeps the row.
 */
export async function contentJobs(deps, now, product = null) {
  const ledger = await readJobs(deps.store, now);
  const view = jobsView(ledger, { now, product });
  if (!view) return view;
  const mine = ledger.filter(j => !product || !j.product || j.product === product);
  const rows = await Promise.all(view.rows.map(async (r, i) => {
    const j = mine[i];
    if (j && readable(j)) return overlay(r, await readTask(deps.env, deps.fetch, j.task));
    if (r.state !== 'running' || !j?.runtime_job?.id) return r;
    const rt = await readOne(deps.env, deps.fetch, j.runtime_job.id);
    if (!rt.ok) return r;
    const { state, runtime_state, step, minutes, quiet_minutes, conversation_id } = rowOf(j, rt, now);
    return { ...r, state, runtime_state, step, minutes, conversation_id, ...(quiet_minutes != null ? { quiet_minutes } : {}) };
  }));
  return { ...view, rows };
}
