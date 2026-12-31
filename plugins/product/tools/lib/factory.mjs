// Work for the factory, through the runtime's own work mail (Soot contract plugin-tasks: scopes tasks.send, tasks.read).
// The runtime keeps the work, its limits, its questions and its answer; this plugin names it (`request_id`) and reads it
// back. A question is answered by a person in Cần bạn: no route here answers one.
import { cut, short } from './base.mjs';

/** A team as an address: `<team>`, or `<team>@<machine>` for one on another machine of the owner. */
const TEAM = /^[a-z0-9][a-z0-9_-]{0,47}(@[a-z0-9][a-z0-9_-]{0,62})?$/;
export const factoryTeam = env => (TEAM.test(String(env.FACTORY_TEAM ?? '')) ? env.FACTORY_TEAM : 'factory');

/** One call: {ok, status, json}; status 0 when the runtime did not answer (nothing is known about a send then). */
async function call(env, fetchImpl, method, path, body) {
  if (!env.SOOT_RUNTIME_URL || !env.SOOT_RUNTIME_TOKEN) return { ok: false, status: 403, json: { code: 'runtime_scope_forbidden' } };
  try {
    const r = await fetchImpl(new URL(path, env.SOOT_RUNTIME_URL), { method, headers: { authorization: `Bearer ${env.SOOT_RUNTIME_TOKEN}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30_000) });
    let json = null;
    try { json = await r.json(); } catch { /* judged by its status */ }
    return { ok: r.ok, status: r.status, json };
  } catch { return { ok: false, status: 0, json: null }; }
}

/** Why the factory cannot take the work, in the owner's words; `unknown` when the send may have arrived. */
function whyNot(r, env) {
  const code = r.json?.code ?? '', team = factoryTeam(env);
  if (r.status === 0 || r.status >= 500 || r.status === 401) return { why: 'unknown', note: 'Soot chưa trả lời. Bấm Giao xưởng lần nữa: không sợ thành hai việc.' };
  if (code === 'runtime_scope_forbidden' || code === 'scope_denied') return { why: 'no_rights', note: 'Tab Sản phẩm chưa được phép giao việc. Vào Cài đặt › Plugin › Sản phẩm, cho phép gửi việc và đọc việc (tasks.send, tasks.read).' };
  if (code === 'mail_unknown_target' || code === 'address_unknown') return { why: 'no_factory', note: `Không tìm thấy đội xưởng "${team}". Lập xưởng trước, hoặc đặt FACTORY_TEAM là tên đội xưởng, thêm @tên-máy khi xưởng ở máy khác.` };
  if (code === 'team_empty') return { why: code, note: `Đội xưởng "${team}" chưa có Soot nào nhận việc được.` };
  if (code === 'ambiguous_address' || code === 'team_moved') return { why: code, note: `Nhiều máy cùng có đội "${team}". Đặt FACTORY_TEAM là tên đội kèm @tên-máy.` };
  if (code === 'inbox_team' || code === 'outbox_team') return { why: code, note: `Đội xưởng "${team}" chưa nhận việc từ đội này. Mở hộp thư của xưởng cho đội này.` };
  if (r.status === 413) return { why: 'too_long', note: 'Yêu cầu dài quá. Rút gọn phần Nói rõ hơn rồi giao lại.' };
  return { why: code || 'refused', note: `Xưởng chưa nhận được việc (${short(code || `mã ${r.status}`, 60)}).` };
}

/** The work this plugin sent, by task id or by {request}: {task}, {gone} or {why, note}. */
export async function readWork(deps, id) {
  const r = await call(deps.env, deps.fetchImpl, 'GET', typeof id === 'string' ? `/v1/runtime/tasks/${encodeURIComponent(id)}` : `/v1/runtime/tasks?request_id=${encodeURIComponent(id.request)}`);
  if (r.ok && r.json?.task?.id) return { task: r.json.task };
  return r.status === 404 ? { gone: true } : whyNot(r, deps.env);
}

/**
 * Send one piece of work: {task} or {why, note}. The same request with other words is work that arrived before it was
 * edited: that work is taken as it is, and `kept` says so. `guest` false is for words the owner wrote or read.
 */
export async function sendWork(deps, { request, title, detail, guest }) {
  const r = await call(deps.env, deps.fetchImpl, 'POST', '/v1/runtime/tasks', { to: `team:${factoryTeam(deps.env)}`, title, detail, request_id: request, ...(guest === undefined ? {} : { guest }) });
  if (r.ok && r.json?.task?.id) return { task: r.json.task };
  if (r.json?.code === 'mail_conflict') { const had = await readWork(deps, { request }); return had.task ? { task: had.task, kept: true } : had.gone ? whyNot(r, deps.env) : had; }
  return whyNot(r, deps.env);
}

// ---------- what the work comes to ----------
const OUTCOME = /^[\s*_#`]*outcome[*_`]*:[\s*_`]*([a-z_]+)[\s*_`.]*(?:\n|$)/i, BOLD = /^\s*\*\*(done|partial|needs_input|failed|declined)(?::\*\*|\*\*:|\*\*(?=\s*(?:\n|$)))/i;
export function answerOf(reply) {
  const text = String(reply?.summary ?? ''), m = OUTCOME.exec(text) ?? BOLD.exec(text);
  return { outcome: m?.[1].toLowerCase() ?? null, text: (m ? text.slice(m[0].length) : text).trim() };
}
const NOTE = 600;
const ENDED = { task_canceled: 'Việc này đã bị hủy ở xưởng.', run_stopped: 'Việc này đã bị dừng ở xưởng.' };
const WAITS = { run_waiting: 'Xưởng chờ bạn duyệt một bước.', mail_held: 'Việc này chờ bạn bấm Bắt đầu.', task_review: 'Xưởng đã làm xong, kết quả chờ bạn xem rồi cho gửi đi.', factory_access: 'Xưởng chờ bạn chọn cho làm tự do hay hỏi trước.', team_empty: 'Xưởng chưa có Soot nào làm được việc này.' };
/** The owner's part of a question: what follows "Hỏi chủ:", without the engineer's part. */
const plain = text => cut(String(text).replace(/^[\s\S]*?Hỏi chủ:\s*/, '').replace(/\n?\s*Chi tiết:[\s\S]*$/, ''), NOTE);
const asks = text => ({ state: 'asking', note: plain(text) }), stopped = text => ({ state: 'stopped', note: cut(text, NOTE) });

/** Where an item stands by its work: {state: sent|asking|stopped|finished, note}. Finished is only what was answered as done. */
export function stateOfWork(t) {
  const { outcome, text } = answerOf(t.reply), said = text ? ` ${text}` : '', finished = { state: 'finished', note: cut(text || 'Xưởng đã làm và tự kiểm xong.', NOTE) };
  if (ENDED[t.reason]) return stopped(`${ENDED[t.reason]}${said}`);
  if (t.state === 'done' && ['reply_done', 'task_done'].includes(t.reason) && !['declined', 'failed', 'partial'].includes(outcome)) return finished;
  if (t.reply) {
    if (outcome === 'needs_input') return asks(text || 'Xưởng cần bạn trả lời trước khi làm tiếp.');
    if (outcome === 'partial') return stopped(`Xưởng mới làm được một phần.${said}`);
    if (outcome === 'declined') return stopped(`Xưởng không nhận việc này.${said}`);
    if (t.reply.state !== 'done' || outcome === 'failed') return stopped(`Xưởng không làm được việc này.${said}`);
    if (t.state !== 'waiting') return finished;
  }
  if (t.state === 'failed') return stopped('Xưởng gặp lỗi khi làm việc này.');
  if (t.held?.opens === 'auto') return { state: 'sent', note: 'Xưởng đã nhận, chờ tới lượt.' };
  if (t.question) return asks([t.question.title, t.question.missing].filter(Boolean).join('\n') || WAITS.run_waiting);
  if (t.state === 'waiting' || t.state === 'blocked') return asks(WAITS[t.reason] ?? 'Xưởng chờ bạn mở việc này xem.');
  return { state: 'sent', note: null };
}
