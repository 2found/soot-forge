// @ts-check
// The background jobs that make videos, as the desk draws them: a row in Đang làm (Hôm nay and Nội dung), a job that
// stopped as a blocker, and the block's own states (loading, could not read, none). Nothing here knows a product or a
// channel. A video the factory makes says where it stands (phase, from the runtime) and opens the task it was sent as
// (nest://task/<id>); one that waits for the person shows the question and opens Cần bạn (nest://needs), the only place it can be
// answered: a page's word is never the person's. A claude-code one its own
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
/** Where the person answers a question or lets held work go. */
const openNeeds = (/** @type {any} */ u) => u.soot.open('nest://needs');
/** Why how the factory's work goes is not on the desk, by code. */
const UNREAD = {
  no_grant: 'Chưa xem được tiến độ: plugin Marketing chưa có quyền theo dõi việc đã gửi (tasks.read). Mở quyền này trong phần plugin của đội.',
  sent_by_soot: 'Soot gửi tay việc này nên tiến độ chỉ xem được trong việc.',
  not_found: 'Không còn thấy việc này. Có thể nó đã bị xóa.',
};
const unreadText = (/** @type {string} */ code) => UNREAD[/** @type {keyof typeof UNREAD} */ (code)] ?? 'Chưa đọc được tiến độ lúc này. Tải lại trang để thử lại.';
/** Why nobody works on it yet, by the runtime's reason. */
const QUEUE = {
  factory_busy_machine: 'Máy đang bận việc khác',
  factory_disk_low: 'Máy sắp hết chỗ trống',
  engine_limit: 'Gói AI của xưởng hết hạn mức',
  engine_offline: 'Máy của xưởng mất mạng',
  machine_held: 'Máy của xưởng chưa được cho chạy lại',
  machine_silent: 'Máy của xưởng đang tắt',
  team_paused: 'Đội xưởng đang tạm dừng',
  ai_not_configured: 'Xưởng chưa nối AI',
  run_paused_budget: 'Xưởng hết ngân sách hôm nay',
  recipient_budget_exhausted: 'Xưởng hết ngân sách hôm nay',
  mail_rate_limited: 'Đã đủ số việc gửi trong ngày',
};
/** Why it waits for the person when it asks no question. */
const NEEDS = {
  factory_access: 'Xưởng chờ bạn chọn mức quyền làm việc',
  engine_missing: 'Máy chưa cài công cụ dựng của xưởng',
  engine_signed_out: 'Công cụ dựng của xưởng đã đăng xuất',
  engine_version: 'Công cụ dựng của xưởng cần cập nhật',
  team_empty: 'Đội xưởng chưa có ai nhận việc',
  guest_work: 'Việc có lời của người ngoài, chờ bạn xem rồi cho chạy',
  mail_request_limit: 'Một yêu cầu đã gửi quá nhiều việc, chờ bạn cho chạy tiếp',
  task_review: 'Xưởng làm xong một phần, chờ bạn xem',
  run_waiting: 'Xưởng chờ bạn duyệt một bước',
  task_human: 'Việc đang giao cho bạn',
};
/** Why a brief is not with the factory yet. */
const UNSENT = {
  no_grant: 'Plugin chưa có quyền gửi việc (tasks.send), Soot gửi thay',
  mail_conflict: 'Mã việc đã dùng cho việc khác, plugin dừng gửi',
  mail_unknown_target: 'Không tìm thấy đội xưởng',
  address_unknown: 'Không tìm thấy đội xưởng',
  team_empty: 'Đội xưởng chưa có ai nhận việc, sẽ tự gửi lại',
  inbox_team: 'Đội xưởng không nhận việc từ đội khác',
  outbox_team: 'Đội Marketing không được gửi việc ra ngoài đội',
};
const wordsOf = (/** @type {Record<string, string>} */ map, /** @type {any} */ code) => (typeof code === 'string' && Object.hasOwn(map, code) ? map[code] : null);

/** A video at the factory, in the state the runtime says it is in. */
function factoryRow(/** @type {any} */ j, /** @type {any} */ u, /** @type {string} */ title) {
  const { h, ic, btn, row, pm, tag, sq } = u;
  const line = (/** @type {any[]} */ ...parts) => [pm(j.product), h('span', null, ...parts)];
  const task = j.task_id ? btn('Mở việc', () => openTask(u, j.task_id), { cls: 'quiet', aria: `Mở việc ${title}`, k: `job:open:${j.key}` }) : null;
  const end = (/** @type {any[]} */ ...parts) => h('span', { class: 'mk-jobend' }, ...parts);
  const still = (/** @type {string} */ tone) => sq(tone, 'clapper');
  if (j.canceled) return row({ lead: still(''), title, wrap: true, sub: line('Việc đã bị đóng, không làm lại'), end: end(tag('Đã hủy', 'idle'), task) });
  if (j.state === 'waiting') {
    const why = wordsOf(UNSENT, j.send_error);
    return row({ lead: still(why && j.send_error !== 'no_grant' ? 'wait' : ''), title, wrap: true, sub: line(why ?? (j.send_error ? 'Chưa gửi được cho xưởng, sẽ tự gửi lại' : j.sending ? 'Đang gửi cho xưởng' : 'Đã có đề bài, đội chưa gửi cho xưởng')), end: tag('Chưa gửi xưởng', 'idle') });
  }
  if (j.phase === 'queue') {
    const until = Number.isFinite(Date.parse(j.until ?? '')) ? `, chạy lại lúc ${new Date(j.until).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}` : '';
    return row({ lead: still(''), title, wrap: true, sub: line(`${wordsOf(QUEUE, j.reason) ?? 'Đang xếp hàng ở xưởng'}${until}`), end: end(tag('Chờ máy', 'idle'), task) });
  }
  if (j.phase === 'needs_you') {
    const q = j.question ?? {}, options = Array.isArray(q.options) ? q.options : [];
    const ask = [q.title, q.missing].filter(Boolean);
    return row({
      lead: still('wait'), title, wrap: true, cls: 'mk-asks',
      sub: [pm(j.product), h('span', { class: 'mk-ask' }, h('span', null, ask.length ? `Xưởng hỏi: ${ask.join('. ')}` : wordsOf(NEEDS, j.reason) ?? 'Xưởng dừng lại, chờ bạn xem'),
        options.length ? h('span', { class: 'opts' }, `Lựa chọn: ${options.join(' · ')}`) : null)],
      end: end(tag('Chờ bạn', 'wait'), btn('Mở Cần bạn', () => openNeeds(u), { aria: `Mở Cần bạn để trả lời việc ${title}`, k: `job:needs:${j.key}` }), task),
    });
  }
  if (j.phase === 'done') return row({ lead: still('ok'), title, wrap: true, sub: line('Xưởng làm xong, đội đang lấy video về'), end: end(tag('Xong', 'ok'), task) });
  return row({
    lead: h('span', { class: `mk-sq job${j.unread ? ' stale' : ''}`, title: j.unread ? 'Đã gửi xưởng' : 'Xưởng đang làm' }, ic('clapper', 's14')), title, wrap: true,
    sub: line(j.unread ? unreadText(j.unread) : 'Xưởng đang dựng video'),
    end: end(j.unread ? tag('Đã gửi xưởng', 'idle') : tag('Đang làm', 'run'), h('span', { class: 'el' }, T.elapsed(j.minutes)), task),
  });
}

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
  if (j.maker === 'factory') return factoryRow(j, u, title);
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

/** The jobs that are on now: what waits for the person first, then running, then waiting. Rows from Hôm nay (jobs.rows) and Nội dung (claude_code.rows) have one shape. */
const rank = (/** @type {any} */ j) => (j.phase === 'needs_you' ? 0 : j.canceled ? 3 : j.state === 'running' ? 1 : 2);
/** A video whose work a person closed is said for a day, so it does not just vanish. */
const justClosed = (/** @type {any} */ j) => j.canceled === true && Date.now() - Date.parse(j.ended_at ?? '') < 86_400_000;
export const live = (/** @type {any[] | undefined} */ rows) => (rows ?? []).filter(j => j.state === 'running' || j.state === 'waiting' || justClosed(j)).sort((a, b) => rank(a) - rank(b));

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
