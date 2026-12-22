// overview_action: the owner acting on the Kinh doanh page. The host sets `piece` and an operator `viewer`, so a tap here is
// a person's own decision: it chooses an opportunity, answers a build, says what is out or done, and approves, finishes or
// drops a goal, by the same rules as the tools a Soot calls. A member viewer, or any call without the page, is refused.
import { callerOf, eq, fail, getState, iso, short } from './base.mjs';
import { adoptProducts } from './products.mjs';
import { decide, reopen } from './opportunities.mjs';
import { PERSON_PREFIX, isTask, startHandoff } from './handoff.mjs';
import { resolveApproval } from './builds-watch.mjs';
import { activate, goal_update, loadGoal } from './goals.mjs';

/** The handoff of one opportunity in one of `states`, not shipped yet; `why` is said when there is none. */
async function openHandoff(store, id, states, why) {
  const h = typeof id === 'string' ? await store.one('handoffs', [eq('opportunity', id)]) : null;
  if (!h || h.released_at || !(typeof states === 'function' ? states(h) : states.includes(h.state))) fail('invalid_request', why);
  return h;
}

async function goalAt(input, deps) {
  const goal = await loadGoal(deps.store, input.id);
  if (input.revision !== undefined && Number(input.revision) !== goal.revision) fail('stale', 'Mục tiêu này vừa đổi, hãy đọc lại.');
  return goal;
}

const OPS = {
  go: (input, deps) => decide({ id: input.id, decision: 'go', note: input.note, build: input.build }, deps, { by: 'person' }),
  later: (input, deps) => decide({ id: input.id, decision: 'later', note: input.note }, deps, { by: 'person' }),
  drop: (input, deps) => decide({ id: input.id, decision: 'drop', note: input.note }, deps, { by: 'person' }),
  reopen,

  /** The answer to a build session's question: the verdict its ticket waits for. */
  async answer(input, { store, env }) {
    const h = await openHandoff(store, input.id, ['asking'], 'Không có câu hỏi nào đang chờ bạn ở việc này.');
    const note = typeof input.note === 'string' ? input.note.trim() : '';
    if (!['approve', 'redirect', 'drop'].includes(input.action)) fail('invalid_request', 'action là approve, redirect hoặc drop.');
    if (input.action === 'redirect' && !note) fail('invalid_request', 'Góp ý cần nói rõ phải đổi gì.');
    const said = { approve: 'Bạn đã đồng ý', redirect: `Bạn đã góp ý: ${short(note, 200)}`, drop: 'Bạn đã dừng việc này' }[input.action];
    let set;
    if (h.repo) {
      // Built on this runtime: the verdict goes straight to the ticket.
      const r = await resolveApproval(env, h, input.action, note);
      if (!r.ok) fail('unavailable', `Chưa gửi được câu trả lời (${r.why}).`);
      set = { state: 'answered', detail: `${said}. Phiên dựng nhận câu trả lời trong vài phút.` };
    } else {
      // Built on the workshop: the answer waits here, tied to this one question; team_watch there writes it to the ticket.
      set = { state: 'answered', answer: input.action, answer_note: note || null, answer_for: h.asked ?? '', detail: `${said}. Máy dựng nhận câu trả lời ở lượt theo dõi kế tiếp.` };
    }
    await store.update('handoffs', h.id, set);
    return { handoff: { state: set.state, detail: set.detail } };
  },

  /** Committing and releasing are a person's: this is them saying it is out, so the outcome is measured from today. The next
   * tick (team_watch here, handoff_events_apply for a workshop build) records it and frees the checkout. */
  async shipped(input, { store, now }) {
    const h = await openHandoff(store, input.id, x => !isTask(x) && ['delivered', 'building', 'asking', 'answered', 'blocked', 'spawned', 'starting'].includes(x.state), 'Không có bản dựng nào chờ đánh dấu đã phát hành với mã này.');
    await store.update('handoffs', h.id, { released_at: iso(now), detail: 'Bạn đã đánh dấu đã phát hành; kết quả được đo từ hôm nay.' });
    return { handoff: { state: h.state, released_at: iso(now) } };
  },

  /** A task done by a person: the outcome is measured from today, as a release would be. */
  async task_done(input, { store, now }) {
    const h = await openHandoff(store, input.id, isTask, 'Không có việc nào đang chờ người làm với mã này.');
    await store.update('handoffs', h.id, { state: 'released', released_at: iso(now), detail: input.note ? short(`Xong: ${input.note}`, 300) : 'Xong: bạn đã đánh dấu việc này xong.' });
    return { handoff: { state: 'released', released_at: iso(now) } };
  },

  /** A build that is not running, taken away from Soot: a task a person does and marks done. */
  async to_person(input, { store }) {
    const h = await openHandoff(store, input.id, ['draft_ready', 'no_repo', 'approved', 'queued', 'blocked'], 'Không có bản dựng nào đang dừng để giao cho người với mã này.');
    // A session that stopped midway left its changes in the checkout: the note says where, and the task keeps the repo
    // and ticket, so no other build starts there until the person is done.
    const left = h.state === 'blocked';
    const set = { state: 'task', command: null, detail: null, ...(left ? {} : { repo: null }),
      note: `${PERSON_PREFIX}${left ? ` Phần phiên dựng đã làm còn nằm chưa commit trong ${h.repo ?? 'kho mã trên máy dựng'}${h.ticket ? ` (ticket ${h.ticket})` : ''}.` : ''} Xong thì đánh dấu đã xong để đo kết quả từ ngày đó.` };
    await store.update('handoffs', h.id, set);
    return { handoff: { state: 'task', note: set.note } };
  },

  async retry_build(input, deps) {
    const h = await openHandoff(deps.store, input.id, ['draft_ready', 'no_repo', 'task', 'approved', 'blocked'], 'Không có bản dựng nào chờ chạy lại.');
    const opp = await deps.store.one('opportunities', [eq('ref', h.opportunity)]) ?? fail('not_found', 'Cơ hội của bản dựng này không còn.');
    const out = await startHandoff(opp, deps);
    return { handoff: { state: out.state, note: out.note, command: out.command ?? null } };
  },

  async goal_approve(input, deps) {
    const goal = await goalAt(input, deps);
    if (goal.status !== 'draft') fail('goal_not_draft', 'Chỉ mục tiêu nháp mới cần duyệt.');
    return activate(deps, goal, 'person');
  },
  async goal_done(input, deps) {
    const goal = await goalAt(input, deps);
    return goal_update({ id: goal.id, status: 'done', ...(input.score !== undefined ? { score: input.score } : {}) }, deps);
  },
  async goal_drop(input, deps) {
    const goal = await goalAt(input, deps);
    return goal_update({ id: goal.id, status: 'dropped' }, deps);
  },

};

export async function overview_action(input, deps) {
  if (!callerOf(deps.ctx).onPage) fail('forbidden', 'Chỉ người chủ mới bấm được ở trang Kinh doanh; Soot không tự quyết.');
  if (!Object.hasOwn(OPS, input.op)) fail('invalid_request', `op là ${Object.keys(OPS).join(', ')}.`);
  await adoptProducts(deps.store, await getState(deps.store, 'host_product'));
  return { ok: true, ...await OPS[input.op](input, deps) };
}
