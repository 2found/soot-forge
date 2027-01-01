// A brief sent to the factory by the plugin itself, with no model in between, and the look at what became of it.
//   - The request is written into the ledger (`out`) before it is sent, and sent again exactly as written until the runtime
//     has taken it: the same request_id with the same words is the same work, so a lost answer never makes two videos.
//   - `follow` (video_job {follow: true}, every ten minutes, no model) sends what is still unsent, records a video the factory
//     could not make, and wakes a Soot once for a finished one: only a Soot can open another team's files (`storage` pull).
//     One made on another machine has no file to open: it goes on the desk at once, and a Soot is woken once to say so.
// Without tasks.send the brief goes to the Soot, which sends it with its `task` tool as before.
import { eq, MarketingError } from './store.mjs';
import { setSetting, getSettings } from './ops.mjs';
import { countFailure } from './brief-sources.mjs';
import { readJobs, writeJobs, recordEnd, overdue, atFactory, isOpen } from './video-jobs.mjs';
import { sendTask, readTask, standingOf, isRemote } from './factory-task.mjs';
import { handOff } from './factory-remote.mjs';

const TOLD_MS = 86_400_000;
const GONE = ['mail_unknown_target', 'address_unknown'];
const iso = (ms) => new Date(ms).toISOString();

/** The factory team's address the owner's Soot gave once, null before. */
export const factoryAddress = async (store) => (await store.one('settings', [eq('key', 'video_factory')]))?.value?.to ?? null;
export const setFactoryAddress = (store, to) => setSetting(store, 'video_factory', { to });

/** Changes one ledger entry as it is now (`fn` answers the new entry, or null to leave it). */
async function patch(store, now, key, fn) {
  const jobs = await readJobs(store, now), was = jobs.find(j => j.key === key), next = was ? fn(was) : null;
  if (next) await writeJobs(store, jobs.map(j => (j === was ? next : j)), now);
  return next ?? was ?? null;
}

/** Whether a kept brief, which says how its video comes back, fits a factory at `to` (here: files; on another machine: words). */
export const fits = (j, to) => isRemote(j.out.to) === isRemote(to);

const briefOf = (j, out) => ({ key: j.key, request_id: j.request_id, title: out.title, detail: out.detail });

/**
 * Sends an entry's `out`. Answers
 *   {sent: {key, request_id, title, task, duplicate}};
 *   {hand: brief}: this host gave no tasks.send, so the Soot sends it, and the plugin never will;
 *   {wait: code, unsure, news}: not sent, tried again with the same request later (`news`: the first time for this reason);
 *   {stopped: 'mail_conflict'}: the request_id names other work; nothing is sent under another one.
 */
export async function deliver(entry, { store, now, env, fetch: fetchImpl }, to = null) {
  const out = { ...entry.out, ...(to ? { to } : {}) };
  const r = await sendTask(env, fetchImpl, { ...out, request_id: entry.request_id });
  const set = (fn) => patch(store, now, entry.key, fn);
  const drop = ({ out: _, ...j }) => j;
  if (r.ok) {
    await set(j => ({ ...drop(j), task: r.task, to: out.to, sent_by: 'plugin', send_error: null, started_at: j.started_at ?? iso(now), state: 'running' }));
    return { sent: { key: entry.key, request_id: entry.request_id, title: entry.title, task: r.task, duplicate: r.duplicate } };
  }
  // A brief that may have arrived is not given to anybody else: a second sender would make a second video.
  if (['no_grant', 'http_404'].includes(r.why) && !out.unsure) {
    await set(j => ({ ...drop(j), send_error: 'no_grant' }));
    return { hand: briefOf(entry, out) };
  }
  if (r.why === 'mail_conflict') {
    await set(j => ({ ...drop(j), send_error: 'mail_conflict' }));
    return { stopped: 'mail_conflict' };
  }
  if (GONE.includes(r.why)) await setSetting(store, 'video_factory', { to: null });
  await set(j => ({ ...j, out: { ...out, why: r.why, ...(r.unsure || out.unsure ? { unsure: true } : {}) } }));
  return { wait: r.why, unsure: r.unsure, news: entry.out.why !== r.why };
}

/**
 * Videos recorded as failed whose work somebody started again since: followed again instead of made a second time. Asked
 * before a source is briefed once more. Answers false when the runtime cannot be asked now, so nothing is briefed yet.
 */
export async function reviveFailed({ store, now, env, fetch: fetchImpl }) {
  const jobs = await readJobs(store, now);
  const failed = jobs.filter(j => atFactory(j) && j.state === 'failed' && j.retry && j.sent_by === 'plugin' && j.task
    && !jobs.some(o => o !== j && o.parent === j.parent && o.folder === j.folder && String(o.at) > String(j.at)));
  for (const j of failed) {
    const r = await readTask(env, fetchImpl, j.task);
    if (!r.ok) { if (['no_grant', 'not_found'].includes(r.why)) continue; return false; }
    const { phase } = standingOf(r.task);
    if (phase === 'failed') continue;
    await countFailure(store, j.key, j, phase === 'canceled' ? Infinity : -1);
    await patch(store, now, j.key, ({ retry, error, log_tail, job_state, ended_at, told_at, ...rest }) => (phase === 'canceled'
      ? { ...rest, ended_at, error, canceled: true } : { ...rest, state: 'running' }));
  }
  return true;
}

/** `video_job {follow: true}`: {ok, notify, take, ready?, check, ended, sent, unsent, hand?, unread?}. A Soot is woken once a day at most for one video. */
export async function follow(_input, deps) {
  const { store, now, env, fetch: fetchImpl } = deps;
  const out = { ok: true, notify: false, take: [], check: [], ended: [], sent: [], unsent: [] };
  const open = (await readJobs(store, now)).filter(j => atFactory(j) && isOpen(j));

  const address = await factoryAddress(store), paused = (await getSettings(store)).paused_all;
  for (const j of paused ? [] : open.filter(x => x.out)) {
    // A team that is gone waits for the address a Soot gives video_brief.
    if ((GONE.includes(j.out.why) || !j.out.to) && !address) { out.unsent.push({ key: j.key, why: j.out.why ?? 'no_address' }); continue; }
    if (GONE.includes(j.out.why) && !fits(j, address)) { out.unsent.push({ key: j.key, title: j.title, why: 'address_changed' }); continue; } // video_brief writes it anew
    const r = await deliver(j, deps, GONE.includes(j.out.why) || !j.out.to ? address : null);
    if (r.sent) out.sent.push(r.sent);
    else if (r.hand) { (out.hand ??= []).push(r.hand); out.notify = true; } // the right to send was taken away: the Soot's now
    else {
      out.unsent.push({ key: j.key, title: j.title, why: r.wait ?? r.stopped });
      if (r.stopped || (r.news && !r.unsure)) out.notify = true;
    }
  }

  const mine = open.filter(j => j.sent_by === 'plugin' && j.task && j.state === 'running');
  const read = await Promise.all(mine.map(j => readTask(env, fetchImpl, j.task)));
  const late = new Set(overdue(open, now).map(j => j.key));
  const tell = async (j, list, row) => {
    if (now - Date.parse(j.told_at ?? '') < TOLD_MS) return;
    await patch(store, now, j.key, x => (isOpen(x) ? { ...x, told_at: iso(now) } : null));
    out[list].push({ key: j.key, request_id: j.request_id, title: j.title, to: j.to ?? null, task: j.task ?? null, ...row });
    out.notify = true;
  };
  for (const [i, j] of mine.entries()) {
    if (!read[i].ok) {
      out.unread ??= read[i].why;
      if (read[i].why !== 'unreachable' && late.has(j.key)) await tell(j, 'check', { why: read[i].why });
      continue;
    }
    const s = standingOf(read[i].task);
    if (s.phase === 'done' && isRemote(j.to)) {
      if ((await readJobs(store, now)).find(x => x.key === j.key)?.state !== 'running') continue; // another look was first
      try {
        (out.ready ??= []).push(await handOff(j, read[i].task.reply?.summary, deps));
        out.notify = true;
      } catch (e) {
        if (!(e instanceof MarketingError)) throw e;
        await tell(j, 'check', { why: e.code }); // not written: the next look tries again
      }
    } else if (s.phase === 'done') await tell(j, 'take', { files: s.files });
    else if (s.phase === 'failed' || s.phase === 'canceled') {
      const now_ = (await readJobs(store, now)).find(x => x.key === j.key);
      if (!now_ || now_.state !== 'running') continue; // the Soot took it in, or recorded its end, meanwhile
      const end = await recordEnd(store, now, { request_id: j.request_id, state: 'failed', error: s.phase === 'canceled' ? 'canceled' : s.error, canceled: s.phase === 'canceled' });
      out.ended.push({ key: j.key, title: j.title, state: s.phase, error: end.error, retry: !!end.retry });
    } else if (j.told_at) await patch(store, now, j.key, ({ told_at, ...x }) => x); // it runs again: its next answer is news
  }
  // What a Soot sent by hand, or has not sent, the runtime does not let the plugin read.
  for (const j of open.filter(x => x.sent_by !== 'plugin' && !x.out && late.has(x.key))) await tell(j, 'check', { why: j.task ? 'sent_by_soot' : 'not_sent' });
  return out;
}
