// @ts-check
// The background jobs that make videos, as the desk draws them: a row in Đang làm (Hôm nay and Nội dung), a job that
// stopped as a blocker, and the block's own states (loading, could not read, none). Nothing here knows a product or a
// channel. A video the factory makes opens the task it was sent as (nest://task/<id>); a claude-code one its own
// conversation (nest://conversation/<id>), where the log is.
// `u` is the desk's small parts (h, ic, btn, row, sq, pm, tag, notice, skRow, soot): this file builds, app.js wires.
import * as T from './text.js';

/** Why a job stopped, in a person's words, by the runtime's reason code. */
const REASON = {
  timed_out: 'Quá thời gian cho phép một lần dựng.',
  stopped: 'Phiên bị dừng trước khi xong.',
  failed: 'Phiên báo lỗi.',
  no_grant: 'Chưa đọc được phiên này.',
};
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/;

/** Open a job's session: its own chat in Nest, where the log and the question to the person are. */
export const openJob = (/** @type {any} */ u, /** @type {any} */ id) => { if (typeof id === 'string' && SAFE_ID.test(id)) u.soot.open(`nest://conversation/${encodeURIComponent(id)}`); };

/** Open the task a video was sent to the factory as. */
export const openTask = (/** @type {any} */ u, /** @type {any} */ id) => { if (typeof id === 'string' && SAFE_ID.test(id)) u.soot.open(`nest://task/${encodeURIComponent(id)}`); };
/** Open where a video is being made: its task, else its session. */
export const openMaker = (/** @type {any} */ u, /** @type {any} */ j) => (j?.task_id ? openTask(u, j.task_id) : openJob(u, j?.conversation_id));
/** Why the factory's step is not on the desk. */
export const UNREAD = 'Chưa xem được từng bước ở đây: Soot chưa cho plugin đọc việc đã gửi.';

/** The words of a failed-job blocker (kind job_failed): a title, what the runtime said, and the one press. Null for any other blocker. */
export function blockerText(/** @type {any} */ b) {
  if (b?.title_code !== 'job_failed') return null;
  const why = b.meta_args?.error || REASON[b.meta_args?.reason] || REASON.failed;
  return { tone: 'err', icon: 'clapper', title: `Video dựng lỗi: ${T.plainTitle(b.title_args?.title) || ''}`.trim(), meta: why, label: b.do?.task_id ? 'Mở việc' : 'Mở phiên', conversation_id: b.do?.conversation_id ?? null };
}

/** One running or waiting job. `stale` is the runtime saying it has heard nothing from the job for a while. */
export function jobRow(/** @type {any} */ j, /** @type {any} */ u) {
  const { h, ic, btn, row, pm, tag } = u;
  const title = T.plainTitle(j.title) || j.key;
  if (j.maker === 'factory') {
    if (j.state === 'waiting') return row({ lead: u.sq('', 'clapper'), title, wrap: true, sub: [pm(j.product), h('span', null, 'Đã có đề bài, đội chưa gửi cho xưởng')], end: tag('Chưa gửi xưởng', 'idle') });
    return row({
      lead: h('span', { class: 'mk-sq job', title: 'Xưởng đang dựng' }, ic('clapper', 's14')), title, wrap: true,
      sub: [pm(j.product), h('span', null, j.unread ? `Xưởng đang dựng. ${UNREAD}` : j.step || 'Xưởng đang dựng')],
      end: h('span', { class: 'mk-jobend' }, h('span', { class: 'el' }, T.elapsed(j.minutes)), j.task_id ? btn('Mở việc', () => openTask(u, j.task_id), { cls: 'quiet', aria: `Mở việc ${title}`, k: `job:open:${j.key}` }) : null),
    });
  }
  if (j.state === 'waiting') {
    return row({ lead: u.sq('', 'clapper'), title, wrap: true, sub: [pm(j.product), h('span', null, j.step || 'Chờ máy rảnh: mỗi lần dựng một video')], end: tag('Chờ máy rảnh', 'idle') });
  }
  const stale = j.runtime_state === 'stale';
  const quiet = Number.isFinite(j.quiet_minutes) ? ` · ${T.elapsed(j.quiet_minutes)}` : '';
  const step = j.step || 'Đang dựng video';
  const open = j.conversation_id ? btn('Mở phiên', () => openJob(u, j.conversation_id), { cls: 'quiet', aria: `Mở phiên của việc ${title}`, k: `job:open:${j.key}` }) : null;
  return row({
    lead: h('span', { class: `mk-sq job${stale ? ' stale' : ''}`, title: 'Claude Code đang dựng' }, ic('clapper', 's14')),
    title, wrap: true,
    // A quiet job that never said a step is not given one it did not say.
    sub: [pm(j.product), h('span', null, stale ? (j.step ? `Lần cuối: ${j.step}` : 'Chưa báo bước nào') : step)],
    end: h('span', { class: 'mk-jobend' }, stale ? tag(`Không thấy tin${quiet}`, 'wait') : h('span', { class: 'el' }, T.elapsed(j.minutes)), open),
  });
}

/** The jobs that are on now: running first, then waiting. Rows from Hôm nay (jobs.rows) and Nội dung (claude_code.rows) have one shape. */
export const live = (/** @type {any[] | undefined} */ rows) => (rows ?? []).filter(j => j.state === 'running' || j.state === 'waiting').sort((a, b) => (a.state === 'running' ? 0 : 1) - (b.state === 'running' ? 0 : 1));

/**
 * The rows of Hôm nay › Đang làm that are jobs, in whichever state the read is in: two skeleton rows while it is read
 * again, a "could not read" line with Thử lại, the jobs, or nothing. `retry` re-reads the desk.
 */
export function todayRows(/** @type {any} */ v, /** @type {any} */ u, /** @type {{loading: boolean, retry: () => void}} */ o) {
  const { h, ic, btn, skRow } = u;
  if (o.loading) return [skRow(), skRow()];
  if (v?.partial || v?.jobs?.partial) {
    return [h('div', { class: 'mk-row' }, h('div', { class: 'mk-partial grow', role: 'alert' }, ic('x_circle'),
      h('div', { class: 'grow' }, h('b', null, 'Chưa đọc được việc dựng video'), h('span', null, 'Bàn vẫn hiện bài đang viết; video đang dựng sẽ hiện khi đọc lại được.')),
      btn('Thử lại', o.retry, { k: 'jobs:retry' })))];
  }
  return live(v?.jobs?.rows).map(j => jobRow(j, u));
}

/** Nội dung: the jobs that are on, as the head of the Đang làm group. */
export const contentRows = (/** @type {any} */ cc, /** @type {any} */ u) => live(cc?.rows).map(j => jobRow(j, u));
/** Nội dung with no item yet: the jobs on their own, in a card. */
export function jobsCard(/** @type {any} */ cc, /** @type {any} */ u) {
  const rows = contentRows(cc, u);
  return rows.length ? u.card('Đang làm', null, ...rows) : null;
}
