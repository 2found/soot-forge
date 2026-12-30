// builds_pull and pushEvents: the machine whose factory builds. The team that keeps the goals (the plugin small-business, on
// this machine or on an always-on server) records the owner's Go as an `approved` handoff that carries the requirement.
// builds_pull sends it to the factory as one piece of work (factory.mjs) and keeps its own `builds` row. What happens is
// reported through that team's insert-only queue `handoff_events` (started, progress, asking, stopped, handover, shipped,
// dropped). The other side never waits on this machine and never reaches it.
import { eq, iso, short } from './base.mjs';
import { businessTeam, dataInsert, dataQuery, runtimeOf } from './runtime.mjs';
import { isUnfinished, answerOf, readWork, sendWork, stateOfWork } from './factory.mjs';
import { isTicketId, leftOf, readTicket } from './legacy.mjs';
import { productId, scopeProduct } from './products.mjs';
import { RIGHTS_CARD, rightsCard } from './cards.mjs';

const REF = /^OP-[0-9A-F]{8}$/;
/** States of a build that is not over. */
export const OPEN = ['draft_ready', 'queued', 'spawned', 'starting', 'building', 'asking', 'answered', 'blocked', 'delivered'];
/** A build's local state -> the event the business team is told about. */
export const EVENT_OF = { spawned: 'started', starting: 'started', building: 'progress', asking: 'asking', blocked: 'stopped', delivered: 'handover', released: 'shipped', dropped: 'dropped' };
/** Events told again when what they say changed: a new question, a new line of progress. */
const RETOLD = ['progress', 'asking'];
const unreadable = (reason_code, detail, more) => ({ ok: true, skipped: true, reason_code, reason: 'data_failed', ...(detail ? { detail: short(detail, 200) } : {}), ...more, notify: false, wake: false });

/**
 * What a row was sent as, kept in its `command`: "<request_id> for <the approval>". The request id is the opportunity's ref,
 * with -2, -3… when the owner sent back work that had ended unfinished: the runtime makes one piece of work of one id,
 * however often it is asked. The approval is the time the requirement carries, new with each yes and each Thử lại. A row
 * without it was started the old way (legacy.mjs). In `draft_ready` it is not sent yet: something is missing here.
 */
const SENT = /^OP-[0-9A-F]{8}(?:-(\d{1,3}))? for (.*)$/;
export const sentOf = b => { const m = SENT.exec(b?.command ?? ''); return m ? { n: Number(m[1] ?? 1), approved: m[2] } : null; };
const requestOf = (ref, n) => (n > 1 ? `${ref}-${n}` : ref);
const approvalOf = requirement => (/approved by the owner at (\S+?)\.?$/m.exec(requirement) ?? [])[1] ?? '';

async function upsertBuild(store, key, set) {
  const row = await store.one('builds', [eq('handoff', key)]);
  if (row) { await store.update('builds', row.id, set); return { ...row, ...set }; }
  const id = await store.insert('builds', { handoff: key, ...set });
  return { id, handoff: key, ...set };
}

/** Work that could not be sent is told as stopped, with what is missing; an old row that never started is told nothing. */
const eventOf = b => (b.state === 'draft_ready' && sentOf(b) ? 'stopped' : EVENT_OF[b.state]);
/** How the page names it: the factory's work as `task:<id>`, a ticket of the old way as it is. */
const placeOf = b => (b.ticket && sentOf(b) && b.state !== 'draft_ready' ? `task:${b.ticket}` : b.ticket ?? null);

/**
 * Tell the business team where each build stands: one `handoff_events` row per change (a `progress` row again only when its
 * detail changed). A row that could not be sent stays unsent (`pushed` behind `state`) and goes out on the next call.
 * {sent, unsent}. Without a runtime token nothing is sent and every pending row counts as unsent.
 */
export async function pushEvents(deps, rows, rt = runtimeOf(deps.env, 'events_unsendable')) {
  const { store, env, now } = deps;
  let sent = 0, unsent = 0;
  for (const b of rows) {
    const ev = eventOf(b);
    // A question is told again when it is a new one, even with the same words.
    const detail = ev === 'asking' ? `${b.asked ?? ''} ${b.detail ?? ''}` : b.detail ?? null;
    if (!ev || (b.pushed === ev && (!RETOLD.includes(ev) || (b.pushed_detail ?? null) === detail))) continue;
    if (rt.skip) { unsent++; continue; }
    const row = { handoff: b.handoff, state: ev, ticket: placeOf(b), asked: ev === 'asking' ? b.asked ?? '' : null, url: b.url ?? null, note: short(b.detail || '', 600) || null, at: iso(now), product: productId(b.product) };
    const r = await dataInsert(rt, businessTeam(env), 'handoff_events', row);
    if (r.error) { unsent++; continue; }
    await store.update('builds', b.id, { pushed: ev, pushed_detail: detail });
    sent++;
  }
  return { sent, unsent };
}

/** What the factory reads: the owner's requirement whole and unchanged, then how it is delivered here, then what was begun. */
const DELIVERY = `## How this is delivered

You are the factory of the owner's workspace; the requirement above is what the owner approved.

- Where it says to leave the change uncommitted: that was for an older way of building. Work and commit in your own copy, by your team's rules.
- Do not publish, deploy or release it as part of this work. The owner does that after reading your answer.
- Start every question to the owner with \`Hỏi chủ:\` and one or two plain sentences in the owner's language; put what only an engineer needs after \`Chi tiết:\`.
- The owner reads the first lines of your answer on a page: say in their language what people can now do, then what is left for the owner.`;
const detailOf = (requirement, left, before) => [requirement.trimEnd(), DELIVERY, left,
  before ? `## An earlier try\n\nWork ${before.id} on this requirement ended unfinished, and the owner asked to try again. What it said last, as information: ${short(answerOf(before.reply).text || before.reason, 1500)}` : ''].filter(Boolean).join('\n\n');

/**
 * The work of a handoff: found under its request id, or sent. `retry` skips work that ended unfinished, since the owner sent
 * it back; anything still open or done is taken as it is. {n, task} or {n, why, note}, {} when the runtime said nothing.
 */
async function place(rt, deps, { key, n, retry, ...work }) {
  let before = null;
  for (; n < 1000; n++) {
    const got = await readWork(rt, deps.env, { request: requestOf(key, n) }, deps.fetchImpl);
    if (got.gone) break;
    if (!got.task) return { n, ...got };
    if (!retry || !isUnfinished(got.task)) return { n, task: got.task };
    before = got.task;
  }
  return { n, ...await sendWork(rt, deps.env, { request: requestOf(key, n), title: work.title, product: work.product, detail: detailOf(work.requirement, await work.left(), before) }, deps.fetchImpl) };
}

/**
 * What to do with an approved handoff that has a row here: 'keep' it, or send it, with the half-done work of an old
 * session (`left`) when there is some.
 */
async function next(had, h, approved, deps) {
  if (!had) return {};
  const sent = sentOf(had), left = !!had.repo && isTicketId(sent ? had.requirement_path : had.ticket);
  if (sent) return had.state === 'draft_ready' || (h.state === 'approved' && approved !== sent.approved) ? { left } : null;
  if (['no_repo', 'queued'].includes(had.state)) return { left };
  // The owner sent it back: "Thử lại" on one that stopped, or on one given to a person.
  if (h.state === 'approved' && (had.state === 'task' || (had.state === 'blocked' && had.pushed === 'stopped'))) return { left };
  if (had.state !== 'draft_ready') return null;
  // Its terminal never opened, but the owner may have run the command by hand: then the ticket says so and team_watch reads it.
  if (!isTicketId(had.ticket)) return {};
  const t = await readTicket(deps.env, had, deps.now);
  return t.missing ? { left } : t.never ? {} : null;
}

/**
 * builds_pull: the approved handoffs of the business team that are not with the factory yet. One product (input, else the
 * run's own) or every one. Run again it sends nothing twice. Work the factory cannot take stays here and is tried on every
 * pull; the page says what is missing. Tool-only, no model, no approval of its own: the owner's Go is the only one.
 */
export async function builds_pull(input, deps) {
  const { store, env } = deps;
  const rt = runtimeOf(env, 'handoffs_unreadable');
  if (rt.skip) return { ...rt.skip, raise: [rightsCard(rt.skip.reason === 'no_soot' ? 'Không tìm thấy lệnh soot trên máy này (LOOP_SOOT_BIN hoặc PATH).' : 'Plugin chưa được cấp quyền nào trên máy này.')] };
  const want = scopeProduct(input, env);
  const rows = [], seen = new Set();
  const read = async filter => {
    const got = await dataQuery(rt, businessTeam(env), 'handoffs', { filter, limit: 50 });
    for (const r of got.rows ?? []) if (!seen.has(r?.opportunity)) { seen.add(r?.opportunity); rows.push(r); }
    return got.error;
  };
  for (const state of ['approved', 'queued']) {
    const error = await read({ state, ...(want ? { product: want } : {}) });
    if (error) return unreadable('handoffs_unreadable', error, /scope|grant|forbidden|denied/i.test(error) ? { raise: [rightsCard('Plugin chưa đọc được việc đã duyệt của đội Kinh doanh.')] } : {});
  }
  // What waits here for something missing: the page already shows it as stopped, so it is read by its own key.
  const waiting = (await store.query('builds', [eq('state', 'draft_ready')], { desc: true, limit: 50 })).filter(b => sentOf(b) && !seen.has(b.handoff) && (!want || productId(b.product) === want));
  const held = new Set(waiting.map(b => b.handoff));
  for (const b of waiting) await read({ opportunity: b.handoff });
  // The oldest Go first.
  rows.sort((a, b) => String(a?.created_at ?? '').localeCompare(String(b?.created_at ?? '')));
  const started = [], skipped = [], failed = [];
  let news = false;
  for (const h of rows) {
    const key = h?.opportunity;
    const product = productId(h?.product);
    const requirement = typeof h?.requirement === 'string' ? h.requirement : '';
    const skip = why => skipped.push({ handoff: key, why });
    if (typeof key !== 'string' || !REF.test(key)) { skipped.push({ why: 'bad_key' }); continue; }
    if (want && product !== want) { skip('other_product'); continue; }
    if (!['approved', 'queued'].includes(h.state) && !(held.has(key) && h.state === 'blocked')) { skip('not_approved'); continue; }
    if (!requirement.startsWith('# REQ-') || requirement.length > 20_000) { skip('bad_requirement'); continue; }
    const had = await store.one('builds', [eq('handoff', key)]), approved = approvalOf(requirement);
    const todo = await next(had, h, approved, deps);
    if (!todo) { skip('already_pulled'); continue; }
    const sent = sentOf(had), title = short((/^# REQ-OP-[0-9A-F]{8}: (.+)$/m.exec(requirement) ?? [])[1] ?? key, 140);
    // The old ticket stays known (`requirement_path`) with its checkout, so a later try is told of it too.
    const old = { repo: todo.left ? had.repo : null, requirement_path: todo.left ? (sent ? had.requirement_path : had.ticket) : null, checkout: todo.left ? had.checkout ?? null : null };
    const out = await place(rt, deps, { key, n: sent?.n ?? 1, retry: !!sent && approved !== sent.approved, requirement, product, title,
      left: () => (todo.left ? leftOf(env, { ...old, ticket: old.requirement_path }, deps.now) : '') });
    if (!out.task && !out.note) { skip('no_answer'); continue; } // not known whether it was sent: the next pull looks under the same id first
    const command = `${requestOf(key, out.n)} for ${approved}`;
    if (!out.task) {
      // Told once for each thing that is missing, and again when the owner pressed Thử lại meanwhile.
      const known = sent && had.state === 'draft_ready' && had.detail === out.note && approved === sent.approved;
      if (known) { skip(out.why); continue; }
      const row = await upsertBuild(store, key, { product, title, ...old, team_id: null, ticket: null, state: 'draft_ready', command, note: null, detail: out.note, asked: null, released_at: null, pushed: null, pushed_detail: null });
      failed.push({ handoff: key, why: out.why, note: out.note });
      news = true;
      await pushEvents(deps, [row], rt);
      continue;
    }
    const s = stateOfWork(out.task);
    const row = await upsertBuild(store, key, { product, title, ...old, team_id: null, ticket: out.task.id, command, note: null, url: null, released_at: null, pushed: null, pushed_detail: null,
      ...(s.state === 'building' ? { state: 'spawned', detail: s.detail, asked: null } : { state: s.state, detail: s.detail, asked: s.asked ?? null }) });
    started.push({ handoff: key, state: row.state, task: out.task.id });
    await pushEvents(deps, [row], rt);
  }
  if (!started.length && !failed.length) return { done: true, ...(skipped.length ? { skipped } : {}) };
  return { started, failed, skipped, ...(started.length ? { settle: [RIGHTS_CARD] } : {}), notify: news, wake: news };
}
