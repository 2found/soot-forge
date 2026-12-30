// handoff_events_apply: what the plugin that builds said about the owner's Go. A Go on a product opportunity is an
// `approved` handoff that carries the requirement (handoff.mjs). The machine that has the factory runs the plugin
// product-loop, which gives it to the factory and reports back through this team's insert-only queue `handoff_events` (started,
// queued, progress, asking, stopped, handover, shipped, dropped). This folds those events into `handoffs`, raises the
// owner's cards and closes what they marked shipped. The owner answers on the page here; the answer waits on the handoff
// row (`answer`, `answer_note`, `answer_for`) until that machine reads it. Nothing here reaches the other machine.
import { eq, inList, iso, short } from './base.mjs';
import { readQueue } from './queue.mjs';
import { HOLDING } from './handoff.mjs';
import { productId, scopeProduct } from './products.mjs';
import { queueTopic } from './topics.mjs';
import { applyTopicEvents } from './topic-events.mjs';
import { CARD, CARD_OF, askGroup, inNeeds } from './cards.mjs';

/** An event -> the handoff state the server shows (`failed` is what older builds wrote for a team that broke). */
export const HANDOFF_OF = { queued: 'queued', started: 'spawned', progress: 'building', asking: 'asking', stopped: 'blocked', handover: 'delivered', shipped: 'released', dropped: 'dropped', failed: 'blocked' };
/** Handoff states no event moves: shipped, stopped by the owner, or given to a person (the person closes it). */
const CLOSED = ['released', 'dropped', 'task'];

/** A shipped requirement: the outcome the Lead records, and one launch topic for the marketing plan when the opportunity
 * names what customers would search for (`query`). A fix nobody searches for is not a post. */
export async function shipped(store, ref) {
  const opp = await store.one('opportunities', [eq('ref', ref)]);
  if (opp?.query) await queueTopic(store, opp, 'launch', `Tính năng mới đã ra: ${opp.title}`, opp.query);
  return { id: 'requirement_shipped', count: 1, ref: `req:${ref}` };
}

/**
 * handoff_events_apply (the runtime that decided): fold the `handoff_events` queue into `handoffs`, in order, each event
 * once. A handoff that is shipped, dropped or with a person is not moved. A question (`asking`) waits for the owner's
 * answer on the page; the same question is not asked again while its answer is on the way to the workshop. Then the
 * owner's side of a build the workshop runs: "Đã phát hành" on the page (or a `shipped` event) records
 * `requirement_shipped` and queues the launch topic once, as a local release would, and each thing owed is one Cần bạn card
 * (a question of an older build, a build to ship, one that stopped), settled when the handoff moves on.
 * The queue is insert-only and read once (queue.mjs). Marketing's `topic_events` are folded into `topics` in the same call.
 */
export async function handoff_events_apply(input, deps) {
  const { store, now } = deps;
  const want = scopeProduct(input, deps.env);
  const events = await readQueue(store, 'handoff_events');
  const changed = [], outcomes = [], skipped = [], raise = [], settle = [];
  const cardOf = h => ({ ...h, key: h.opportunity });
  for (const ev of events.rows) {
    const mapped = HANDOFF_OF[ev.state];
    const h = typeof ev.handoff === 'string' ? await store.one('handoffs', [eq('opportunity', ev.handoff)]) : null;
    if (!mapped || !h) { skipped.push({ handoff: ev.handoff ?? null, why: !mapped ? 'bad_state' : 'unknown_handoff' }); continue; }
    if (ev.product && h.product && ev.product !== h.product) { skipped.push({ handoff: h.opportunity, why: 'other_product' }); continue; }
    if (want && productId(h.product) !== want) continue;
    // Closed, or marked shipped by the owner and about to close: the build runtime's events no longer move it.
    if (CLOSED.includes(h.state) || h.released_at) continue;
    const asked = mapped === 'asking' ? String(ev.asked ?? '') : null;
    if (mapped === 'asking' && h.state === 'answered' && (h.answer_for ?? '') === asked) continue;
    const at = Number.isFinite(Date.parse(ev.at)) ? new Date(ev.at).toISOString() : iso(now);
    const note = ev.note ? short(ev.note, 600) : null;
    const set = { state: mapped, ticket: ev.ticket || h.ticket || null, detail: ev.state === 'failed' ? short(`Phiên dựng báo lỗi: ${note ?? 'không rõ'}`, 300) : note ?? h.detail ?? null,
      ...(mapped === 'queued' && note ? { note } : {}), ...(mapped === 'asking' ? { asked, answer: null, answer_note: null, answer_for: null } : {}),
      ...(ev.url ? { url: short(ev.url, 300) } : {}), ...(mapped === 'released' ? { released_at: at } : {}) };
    if (set.state === h.state && set.detail === h.detail && set.ticket === (h.ticket ?? null) && (asked ?? h.asked ?? null) === (h.asked ?? null) && !set.url) continue;
    await store.update('handoffs', h.id, set);
    if (mapped !== h.state && CARD_OF[h.state]) settle.push(CARD_OF[h.state](cardOf(h)));
    changed.push({ ref: h.opportunity, state: mapped });
    if (mapped === 'released') outcomes.push(await shipped(store, h.opportunity));
  }
  await events.done();
  // What Marketing on another machine did with the topics comes the same way, on its own queue.
  const topics = await applyTopicEvents(deps, want);
  changed.push(...topics.changed); skipped.push(...topics.skipped);
  // The owner's side of every open build.
  const open = (await store.query('handoffs', [inList('state', [...HOLDING, 'queued'])], { order: 'updated_at', desc: true, limit: 100 })).filter(h => !want || productId(h.product) === want);
  for (const h of open) {
    if (h.released_at) {
      await store.update('handoffs', h.id, { state: 'released', detail: 'Đã phát hành.' });
      if (CARD_OF[h.state]) settle.push(CARD_OF[h.state](cardOf(h)));
      changed.push({ ref: h.opportunity, state: 'released' });
      outcomes.push(await shipped(store, h.opportunity));
      continue;
    }
    if (h.state === 'answered') { settle.push(askGroup(cardOf(h))); continue; }
    if (!CARD[h.state] || (h.state === 'asking' && inNeeds(h))) continue;
    const title = (await store.one('opportunities', [eq('ref', h.opportunity)]))?.title ?? h.opportunity;
    raise.push(CARD[h.state](cardOf(h), title));
  }
  const cards = { ...(raise.length ? { raise } : {}), ...(settle.length ? { settle } : {}) };
  if (!changed.length && !raise.length && !settle.length) return { done: true, ...(skipped.length ? { skipped } : {}) };
  const loud = outcomes.length > 0;
  return { changed, ...(outcomes.length ? { outcomes } : {}), ...cards, ...(skipped.length ? { skipped } : {}), notify: loud, wake: loud };
}
