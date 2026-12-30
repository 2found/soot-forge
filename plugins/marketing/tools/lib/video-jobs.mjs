// The ledger of videos being made (settings.video_jobs), whoever makes them.
//   - The factory (Xưởng), the usual way: video_brief writes the entry (waiting: briefed, not sent), video_job {key, task}
//     records the task the brief was sent as (running), marketing_video_import how it ended. A brief the plugin sends itself
//     (factory-send.mjs) carries `out`, the exact request, until the runtime has taken it, then `sent_by: "plugin"`: that task it
//     can read. One the Soot sent by hand is another sender's work to the runtime, so the desk only links to it.
//   - The claude-code plugin, on a machine that has it. The marketing plugin cannot read claude-code's own job folders (they are that plugin's private state), so the daily
// chain video_brief → claude-code_start → marketing_video_job records a start, and the watch chain
// claude-code_watch {emit: "job"} → marketing_video_import records how it ended. The desk's Nội dung reads it.
import { createHash } from 'node:crypto';
import { fail, eq } from './store.mjs';
import { setSetting } from './ops.mjs';
import { countFailure } from './brief-sources.mjs';

const DAY = 86_400_000;
/** A job that ended is kept this long (the claude-code plugin deletes its folder after 14 days too). */
const KEEP_MS = 14 * DAY;
/** A busy answer is news until the next fire briefs again; after this it is dropped. */
const WAIT_MS = 2 * DAY;
/** A running job whose end never came (12 hours is the longest claude-code timeout) is dropped after this. */
const STALE_MS = 3 * DAY;
const MAX_JOBS = 40;
const KEY = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/;
/** Work sent to another team may wait for a person: its entry, which also keeps its source from being briefed again, stays this long. */
const FACTORY_MS = 30 * DAY;
/** The factory answers within a day as a rule; older work is worth one look at its task. */
const OVERDUE_MS = DAY;
export const JOB_STATES = ['running', 'waiting', 'done', 'failed'];
/** Who makes a video. An entry with no maker is claude-code's. */
export const MAKERS = ['factory', 'claude-code'];
export const atFactory = (j) => j?.maker === 'factory';
export const isOpen = (j) => j.state === 'running' || (atFactory(j) && j.state === 'waiting');

/** video_brief's request id for a key: what the session writes into its result, so an import finds its job. */
export const requestIdOf = (key) => `vb-${createHash('sha256').update(key).digest('hex').slice(0, 12)}`;

const CONV = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
/** The runtime's record of the job, as claude-code_start answered it ({id, conversation_id}); null when it gave none. */
const runtimeJobOf = (v) => (v && typeof v === 'object' && typeof v.id === 'string' && ID.test(v.id) ? { id: v.id, ...(typeof v.conversation_id === 'string' && CONV.test(v.conversation_id) ? { conversation_id: v.conversation_id } : {}) } : null);

const line = (s, max) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : null) || null;
const iso = (ms) => new Date(ms).toISOString();

export async function readJobs(store, now) {
  const v = (await store.one('settings', [eq('key', 'video_jobs')]))?.value;
  return Array.isArray(v?.jobs) ? v.jobs.filter(j => j && typeof j.key === 'string' && JOB_STATES.includes(j.state) && kept(j, now)) : [];
}
/** Whether the ledger still holds an entry. Asked on a read too: with no job written since, one whose end was lost read as running for good. */
const kept = (j, now) => now - Date.parse(j.state === 'running' ? j.started_at ?? j.at ?? '' : j.ended_at ?? j.at ?? '') < (atFactory(j) && isOpen(j) ? FACTORY_MS : j.state === 'running' ? STALE_MS : j.state === 'waiting' ? WAIT_MS : KEEP_MS);

/** Writes the ledger: one entry per key (a waiting key started later is that start), ended ones kept KEEP_MS, a busy
 *  answer WAIT_MS, a running one until its end is recorded or, when that end is lost (no watch schedule, the job folder
 *  gone), STALE_MS after it started; newest first. */
export async function writeJobs(store, jobs, now) {
  const keep = jobs.filter(j => kept(j, now))
    .sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, MAX_JOBS);
  await setSetting(store, 'video_jobs', { jobs: keep });
  return keep;
}

/** `<parent>|<video channel folder>` of every video somebody is making: what a brief must not take again. */
export const openSources = async (store, now) => new Set((await readJobs(store, now)).filter(j => isOpen(j) && j.parent && j.folder).map(j => `${j.parent}|${j.folder}`));

/** A brief for the factory, written down when it is made: what the import needs once the files are back. */
export async function noteBrief(store, now, entry) {
  const jobs = await readJobs(store, now);
  await writeJobs(store, [{ ...entry, maker: 'factory', state: 'waiting', at: iso(now) }, ...jobs.filter(j => j.key !== entry.key)], now);
}

/** The factory's entry of a request id, newest first; null when that video is not the factory's. */
export const factoryJob = async (store, now, request_id) => (await readJobs(store, now)).find(j => atFactory(j) && j.request_id === request_id) ?? null;

/** What the brief's memo (`<product>/<folder>` slots) says of a key: {product, parent, folder}, nulls when it is not there. */
async function briefOf(store, key) {
  const memo = (await store.one('settings', [eq('key', 'video_brief')]))?.value ?? {};
  const [slot, v] = Object.entries(memo.last ?? {}).find(([, v]) => v?.key === key) ?? [];
  return slot ? { product: slot.split('/')[0], parent: v.parent ?? null, folder: slot.split('/')[1] } : { product: null, parent: null, folder: null };
}

/** The factory's side of video_job: the task a brief was sent as, or why it was not sent (the brief is then free again). */
async function sentToFactory(input, { store, now }, jobs) {
  const was = jobs.find(j => j.key === input.key);
  if (!was) fail('not_found', `Không có đề bài nào mang key ${input.key}: gọi video_brief trước.`);
  if (!atFactory(was)) fail('made_elsewhere', `${input.key} đang do plugin claude-code dựng; không gửi xưởng nữa.`);
  const others = jobs.filter(j => j !== was);
  if (was.sent_by === 'plugin') {
    if (input.task === was.task) return { ok: true, state: was.state, key: was.key, task: was.task, notify: false };
    fail('invalid_request', 'Plugin đã tự gửi việc này cho xưởng: đừng gửi thêm lần nữa.');
  }
  if (was.out && (was.out.unsure || input.task !== undefined)) fail('invalid_request', 'Plugin đang tự gửi việc này và sẽ gửi lại đúng đề bài đó: đừng gửi tay.');
  if (input.task === undefined) {
    if (!isOpen(was) || was.task) fail('invalid_request', 'Việc này đã gửi rồi: lỗi của xưởng ghi bằng video_import {request_id, error}.');
    const freed = await freeBrief(store, was.key, was);
    const { out, ...rest } = was;
    await writeJobs(store, [{ ...rest, state: 'failed', ended_at: iso(now), error: line(input.error, 300) ?? 'not sent' }, ...others], now);
    return { ok: true, state: 'failed', key: was.key, freed, notify: false };
  }
  if (typeof input.task !== 'string' || !ID.test(input.task)) fail('invalid_request', 'task is the id of the task that task op send answered.');
  const entry = { ...was, task: input.task, sent_by: 'soot', send_error: null, started_at: was.started_at ?? iso(now), state: isOpen(was) ? 'running' : was.state };
  await writeJobs(store, [entry, ...others], now);
  return { ok: true, state: entry.state, key: was.key, task: entry.task, notify: false };
}

/** Videos with the factory for over a day and not taken in: what the check wakes a Soot for. */
export const overdue = (jobs, now) => jobs.filter(j => atFactory(j) && isOpen(j) && now - Date.parse(j.started_at ?? j.at) > OVERDUE_MS)
  .map(j => ({ key: j.key, request_id: j.request_id, title: j.title, task: j.task ?? null, sent: !!j.task, hours: Math.round((now - Date.parse(j.started_at ?? j.at)) / 3_600_000) }));

/**
 * `video_job`. For the factory: {key, task} after the brief was sent, {key, error} when it could not be, {overdue: true}
 * for the daily check. For claude-code (tool only, chained after claude-code_start): records the start's answer. A started or already running
 * job is `running` with its id, log and start time. A busy machine (`waiting: "busy"`) started nothing: the entry is
 * `waiting`, and the brief's slot and source are freed so the next fire briefs that account again instead of losing
 * the day.
 */
export async function video_job(input, { store, now }) {
  if (input.overdue === true) { const late = overdue(await readJobs(store, now), now); return { ok: true, notify: late.length > 0, jobs: late }; }
  const key = input.key;
  if (typeof key !== 'string' || !KEY.test(key)) fail('invalid_request', 'key is the key video_brief answered.');
  if (input.task !== undefined || input.error !== undefined) return sentToFactory(input, { store, now }, await readJobs(store, now));
  const title = line(input.title, 120) ?? key;
  const jobs = await readJobs(store, now);
  const others = jobs.filter(j => j.key !== key), held = jobs.find(j => j.key === key);
  if (atFactory(held) && isOpen(held)) fail('made_elsewhere', `Xưởng đang giữ video ${key}: dừng phiên claude-code này, đừng dựng hai lần.`);
  const from = await briefOf(store, key), product = held?.product ?? from.product;
  if (input.waiting === 'busy' && input.started !== true) {
    const running = (Array.isArray(input.running) ? input.running : []).slice(0, 4).map(r => ({ id: line(r?.id, 100), key: line(r?.key, 64), title: line(r?.title, 120), minutes: Number.isFinite(r?.minutes) ? r.minutes : null }));
    const freed = await freeBrief(store, key);
    await writeJobs(store, [{ key, title, product, state: 'waiting', at: iso(now), running, request_id: requestIdOf(key) }, ...others], now);
    return { ok: true, state: 'waiting', key, freed, notify: false };
  }
  if (input.started !== true && input.already !== true) fail('invalid_request', 'video_job takes claude-code_start\'s answer: {started, id, key, title, log, result_path}, {already: true, …} or {waiting: "busy", …}.');
  if (typeof input.id !== 'string' || !ID.test(input.id)) fail('invalid_request', 'id is the job id claude-code_start answered.');
  const was = jobs.find(j => j.key === key && j.id === input.id);
  // The runtime's job (what Nest shows in the chat that started it) is the start's own answer; a start without one (no
  // grant, an old runtime) keeps what an earlier answer for the same job held, and `runtime_job_error` says why none came.
  const runtime_job = runtimeJobOf(input.runtime_job) ?? was?.runtime_job ?? null;
  const entry = { ...(from.parent ? { parent: from.parent, folder: from.folder } : {}), ...(was ?? {}), id: input.id, key, title, product, state: was?.state === 'done' || was?.state === 'failed' ? was.state : 'running',
    at: was?.at ?? iso(now), started_at: was?.started_at ?? iso(now), log: line(input.log, 1024), request_id: requestIdOf(key),
    ...(runtime_job ? { runtime_job } : {}), ...(!runtime_job && line(input.runtime_job_error, 40) ? { runtime_job_error: line(input.runtime_job_error, 40) } : {}) };
  await writeJobs(store, [entry, ...others], now);
  return { ok: true, state: entry.state, id: entry.id, key, notify: false };
}

/** Frees the brief that made `key` (its slot, while it is still the newest there, and its source), so the next fire briefs
 *  again. `own` is the job itself, whose source is freed also when its slot has gone on. True when something was freed. */
async function freeBrief(store, key, own = null) {
  const memo = (await store.one('settings', [eq('key', 'video_brief')]))?.value;
  const hit = Object.entries(memo?.last ?? {}).find(([, v]) => v?.key === key);
  const source = own?.parent && own?.folder ? `${own.parent}|${own.folder}` : hit ? `${hit[1].parent}|${hit[0].split('/')[1]}` : null;
  if (!hit && !(source && memo?.parents?.[source])) return false;
  const last = { ...(memo.last ?? {}) };
  if (hit) delete last[hit[0]];
  const parents = Object.fromEntries(Object.entries(memo.parents ?? {}).filter(([k]) => k !== source));
  await setSetting(store, 'video_brief', { ...memo, last, parents });
  return true;
}

/**
 * How a job ended, from video_import: `job` is claude-code_watch's job view (emit "job"), else the entry is found by the
 * result's request_id (emit "result"). Done carries the drafts it made; failed the reason and the session's last words
 * (the log tail: a running job's log cannot be read from here). Returns the entry, or null when nothing matched and
 * there is no job to record. `canceled`: a person closed the work, so its source is not tried again.
 */
export async function recordEnd(store, now, { job, request_id, state, error, posts, canceled = false }) {
  const jobs = await readJobs(store, now);
  const key = typeof job?.key === 'string' && KEY.test(job.key) ? job.key : null;
  const i = jobs.findIndex(j => (job?.id && j.id === job.id) || (key && j.key === key && j.state !== 'done' && j.state !== 'failed') || (request_id && j.request_id === request_id && (j.state === 'running' || atFactory(j))));
  if (i < 0 && !key) return null;
  const was = i >= 0 ? jobs[i] : { key, title: line(job?.title, 120) ?? key, product: (await briefOf(store, key)).product, at: iso(now), request_id: requestIdOf(key) };
  // Told twice (the ten-minute look, then the Soot): the same end, counted once.
  if (state === 'failed' && was.state === 'failed' && atFactory(was)) return was;
  const entry = { ...was, ...(typeof job?.id === 'string' && ID.test(job.id) ? { id: job.id } : {}), state, ended_at: iso(now),
    ...(state === 'failed' ? { error: line(error, 300) ?? 'failed', log_tail: line(job?.last_text, 400), job_state: line(job?.state, 16) } : { error: null, log_tail: null }),
    ...(posts?.length ? { posts: posts.slice(0, 4) } : {}), ...(canceled ? { canceled: true } : {}) };
  delete entry.out;
  // One retry: the first failure frees the brief so the next fire makes the video again; the second leaves its source alone.
  if (state === 'failed' && was.key) {
    const f = await countFailure(store, was.key, was, canceled ? Infinity : 1);
    if (f?.retry) { await freeBrief(store, was.key, was); entry.retry = true; } else if (f) entry.gave_up = true;
  }
  await writeJobs(store, [entry, ...jobs.filter((_, n) => n !== i)], now);
  return entry;
}

/**
 * What the ledger alone says of who makes a video: the factory's task to open, why a brief is not sent yet (`send_error`),
 * and `unread`, why how it goes is not shown. jobs-view.mjs reads the work the plugin sent and lays it over this.
 */
export const makerOf = (j) => (atFactory(j) ? { maker: 'factory', task_id: j.task ?? null, ...(j.canceled ? { canceled: true } : {}),
  ...(j.state === 'waiting' ? { sending: !!j.out, send_error: j.out?.why ?? j.send_error ?? null } : {}),
  ...(j.state === 'running' && j.sent_by !== 'plugin' ? { unread: 'sent_by_soot' } : {}) } : { maker: 'claude-code' });

/** The desk's section of videos being made: the ledger for a product (or all), newest first, with the minutes a running job has run. */
export function jobsView(jobs, { now, product = null }) {
  const mine = jobs.filter(j => !product || !j.product || j.product === product);
  if (!mine.length) return null;
  const counts = Object.fromEntries(JOB_STATES.map(s => [s, mine.filter(j => j.state === s).length]));
  const rows = mine.slice(0, 8).map(j => ({
    id: j.id ?? null, key: j.key, title: j.title, product: j.product ?? null, ...makerOf(j), state: j.state, at: j.at, started_at: j.started_at ?? null, ended_at: j.ended_at ?? null,
    minutes: j.state === 'running' && j.started_at ? Math.max(0, Math.round((now - Date.parse(j.started_at)) / 60000)) : null,
    conversation_id: j.runtime_job?.conversation_id ?? null, error: j.error ?? null, log_tail: j.log_tail ?? null, posts: j.posts ?? [], running: j.running ?? [],
  }));
  return { counts, rows };
}
