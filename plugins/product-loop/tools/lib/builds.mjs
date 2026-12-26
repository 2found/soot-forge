// builds_pull and pushEvents: the machine that has the products' code. The team that keeps the goals (the plugin
// small-business, on this machine or on an always-on server) records the owner's Go as an `approved` handoff that carries the
// requirement. builds_pull reads it, writes the requirement beside the tickets, opens the ticket, starts its autopilot
// session and keeps its own `builds` row. What happens is reported through that team's insert-only queue `handoff_events`
// (started, queued, progress, asking, stopped, handover, shipped, dropped). The other side never waits on this machine and
// never reaches it. The owner's Go is the only approval to build; pulling adds none, and nothing here commits, lands,
// releases, integrates or seals.
import { eq, iso, short, skippedFor } from './base.mjs';
import { businessTeam, dataInsert, dataQuery, runtimeOf } from './runtime.mjs';
import { holderOf, launchBuild } from './launch.mjs';
import { buildsHere, hasBuild, productId, scopeProduct } from './products.mjs';

const REF = /^OP-[0-9A-F]{8}$/;
/** A build's local state -> the event the business team is told about (draft_ready: the session does not exist yet, nothing to say). */
export const EVENT_OF = { queued: 'queued', spawned: 'started', starting: 'started', building: 'progress', asking: 'asking', blocked: 'stopped', delivered: 'handover', released: 'shipped', dropped: 'dropped' };
/** Events told again when what they say changed: a new question, a new line of progress. */
const RETOLD = ['progress', 'asking'];
const unreadable = (reason_code, detail) => ({ ok: true, skipped: true, reason_code, reason: 'data_failed', ...(detail ? { detail: short(detail, 200) } : {}), notify: false, wake: false });

async function upsertBuild(store, key, set) {
  const row = await store.one('builds', [eq('handoff', key)]);
  if (row) { await store.update('builds', row.id, set); return { ...row, ...set }; }
  const id = await store.insert('builds', { handoff: key, ...set });
  return { id, handoff: key, ...set };
}

/**
 * Tell the business team where each build stands: one `handoff_events` row per change (a `progress` row again only when its
 * detail changed). A row that could not be sent stays unsent (`pushed` behind `state`) and goes out on the next call.
 * {sent, unsent}. Without a runtime token nothing is sent and every pending row counts as unsent.
 */
export async function pushEvents(deps, rows, rt = runtimeOf(deps.env, 'events_unsendable')) {
  const { store, env, now } = deps;
  let sent = 0, unsent = 0;
  for (const b of rows) {
    const ev = EVENT_OF[b.state];
    // A question is told again when it is a new one, even with the same words.
    const detail = ev === 'asking' ? `${b.asked ?? ''} ${b.detail ?? ''}` : b.detail ?? null;
    if (!ev || (b.pushed === ev && (!RETOLD.includes(ev) || (b.pushed_detail ?? null) === detail))) continue;
    if (rt.skip) { unsent++; continue; }
    const row = { handoff: b.handoff, state: ev, ticket: b.ticket ?? null, asked: ev === 'asking' ? b.asked ?? '' : null, url: b.url ?? null, note: short(b.detail || b.note || '', 600) || null, at: iso(now), product: productId(b.product) };
    const r = await dataInsert(rt, businessTeam(env), 'handoff_events', row);
    if (r.error) { unsent++; continue; }
    await store.update('builds', b.id, { pushed: ev, pushed_detail: detail });
    sent++;
  }
  return { sent, unsent };
}

/**
 * builds_pull (the runtime with the repo): approved handoffs of the business team that no local build covers yet, and the
 * ones waiting here for their checkout (`queued`). One product (input, else the run's own; its PRODUCT_REPO comes from the
 * product's env overlay) or every one when none is named. A build is started again only when the owner sent it back:
 * "Thử lại" on one that stopped, or on one given to a person; it continues the same ticket. A build that could
 * not start and left no command to run by hand (`draft_ready`: no bbs, no ticket, an agent bbs refused) is tried on every pull.
 * Tool-only, no model, no approval of its own.
 */
const again = (had, state) => !had || ['no_repo', 'queued'].includes(had.state)
  // A draft with no command to run (no bbs, no ticket, an agent bbs refused) is tried again by itself: nobody could have started it by hand.
  || (had.state === 'draft_ready' && !had.command)
  || (state === 'approved' && (had.state === 'task' || (had.state === 'blocked' && had.pushed === 'stopped')));
export async function builds_pull(input, deps) {
  const { store, env } = deps;
  if (!hasBuild(env)) return skippedFor('PRODUCT_REPO');
  const rt = runtimeOf(env, 'handoffs_unreadable');
  if (rt.skip) return rt.skip;
  const want = scopeProduct(input, env);
  const rows = [], seen = new Set();
  for (const state of ['approved', 'queued']) {
    const got = await dataQuery(rt, businessTeam(env), 'handoffs', { filter: { state, ...(want ? { product: want } : {}) }, limit: 50 });
    if (got.error) return unreadable('handoffs_unreadable', got.error);
    for (const r of got.rows) if (!seen.has(r?.opportunity)) { seen.add(r?.opportunity); rows.push(r); }
  }
  // The oldest Go first: it takes a free checkout, the rest wait their turn.
  rows.sort((a, b) => String(a?.created_at ?? '').localeCompare(String(b?.created_at ?? '')));
  const started = [], skipped = [], failed = [];
  for (const h of rows) {
    const key = h?.opportunity;
    const product = productId(h?.product);
    const requirement = typeof h?.requirement === 'string' ? h.requirement : '';
    if (typeof key !== 'string' || !REF.test(key)) { skipped.push({ why: 'bad_key' }); continue; }
    // A repo belongs to one product: a row of another product, or one that is not approved, is never built here.
    if ((want && product !== want) || !buildsHere(env, product)) { skipped.push({ handoff: key, why: 'other_product' }); continue; }
    if (h.state !== 'approved' && h.state !== 'queued') { skipped.push({ handoff: key, why: 'not_approved' }); continue; }
    if (!requirement.startsWith('# REQ-') || requirement.length > 20_000) { skipped.push({ handoff: key, why: 'bad_requirement' }); continue; }
    const had = await store.one('builds', [eq('handoff', key)]);
    if (!again(had, h.state)) { skipped.push({ handoff: key, why: 'already_pulled' }); continue; }
    const out = await launchBuild({ ref: key, requirement, product, ticket: had?.ticket ?? null }, { env, holder: repo => holderOf(store, repo, key) });
    const title = short((/^# REQ-OP-[0-9A-F]{8}: (.+)$/m.exec(requirement) ?? [])[1] ?? key, 140);
    // Still waiting for the same checkout, or still not startable for the same reason: nothing new to keep or to tell
    // (and the reminder for a build that never started keeps counting from the first try).
    if (out.state === 'queued' && had?.state === 'queued' && out.note === had.note) { skipped.push({ handoff: key, why: 'checkout_busy' }); continue; }
    if (out.state === 'draft_ready' && had?.state === 'draft_ready' && out.note === had.note) { skipped.push({ handoff: key, why: 'not_ready' }); continue; }
    const row = await upsertBuild(store, key, { product, title, ...out, asked: null, released_at: null, pushed: null, pushed_detail: null });
    if (out.state === 'no_repo') { failed.push({ handoff: key, why: 'no_repo', note: out.note }); continue; }
    started.push({ handoff: key, state: out.state });
    await pushEvents(deps, [row], rt);
  }
  if (!started.length && !failed.length) return { done: true, ...(skipped.length ? { skipped } : {}) };
  // A repo that cannot be written is a setup problem a person must fix; a started or drafted build is quiet (the Mac watches it).
  const loud = failed.length > 0;
  return { started, failed, skipped, notify: loud, wake: loud };
}
