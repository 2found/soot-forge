// The builds started before 30/12/2026, when a yes opened a bbs ticket and a coding session in the owner's checkout. None is
// started that way any more. One that is open is read to its end from its ticket (`bbs ticket get`), the owner's answer is
// still written to it, and when its session is gone "Thử lại" sends the factory the requirement with where the half-done work
// lies (`leftOf`). When no such row is open anywhere, this file, bbs.mjs and checkout.mjs can go.
import { iso, short } from './base.mjs';
import { runBbs } from './bbs.mjs';
import { changedSince } from './checkout.mjs';

export const isTicketId = v => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/.test(v);
/** A session that has written nothing to its ticket for this long is taken as gone (a reboot, a closed window). */
export const QUIET_MS = 6 * 3_600_000;
export const STARTING = 'Phiên dựng đang đọc yêu cầu, chưa có việc cần bạn.';
const QUIET = 'Phiên dựng cũ không còn động tĩnh, có thể đã bị đóng. Phần đã làm vẫn còn. Bấm Thử lại để đội xưởng làm tiếp từ đó; nếu cửa sổ của phiên cũ còn mở thì đóng trước.';
const ASK = { spec: 'Xác nhận đặc tả', plan: 'Câu hỏi về kế hoạch' };
const VERDICT = ['approve', 'redirect', 'drop'];
const parseJson = text => { try { return JSON.parse(text); } catch { return null; } };

/** The build's state from its ticket: {state, detail, asked?}, or null when the session never wrote to it. */
export function summarize(status, approval) {
  if (status === 'done') return { state: 'released', detail: 'Đã phát hành.' };
  if (approval?.state === 'pending') return { state: 'asking', detail: `${ASK[approval.kind] ?? 'Câu hỏi'}: ${short(approval.note || '(không có nội dung)', 500)}`, asked: String(approval.at ?? '') };
  if (approval?.state === 'dropped') return { state: 'dropped', detail: 'Bạn đã dừng việc này; phiên dựng không làm tiếp.' };
  if (status === 'in_review') return { state: 'delivered', detail: 'Đã dựng, review và QA xong; thay đổi nằm chưa commit trong kho mã. Bạn xem, commit và phát hành.' };
  if (status === 'blocked' || status === 'cancelled') return { state: 'blocked', detail: 'Phiên dựng đã dừng và chưa xong.' };
  if (status === 'in_progress') return { state: 'building', detail: 'Đang dựng và tự kiểm (review, QA).' };
  if (approval?.state || status === 'planned') return { state: 'building', detail: 'Đang lập kế hoạch.' };
  return null;
}

const at = b => ({ cwd: b.repo || undefined, ticket: b.ticket, timeoutMs: 30_000 });

/** What the ticket of an old build says: {s: state or null, approval} or {why} when it cannot be read. */
export async function readTicket(env, b, now) {
  const status = await runBbs(env, ['ticket', 'get', 'status'], at(b));
  if (status.missing) return { why: `Không đọc được ticket ${b.ticket}: máy này không còn bbs.`, missing: true };
  const approval = await runBbs(env, ['ticket', 'get', 'approval'], at(b));
  if (!status.ok || !approval.ok) return { why: `Chưa đọc được ticket ${b.ticket} (${short(status.stderr || approval.stderr, 100) || 'không có trả lời'}).` };
  const record = parseJson(approval.stdout), s = summarize(status.stdout.trim(), record);
  if (s && s.state !== 'building') return { s, approval: record };
  const moved = Date.parse((await runBbs(env, ['ticket', 'get', 'updated_at'], at(b))).stdout?.trim());
  const quiet = Number.isFinite(moved) && now - moved > QUIET_MS;
  return { s: quiet ? { state: 'blocked', detail: QUIET } : s, approval: record, never: !s };
}

/** Write the owner's verdict to the ticket while the question it answers is the one still pending: {} or {unsent: why}. */
export async function writeAnswer(env, b, h) {
  const cur = await runBbs(env, ['ticket', 'get', 'approval'], at(b));
  if (cur.missing || !cur.ok) return { unsent: cur.missing ? 'máy này không có bbs' : short(cur.stderr, 140) || 'chưa đọc được ticket' };
  const pending = parseJson(cur.stdout);
  if (pending?.state !== 'pending' || String(pending.at ?? '') !== (h.answer_for ?? '')) return {};
  if (!VERDICT.includes(h.answer)) return { unsent: 'câu trả lời không hợp lệ' };
  const note = typeof h.answer_note === 'string' ? h.answer_note.trim() : '';
  const r = await runBbs(env, ['ticket', 'approval', 'resolve', '--action', h.answer, ...(note ? ['--note', note] : [])], at(b));
  return r.ok ? {} : { unsent: r.missing ? 'máy này không có bbs' : short(r.stderr || r.stdout, 140) || 'bbs không trả lời' };
}

/** What the factory is told about work an old session began, so it goes on from there and leaves other people's files alone. */
export async function leftOf(env, b, now) {
  const { approval } = await readTicket(env, b, now), files = b.repo ? await changedSince(b.repo, b.checkout) : null;
  const said = approval?.resolved, one = s => short(s, 1500);
  return ['## Work already begun', '',
    `An earlier session worked on this requirement in the checkout ${b.repo ?? '(not recorded)'}, as bbs ticket ${b.ticket}. Its changes were left there uncommitted. Read them, and the ticket's own files (\`BABYSIT_TICKET=${b.ticket} bbs ticket env\` run in that checkout prints where they are), and go on from there: copy what is worth keeping into your own copy. Change, stage, stash or delete nothing in that checkout: it also holds unfinished work of other people.`,
    ...(files ? ['', files.length ? `Files that differ from when that session started: ${files.slice(0, 60).join(', ')}.` : 'No uncommitted file differs from when that session started.'] : []),
    ...(approval?.state && approval.state !== 'pending' ? ['', `The owner was asked: ${one(approval.note)}`, `The owner's answer: ${approval.state}${said?.note ? `. ${one(said.note)}` : ''}. Do not ask that again.`] : []),
    ...(approval?.state === 'pending' ? ['', `That session was waiting for the owner to answer: ${one(approval.note)}`] : []),
    `(Read on ${iso(now)}.)`].join('\n');
}
