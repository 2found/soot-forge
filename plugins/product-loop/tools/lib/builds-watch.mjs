// team_watch: read each open build's ticket with no model (`bbs ticket get status`, `bbs ticket get approval`) and report it.
// The autopilot session talks through the ticket: a pending approval record is its question to the owner, status `in_review`
// is the build left uncommitted for a person to commit and ship, `blocked` is a session that stopped. A build is reported
// to the team that keeps the goals as `handoff_events`; that team raises the owner's cards and records the outcome. What the
// owner decided on their page comes back the other way, read from the `handoffs` row: the answer to a question (written to
// the ticket here, where bbs is), "Đã phát hành", and a build given to a person. The only card raised here is the reminder
// for a session that never started. Builds opened for bbs:team (they carry `team_id`) are not read. Nothing changed answers
// {done: true}. One product (input, else the run's own) watches only its own rows.
import { inList, iso, short } from './base.mjs';
import { productId, scopeProduct } from './products.mjs';
import { pushEvents } from './builds.mjs';
import { runBbs } from './bbs.mjs';
import { deliveredIn } from './checkout.mjs';
import { HOLDING, RESTARTED, isTicketId, openSession } from './launch.mjs';
import { businessTeam, dataQuery, runtimeOf } from './runtime.mjs';
import { unstartedCard, unstartedId } from './cards.mjs';

const OPEN = [...HOLDING, 'queued'];
export const STARTING = 'Phiên dựng đang đọc yêu cầu, chưa có việc cần bạn.';
const ASK = { spec: 'Xác nhận đặc tả', plan: 'Câu hỏi về kế hoạch' };
const VERDICT = ['approve', 'redirect', 'drop'];
/** How long a restarted session has to write its first status before the ticket's old `blocked` is believed again. */
export const RESTART_GRACE_MS = 15 * 60_000;

const parseJson = text => { try { return JSON.parse(text); } catch { return null; } };

/** The build's state from its ticket: {state, detail, asked?}, or null when the session has not started. */
export function summarize(status, approval, released) {
  if (released || status === 'done') return { state: 'released', detail: 'Đã phát hành.' };
  if (approval?.state === 'pending') return { state: 'asking', detail: `${ASK[approval.kind] ?? 'Câu hỏi'}: ${short(approval.note || '(không có nội dung)', 500)}`, asked: String(approval.at ?? '') };
  if (approval?.state === 'dropped') return { state: 'dropped', detail: 'Bạn đã dừng việc này; phiên dựng không làm tiếp.' };
  if (status === 'in_review') return { state: 'delivered', detail: 'Đã dựng, review và QA xong; thay đổi nằm chưa commit trong kho mã. Bạn xem, commit và phát hành.' };
  if (status === 'blocked' || status === 'cancelled') return { state: 'blocked', detail: 'Phiên dựng đã dừng và chưa xong.' };
  if (status === 'in_progress') return { state: 'building', detail: 'Đang dựng và tự kiểm (review, QA).' };
  // An answered question or a written plan proves the session ran, even before it marks the ticket in progress.
  if (approval?.state || status === 'planned') return { state: 'building', detail: 'Đang lập kế hoạch.' };
  return null;
}

/**
 * Write the owner's verdict to the ticket's approval record, as the bbs dashboard does: {ok} or {why}. A session waits for it
 * in its terminal, but an answer can come days later: one that is gone (a reboot, Orca closed) is opened again first, so
 * the verdict is never written where nobody reads it. When it cannot be, the question stays open and the answer is sent again.
 */
export async function resolveApproval(env, h, action, note) {
  if (!VERDICT.includes(action) || !isTicketId(h.ticket)) return { why: 'câu trả lời không hợp lệ' };
  if (action !== 'drop' && h.repo) {
    const s = await openSession(env, { ref: h.handoff, ticket: h.ticket, repo: h.repo });
    if (!s.ok && !s.running) return { why: s.why || 'chưa mở lại được phiên dựng' };
  }
  const r = await runBbs(env, ['ticket', 'approval', 'resolve', '--action', action, ...(note ? ['--note', note] : [])], { cwd: h.repo || undefined, ticket: h.ticket, timeoutMs: 30_000 });
  if (r.missing) return { why: 'máy này không có bbs' };
  return r.ok ? { ok: true } : { why: short(r.stderr || r.stdout, 140) || 'bbs không trả lời' };
}

/**
 * What the owner decided about a build on the business team's page, applied here: {closed} when the build is no longer
 * this runtime's to watch (shipped, or given to a person), {unsent} when an answer could not be written to the ticket.
 */
async function applyDecision(b, deps, rt) {
  const { store, env, now } = deps;
  const got = await dataQuery(rt, businessTeam(env), 'handoffs', { filter: { opportunity: b.handoff }, limit: 1 });
  const h = got.rows?.find(r => r?.opportunity === b.handoff);
  if (!h) return {};
  if (h.state === 'released' || h.released_at) {
    // The owner said it is out: the checkout is free, and the business team already knows.
    const at = Number.isFinite(Date.parse(h.released_at)) ? new Date(h.released_at).toISOString() : iso(now);
    await store.update('builds', b.id, { state: 'released', detail: 'Đã phát hành.', released_at: at, pushed: 'shipped', pushed_detail: 'Đã phát hành.' });
    return { closed: 'released' };
  }
  if (h.state === 'task') {
    // Given to a person: nothing more is read or reported; a ticket it opened keeps the checkout until the person is done.
    if (b.state !== 'task') await store.update('builds', b.id, { state: 'task', detail: 'Bạn đã giao việc này cho người.' });
    return { closed: b.state === 'task' ? null : 'task' };
  }
  if (b.state === 'task') return { closed: null }; // back with Soot: builds_pull starts it again
  // An answer is for one question: an older one never reaches a newer question.
  if (b.state !== 'asking' || h.state !== 'answered' || !h.answer || (h.answer_for ?? '') !== (b.asked ?? '')) return {};
  // The ticket may have moved since the last tick (answered at the bbs dashboard, a new question): the verdict is written
  // only while the question it answers is the one still pending.
  const cur = await runBbs(env, ['ticket', 'get', 'approval'], { cwd: b.repo || undefined, ticket: b.ticket, timeoutMs: 30_000 });
  if (cur.missing || !cur.ok) return { unsent: cur.missing ? 'máy này không có bbs' : short(cur.stderr, 140) || 'chưa đọc được ticket' };
  const pending = parseJson(cur.stdout);
  if (pending?.state !== 'pending' || String(pending.at ?? '') !== (h.answer_for ?? '')) return {};
  const r = await resolveApproval(env, b, h.answer, typeof h.answer_note === 'string' ? h.answer_note.trim() : '');
  return r.ok ? {} : { unsent: r.why };
}

export async function team_watch(input, deps) {
  const { store, env, now } = deps;
  const want = scopeProduct(input, env), mine = b => !want || productId(b.product) === want;
  const builds = (await store.query('builds', [inList('state', [...OPEN, 'task'])], { order: 'updated_at', desc: true, limit: 50 })).filter(mine);
  const changed = [], raise = [], settle = [], unsent = [];
  const rt = builds.length ? runtimeOf(env, 'handoffs_unreadable') : { skip: true };
  for (const b of builds) {
    if (!rt.skip) {
      const d = await applyDecision(b, deps, rt);
      if (d.unsent) unsent.push({ ref: b.handoff, why: d.unsent });
      if (d.closed) { changed.push({ ref: b.handoff, state: d.closed }); settle.push(unstartedId(b)); }
      if (d.closed !== undefined) continue;
    }
    let s = null, read = false;
    if (b.released_at) s = summarize('', null, true);
    else if (b.team_id || b.state === 'queued' || b.state === 'task') continue;
    else if (isTicketId(b.ticket)) {
      const at = { cwd: b.repo || undefined, ticket: b.ticket, timeoutMs: 30_000 };
      const status = await runBbs(env, ['ticket', 'get', 'status'], at);
      const approval = status.missing ? status : await runBbs(env, ['ticket', 'get', 'approval'], at);
      if (!status.missing && (!status.ok || !approval.ok)) {
        const detail = `Chưa đọc được ticket ${b.ticket} (${short(status.stderr || approval.stderr, 100) || 'không có trả lời'}).`;
        if (detail !== b.detail) await store.update('builds', b.id, { detail });
        continue;
      }
      if (!status.missing) { s = summarize(status.stdout.trim(), parseJson(approval.stdout), false); read = true; }
      // A session just started again on a ticket that had stopped: the old status stands until the new session writes its own.
      if (s?.state === 'blocked' && b.state === 'spawned' && b.detail === RESTARTED && now - Date.parse(b.updated_at ?? 0) < RESTART_GRACE_MS) continue;
    }
    if (!s) {
      // Not started (no ticket yet, bbs gone, or the session never ran): remind once, never fail the other builds.
      const card = b.state === 'draft_ready' ? unstartedCard(b, now) : null;
      if (card) raise.push(card);
      if (!read || b.state !== 'spawned') continue;
      s = { state: 'starting', detail: STARTING };
    }
    if (s.state === b.state && s.detail === b.detail && (s.asked ?? b.asked ?? null) === (b.asked ?? null)) continue;
    if (s.state !== b.state && ['draft_ready', 'spawned'].includes(b.state)) settle.push(unstartedId(b));
    // What the build left uncommitted: once it is committed the checkout is free for the next Go (holderOf).
    const left = s.state === 'delivered' && b.state !== 'delivered' && b.repo ? { checkout: await deliveredIn(b.repo, b.checkout) } : {};
    await store.update('builds', b.id, { state: s.state, detail: s.detail, ...left, ...(s.asked ? { asked: s.asked } : {}), ...(s.state === 'released' && !b.released_at ? { released_at: iso(now) } : {}) });
    if (s.state !== b.state) changed.push({ ref: b.handoff, state: s.state });
  }
  // Tell the business team where each build stands (also the ones whose last report could not be sent).
  const sync = await pushEvents(deps, (await store.query('builds', [], { order: 'updated_at', desc: true, limit: 100 })).filter(mine));
  const late = unsent.length ? { answers_unsent: unsent } : {};
  if (!changed.length && !raise.length && !settle.length && !sync.sent) return { done: true, ...(sync.unsent ? { events_unsent: sync.unsent } : {}), ...late };
  return { changed, ...(raise.length ? { raise } : {}), ...(settle.length ? { settle } : {}), ...(sync.sent || sync.unsent ? { events: sync } : {}), ...late, notify: false, wake: false };
}
