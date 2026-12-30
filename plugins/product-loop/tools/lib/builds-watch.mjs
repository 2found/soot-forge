// team_watch: read where each open build stands, with no model, and report it. A build is a piece of work the factory has
// (factory.mjs); one started before the factory took over is read from its bbs ticket until it ends (legacy.mjs). It is
// reported to the team that keeps the goals as `handoff_events`; that team raises the owner's cards and records the outcome.
// What the owner decided on their page comes back from the `handoffs` row: "Đã phát hành", a build given to a person, and
// the answer to an old build's question. A question of the factory is answered in Cần bạn, never through here: a plugin's
// word is not the person's. Nothing changed answers {done: true}. One product (input, else the run's own) watches only its own rows.
import { inList, iso, short } from './base.mjs';
import { productId, scopeProduct } from './products.mjs';
import { OPEN, pushEvents, sentOf } from './builds.mjs';
import { isUnfinished, readWork, stateOfWork } from './factory.mjs';
import { STARTING, isTicketId, readTicket, writeAnswer } from './legacy.mjs';
import { businessTeam, dataQuery, runtimeOf } from './runtime.mjs';
import { RIGHTS_CARD, bothCard, bothId, rightsCard, unstartedId } from './cards.mjs';

const WATCH_RIGHTS = `${RIGHTS_CARD}:watch`;
const MISPLACED = 'Hỏi chủ: Câu này trả lời ở Cần bạn trong app Soot; câu trả lời ở trang Kinh doanh không tới được đội xưởng.';

/** The owner's decision on the page: {closed} when the build is not this plugin's to follow any more, {again} when a
 * question was answered in the wrong place, {unsent} when an answer could not be written to an old build's ticket. */
async function applyDecision(b, deps, rt) {
  const { store, env, now } = deps;
  const got = await dataQuery(rt, businessTeam(env), 'handoffs', { filter: { opportunity: b.handoff }, limit: 1 });
  const h = got.rows?.find(r => r?.opportunity === b.handoff);
  if (!h) return {};
  if (h.state === 'released' || h.released_at) {
    // The owner said it is out: the business team already knows.
    const at = Number.isFinite(Date.parse(h.released_at)) ? new Date(h.released_at).toISOString() : iso(now);
    await store.update('builds', b.id, { state: 'released', detail: 'Đã phát hành.', released_at: at, pushed: 'shipped', pushed_detail: 'Đã phát hành.' });
    return { closed: 'released' };
  }
  if (h.state === 'task') {
    // Given to a person: nothing more is read or reported.
    if (b.state !== 'task') await store.update('builds', b.id, { state: 'task', detail: 'Bạn đã giao việc này cho người.' });
    return { closed: b.state === 'task' ? null : 'task' };
  }
  if (b.state === 'task') return { closed: null }; // back with Soot: builds_pull takes it from here
  // An answer is for one question: an older one never reaches a newer question.
  if (b.state !== 'asking' || h.state !== 'answered' || !h.answer || (h.answer_for ?? '') !== (b.asked ?? '')) return {};
  return sentOf(b) ? { again: true } : writeAnswer(env, b, h);
}

/** Where a build stands now: {s} (null when there is nothing to say), {why} when it cannot be read, {rights} when that is a missing grant. */
async function standing(b, deps, rt) {
  if (sentOf(b)) {
    // Done stays done: what is left is the owner's release.
    if (b.state === 'draft_ready' || b.state === 'delivered' || rt.skip) return { s: null };
    const got = await readWork(rt, deps.env, b.ticket, deps.fetchImpl);
    if (got.task) return { s: stateOfWork(got.task) };
    if (got.gone) return { s: { state: 'blocked', detail: 'Không còn thấy việc này ở đội xưởng. Bấm Thử lại để giao lại.' } };
    return { s: null, why: got.note ?? 'Soot không trả lời.', rights: got.why === 'no_rights' };
  }
  if (b.team_id || b.state === 'queued' || !isTicketId(b.ticket)) return { s: null };
  const got = await readTicket(deps.env, b, deps.now);
  if (got.why) return { s: null, why: got.why, note: !got.missing };
  return { s: got.s ?? (b.state === 'spawned' ? { state: 'starting', detail: STARTING } : null) };
}

export async function team_watch(input, deps) {
  const { store, env, now } = deps;
  const want = scopeProduct(input, env), mine = b => !want || productId(b.product) === want;
  const builds = (await store.query('builds', [inList('state', [...OPEN, 'task'])], { order: 'updated_at', desc: true, limit: 50 })).filter(mine);
  const changed = [], raise = [], settle = [], unsent = [], unread = [];
  const rt = builds.length ? runtimeOf(env, 'handoffs_unreadable') : { skip: true };
  if (builds.length && rt.skip) raise.push(rightsCard('Plugin không theo dõi được các bản dựng đang làm.', WATCH_RIGHTS));
  for (const b of builds) {
    let again = false;
    if (!rt.skip) {
      const d = await applyDecision(b, deps, rt);
      if (d.unsent) unsent.push({ ref: b.handoff, why: d.unsent });
      if (d.closed) {
        changed.push({ ref: b.handoff, state: d.closed }); settle.push(unstartedId(b), bothId(b));
        // The page offers it only for work that stopped, but someone may have started that again in the app.
        const work = d.closed === 'task' && sentOf(b) && b.ticket ? await readWork(rt, env, b.ticket, deps.fetchImpl) : {};
        if (work.task && !isUnfinished(work.task) && stateOfWork(work.task).state !== 'delivered') { settle.pop(); raise.push(bothCard(b)); }
      }
      if (d.closed !== undefined) continue;
      again = !!d.again;
    }
    const got = await standing(b, deps, rt);
    if (got.why) {
      unread.push({ ref: b.handoff, why: short(got.why, 200) });
      if (got.rights && !raise.some(c => c.id === WATCH_RIGHTS)) raise.push(rightsCard('Plugin không đọc được việc đã giao cho đội xưởng.', WATCH_RIGHTS));
      if (got.note && got.why !== b.detail) await store.update('builds', b.id, { detail: got.why });
    }
    let s = got.s;
    if (!s) continue;
    if (s.state === 'asking' && sentOf(b)) {
      // The same question under a new mark, so the page asks again instead of waiting for an answer that goes nowhere.
      if (again) s = { ...s, asked: `${s.asked}:${now}`, detail: short(`${MISPLACED} ${s.detail.replace(/^Hỏi chủ:\s*/, '')}`, 560) };
      else if (b.asked?.startsWith(`${s.asked}:`)) s = { ...s, asked: b.asked, detail: b.detail };
    }
    if (s.state === b.state && s.detail === b.detail && (s.asked ?? b.asked ?? null) === (b.asked ?? null)) continue;
    // Sent and going on is what "started" already said.
    if (b.state === 'spawned' && s.state === 'building' && s.detail === b.detail && sentOf(b)) continue;
    if (s.state !== b.state && ['draft_ready', 'spawned'].includes(b.state) && !sentOf(b)) settle.push(unstartedId(b));
    await store.update('builds', b.id, { state: s.state, detail: s.detail, ...(s.asked ? { asked: s.asked } : {}), ...(s.state === 'released' ? { released_at: iso(now) } : {}) });
    if (s.state !== b.state) changed.push({ ref: b.handoff, state: s.state });
  }
  // Tell the business team where each build stands (also the ones whose last report could not be sent).
  const sync = await pushEvents(deps, (await store.query('builds', [], { order: 'updated_at', desc: true, limit: 100 })).filter(mine));
  const late = { ...(unsent.length ? { answers_unsent: unsent } : {}), ...(unread.length ? { unread } : {}) };
  if (!changed.length && !raise.length && !settle.length && !sync.sent) return { done: true, ...(sync.unsent ? { events_unsent: sync.unsent } : {}), ...late };
  return { changed, ...(raise.length ? { raise: raise.slice(0, 8) } : {}), ...(changed.length && !raise.some(c => c.id === WATCH_RIGHTS) ? { settle: [...settle, WATCH_RIGHTS] } : settle.length ? { settle } : {}), ...(sync.sent || sync.unsent ? { events: sync } : {}), ...late, notify: false, wake: false };
}
