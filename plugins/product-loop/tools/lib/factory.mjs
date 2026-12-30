// Work for the factory, the team of this workspace whose Soots build: sent and read through the runtime's own work mail
// (Soot contract plugin-tasks: POST and GET /v1/runtime/tasks with the per-call token; scopes tasks.send, tasks.read).
// The runtime keeps the work, its holds, its questions and its answer; this plugin only names it (`request_id`) and reads
// it back. A question is answered by a person in Cần bạn, never through this plugin: there is no route for it.
import { short } from './base.mjs';
import { TEAM, businessTeam } from './runtime.mjs';

/** The team that builds (`FACTORY_TEAM`, `<team>@<machine>` for one on another machine of the owner; default `xuong`). */
export const factoryTeam = env => (TEAM.test(String(env.FACTORY_TEAM ?? '')) ? env.FACTORY_TEAM : 'xuong');

/** The team whose approved work this is, sent as the mail's `project`: it goes when the factory records who asked. */
const askedBy = env => businessTeam(env).split('@')[0];

/** One call: {ok, status, json}; status 0 when the runtime did not answer (nothing is known about a send then). */
async function call({ call: c }, method, path, body, fetchImpl = fetch) {
  try {
    const r = await fetchImpl(new URL(path, c.url), { method, headers: { authorization: `Bearer ${c.token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30_000) });
    let json = null;
    try { json = await r.json(); } catch { /* an answer that is not JSON is judged by its status */ }
    return { ok: r.ok, status: r.status, json };
  } catch { return { ok: false, status: 0, json: null }; }
}

const NO_RIGHTS = 'Soot trên máy dựng chưa cho plugin giao việc cho đội xưởng. Cấp cho Vòng sản phẩm hai quyền tasks.send và tasks.read; không thấy hai quyền đó thì cập nhật Soot trước.';
const KEPT = 'Yêu cầu được giữ lại và tự gửi khi sửa xong.';
/**
 * Why the factory cannot take the work, in the owner's words, by the runtime's refusal; null when nothing is known (no
 * answer, a reload, a fault): then nothing is told and the next run asks again.
 */
function whyNot(r, env) {
  const code = r.json?.code ?? '', team = factoryTeam(env);
  if (r.status === 0 || r.status >= 500 || r.status === 401) return null;
  if (code === 'runtime_scope_forbidden' || code === 'scope_denied') return { why: 'no_rights', note: `${NO_RIGHTS} ${KEPT}` };
  if (code === 'mail_unknown_target' || code === 'address_unknown') return { why: 'no_factory', note: `Máy dựng thiếu đội xưởng: không có đội nào tên "${team}". Tạo đội xưởng trong app Soot, hoặc đặt FACTORY_TEAM nếu đội mang tên khác. ${KEPT}` };
  if (code === 'team_empty') return { why: 'factory_empty', note: `Đội xưởng "${team}" chưa có Soot nào nhận việc được. Thêm hoặc bật một Soot trong đội. ${KEPT}` };
  if (code === 'ambiguous_address' || code === 'team_moved') return { why: code, note: `Nhiều máy cùng có đội "${team}", hoặc đội đã chuyển máy. Đặt FACTORY_TEAM là tên đội kèm tên máy. ${KEPT}` };
  if (code === 'inbox_team' || code === 'outbox_team') return { why: code, note: `Đội xưởng "${team}" không nhận việc từ đội giữ plugin này. Mở hộp thư của đội xưởng cho đội ngoài, hoặc cho đội này gửi việc ra ngoài. ${KEPT}` };
  if (/unknown project/i.test(r.json?.error ?? '')) return { why: 'unknown_team', note: `Soot trên máy dựng chưa biết đội "${askedBy(env)}" đã duyệt việc này. Khai đội đó trên máy dựng và nối kho mã của nó. ${KEPT}` };
  if (r.status === 413 || /detail.*(long|at most|bytes)/i.test(r.json?.error ?? '')) return { why: 'too_long', note: 'Yêu cầu này dài quá mức Soot nhận. Bạn tự làm, hoặc bỏ và nhờ Lead đề xuất lại ngắn hơn.' };
  return { why: code || 'refused', note: `Đội xưởng chưa nhận được việc (${short(code || `mã ${r.status}`, 60)}). ${KEPT}` };
}

/** The work this plugin sent under `id` (a task id, or {request}): {task}, {gone}, {why, note} or {} when nothing is known. */
export async function readWork(rt, env, id, fetchImpl) {
  const r = await call(rt, 'GET', typeof id === 'string' ? `/v1/runtime/tasks/${encodeURIComponent(id)}` : `/v1/runtime/tasks?request_id=${encodeURIComponent(id.request)}`, null, fetchImpl);
  if (r.ok && r.json?.task?.id) return { task: r.json.task };
  // 404 is the store's own answer; a runtime that has no such route refuses the token's scope before it looks.
  if (r.status === 404) return { gone: true };
  return whyNot(r, env) ?? {};
}

/** Send one piece of work: {task} or the same shapes as readWork. `guest` is left unsaid: the requirement holds a Soot's
 * notes on what customers said, which the owner did not read word for word, so the factory asks before anything leaves its copy. */
export async function sendWork(rt, env, { request, title, detail }, fetchImpl) {
  const r = await call(rt, 'POST', '/v1/runtime/tasks', { to: `team:${factoryTeam(env)}`, title, detail, request_id: request, project: askedBy(env) }, fetchImpl);
  if (r.ok && r.json?.task?.id) return { task: r.json.task };
  return whyNot(r, env) ?? {};
}

// ---------- what the work comes to ----------
const OUTCOME = /^[\s*_#`]*outcome[*_`]*:[\s*_`]*([a-z_]+)[\s*_`.]*(?:\n|$)/i, BOLD = /^\s*\*\*(done|partial|needs_input|failed|declined)(?::\*\*|\*\*:|\*\*(?=\s*(?:\n|$)))/i;
/** The word a finished run opens its answer with, and the answer without it. */
export function answerOf(reply) {
  const text = String(reply?.summary ?? ''), m = OUTCOME.exec(text) ?? BOLD.exec(text);
  return { outcome: m?.[1].toLowerCase() ?? null, text: (m ? text.slice(m[0].length) : text).trim() };
}

const ENDED = { task_canceled: 'Việc này đã bị hủy ở đội xưởng.', run_stopped: 'Việc này đã bị dừng ở đội xưởng.' };
const WAITS = {
  run_waiting: 'Đội xưởng chờ bạn duyệt một bước.', mail_held: 'Việc này chờ bạn bấm Bắt đầu.', task_review: 'Đội xưởng đã làm xong, kết quả chờ bạn xem rồi cho gửi đi.',
  factory_access: 'Đội xưởng chờ bạn chọn cho làm tự do hay hỏi trước.', team_empty: 'Đội xưởng chưa có Soot nào làm được việc này.',
};
const ASK_MARK = 'Hỏi chủ:';
const asked = text => (text.includes(ASK_MARK) ? text : `${ASK_MARK} ${text}`);
const hash = s => { let h = 5381; for (const ch of s) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0; return h.toString(36); };
const waits = (t, text) => ({ state: 'asking', detail: short(asked(text), 560), asked: `needs:${t.id}:${hash(text)}` });
const stopped = text => ({ state: 'blocked', detail: short(text, 560) });

/** A question as the person reads it: its title, what it misses and the choices, on one line. */
function questionText(q) {
  const parts = [q.title, q.missing].filter(Boolean).map(s => String(s).trim());
  const text = parts[1] && parts[0]?.includes(parts[1]) ? parts[0] : parts.join(' ');
  return [text, q.options?.length ? `Lựa chọn: ${q.options.join('; ')}.` : ''].filter(Boolean).join(' ');
}

/**
 * The build's state from its work: {state, detail, asked?}. Done is only what the factory answered as done, or a person
 * closed as done: the runtime also reads canceled, stopped and declined work as ended. `asked` starts with `needs:`, which tells the
 * Kinh doanh page that the answer is given in Cần bạn.
 */
export function stateOfWork(t) {
  const { outcome, text } = answerOf(t.reply), said = text ? ` ${text}` : '';
  if (ENDED[t.reason]) return stopped(`${ENDED[t.reason]}${said}`);
  if (t.state === 'done' && ['reply_done', 'task_done'].includes(t.reason) && outcome !== 'declined') return { state: 'delivered', detail: short(text || 'Đội xưởng đã làm và tự kiểm xong.', 560) };
  if (t.reply) {
    if (outcome === 'needs_input') return waits(t, text || 'Đội xưởng cần bạn trả lời trước khi làm tiếp.');
    if (outcome === 'partial') return stopped(`Đội xưởng mới làm được một phần.${said}`);
    if (outcome === 'declined') return stopped(`Đội xưởng không nhận việc này.${said}`);
    if (t.reply.state !== 'done' || outcome === 'failed') return stopped(`Đội xưởng không làm được việc này.${said}`);
    if (t.state !== 'waiting') return { state: 'delivered', detail: short(text || 'Đội xưởng đã làm và tự kiểm xong.', 560) };
  }
  if (t.state === 'failed') return stopped('Đội xưởng gặp lỗi khi làm việc này.');
  if (t.held?.opens === 'auto') return { state: 'building', detail: 'Đội xưởng đã nhận, chờ tới lượt.' };
  if (t.question) return waits(t, questionText(t.question) || WAITS.run_waiting);
  if (t.state === 'waiting' || t.state === 'blocked') return waits(t, WAITS[t.reason] ?? 'Đội xưởng chờ bạn mở việc này xem.');
  return { state: 'building', detail: 'Đội xưởng đang làm và tự kiểm.' };
}
/** Has the work ended without being done? Then "Thử lại" sends new work; anything else goes on as it is. */
export const isUnfinished = t => stateOfWork(t).state === 'blocked';
