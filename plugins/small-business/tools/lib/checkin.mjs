// goals_checkin: the weekly scoreboard -> check-in step. It reads the stored board (scoreboard_sync writes it from the
// product's address, metrics_record from a Soot), so one chain, scoreboard_sync then goals_checkin, serves every kind of
// source. Every active goal whose metric ref names a board number gets its reading once per period. A ref is
// `<product>:<key>` or `small-business:<key>` (the goal's own product; `company-loop:<key>` is the older spelling).
// Guardrail refs are read, never recorded: a breached one raises a card for its period and wakes the team once; back
// inside its limit, the card settles. A goal whose last day the numbers now cover is closed here with its score: nobody has
// to remember it, and it no longer stands beside the goal that follows it. board_read is the same board for a Soot that answers a question.
import { createHash } from 'node:crypto';
import { eq, fail, getState, ictDay, iso, lastSevenDays, setState, short, validDate } from './base.mjs';
import { boardCache, fetchBoard, isStale, resolveRef, tileOf } from './board.mjs';
import { hostProduct, keyFor, ownSource, scopeProduct, syncKey } from './products.mjs';
import { breaks, goalOf } from './rules.mjs';
import { PAGE } from './cards.mjs';
import { paceOf } from './pace.mjs';

/** A measurement is not a forecast; the team overrides the confidence at the Friday check-in. */
export const AUTO_CONFIDENCE = 5;
export const MAX_BOARD_DAYS = 92;
const fmt = n => String(Math.round(n * 100) / 100);

const groupOf = (g, r) => { const plain = `sb:guardrail:${g.id}:${r.ref}`; return plain.length <= 100 && /^[A-Za-z0-9:._@-]+$/.test(plain) ? plain : `sb:guardrail:${createHash('sha256').update(`${g.id}\0${r.ref}`).digest('hex').slice(0, 24)}`; };

function guardCard(g, r, tile, board) {
  const side = r.good === 'down' ? 'vượt trần' : 'dưới sàn';
  return {
    ...PAGE, id: `${groupOf(g, r)}:${board.from}..${board.to}`, group: groupOf(g, r),
    title: short(`${tile.label} ${side}: ${fmt(tile.value)} (giới hạn ${fmt(r.limit)})`, 200),
    why: short(`Mục tiêu "${short(g.title, 80)}" có ngưỡng an toàn: ${tile.label} ${r.good === 'down' ? 'không quá' : 'không dưới'} ${fmt(r.limit)}. Bảng số kỳ ${board.from} đến ${board.to} ghi ${fmt(tile.value)}. Đội của mục tiêu xem nguyên nhân và đề xuất cách xử lý; số về lại trong ngưỡng thì thẻ tự đóng.`, 1500),
  };
}

export async function goals_checkin(input, deps) {
  const { store, now, env } = deps;
  const want = scopeProduct(input, env), host = await hostProduct(store, null);
  const boards = boardCache(store, env, host);
  const goals = (await store.query('goals', [eq('status', 'active'), ...(want ? [eq('project', want)] : [])], { limit: 500 })).map(goalOf);
  /** A ref as {ref, tile, board} or {why}. A ref that names a product with no numbers is not this scoreboard's. */
  const read = async (ref, own) => {
    const at = resolveRef(ref, own);
    if (!at) return { why: 'not_scoreboard_ref' };
    const board = await boards(at.product);
    if (!board) return { why: at.product === own ? 'no_numbers_for_product' : 'not_scoreboard_ref' };
    const tile = tileOf(board, at.key);
    return Number.isFinite(tile?.value) ? { board, tile, product: at.product } : { why: 'metric_not_in_board' };
  };
  const checked = [], skipped = [], guardrails = [], raise = [], settle = [], closed = [];
  let woke = false;
  /** Its last day is past and the board reaches it: the goal is done, scored by how far it came from baseline to target. */
  const closeEnded = async (g, tile, board) => {
    if (input.dry_run || g.level === 'direction' || !g.end || g.end >= ictDay(now) || board.to < g.end) return;
    const score = paceOf(g, tile.value, ictDay(now)).progress;
    if (await store.update('goals', [eq('id', g.id), eq('revision', g.revision)], { status: 'done', score, revision: g.revision + 1 }) > 0) closed.push({ goal: g.id, title: g.title, value: tile.value, score });
  };
  for (const g of goals) {
    const own = g.project || host;
    for (const r of g.guardrails) {
      const { board, tile } = await read(r.ref, own);
      if (!tile) continue;
      const breached = breaks(r, tile.value);
      guardrails.push({ goal: g.id, ref: r.ref, value: tile.value, limit: r.limit, breached });
      if (input.dry_run) continue;
      const group = groupOf(g, r), period = `${board.from}..${board.to}`;
      if (!breached) { settle.push(group); continue; }
      raise.push(guardCard(g, r, tile, board));
      if (await getState(store, group) !== period) { await setState(store, group, period); woke = true; }
    }
    const { board, tile, product, why } = await read(g.metric?.ref, own);
    if (why) { skipped.push({ goal: g.id, ...(why === 'not_scoreboard_ref' ? {} : { ref: g.metric.ref }), why }); continue; }
    const ref = g.metric.ref, period = `${board.from}..${board.to}`, mark = `bảng số ${product} ${period}`;
    if (g.start && board.to < g.start) { skipped.push({ goal: g.id, ref, why: 'period_before_start' }); continue; }
    if (isStale(board.to, now)) { skipped.push({ goal: g.id, ref, why: 'board_stale', period }); continue; }
    if (typeof g.last_checkin?.note === 'string' && g.last_checkin.note.startsWith(mark)) { skipped.push({ goal: g.id, ref, why: 'already_checked_in' }); await closeEnded(g, tile, board); continue; }
    if (input.dry_run) { checked.push({ goal: g.id, ref, value: tile.value, period, dry_run: true }); continue; }
    const note = short(`${mark}: ${fmt(tile.value)}${Number.isFinite(tile.previous) ? ` (kỳ trước ${fmt(tile.previous)})` : ''}`, 300), at = iso(now);
    await store.insert('checkins', { goal: g.id, value: tile.value, confidence: AUTO_CONFIDENCE, note, author: 'scoreboard', at });
    await store.update('goals', g.id, { last_checkin: { at, value: tile.value, confidence: AUTO_CONFIDENCE, note, by: 'scoreboard' } });
    checked.push({ goal: g.id, ref, value: tile.value, period });
    await closeEnded(g, tile, board);
  }
  const why = {};
  for (const x of skipped) why[x.why] = (why[x.why] ?? 0) + 1;
  const summary = [`ghi số ${checked.length} mục tiêu`, ...(closed.length ? [`chốt ${closed.length} mục tiêu hết hạn`] : []), ...(skipped.length ? [`bỏ qua ${skipped.length} (${Object.entries(why).map(([k, n]) => `${k} ${n}`).join(', ')})`] : [])].join('; ');
  const cards = { ...(raise.length ? { raise: raise.slice(0, 8) } : {}), ...(settle.length ? { settle } : {}) };
  // Nothing could be read at all: a skip with its reason, never a quiet "already checked in".
  const missing = skipped.find(x => ['no_numbers_for_product', 'metric_not_in_board', 'board_stale'].includes(x.why));
  if (!woke && !checked.length && missing) return { ok: true, skipped: true, reason_code: missing.why, summary, at: iso(now), checked, skipped_goals: skipped, guardrails, ...cards, notify: false, wake: false };
  return { ...(woke ? {} : { done: true }), summary, at: iso(now), checked, ...(closed.length ? { closed } : {}), skipped, guardrails, ...cards, notify: woke, wake: woke };
}

/** The period of a board_read, or undefined for the default. */
function periodOf({ from, to }) {
  if (from === undefined && to === undefined) return undefined;
  if (!validDate(String(from)) || !validDate(String(to))) fail('invalid_request', 'from and to are both days, YYYY-MM-DD.');
  if (to < from) fail('invalid_request', 'from is on or before to.');
  if ((Date.parse(to) - Date.parse(from)) / 86_400_000 + 1 > MAX_BOARD_DAYS) fail('invalid_request', `A period is at most ${MAX_BOARD_DAYS} days.`);
  return { from, to };
}

const num = v => (Number.isFinite(v) ? v : null);
/** board_read: one product's numbers for one period, read only: from its own address when it has one, else the stored
 * board. The first source of a sales answer for a business that has a scoreboard; aggregates, never a person. */
export async function board_read(input, deps) {
  const { store, env, now } = deps;
  const product = scopeProduct(input, env);
  if (!product) fail('needs_product', 'board_read reads one product\'s scoreboard: run it for a product.');
  const period = periodOf(input);
  const source = ownSource(deps, product);
  let refused = null;
  if (source) {
    const got = await fetchBoard(deps, source, keyFor(env), period ?? lastSevenDays(now));
    if (got.board) {
      const metrics = {};
      for (const [key, m] of Object.entries(got.board.metrics)) {
        if (!/^[a-z][a-z0-9_]{0,47}$/.test(key)) continue;
        metrics[key] = { value: num(m.value), previous: num(m.previous), ...(m.label ? { label: short(m.label, 80) } : {}), ...(m.unit ? { unit: short(m.unit, 16) } : {}), ...(m.good ? { good: m.good === 'down' ? 'down' : 'up' } : {}) };
      }
      const { from, to } = got.board.range;
      return { available: true, product, from, to, ...(isStale(to, now) ? { stale: true } : {}), metrics, source: 'scoreboard' };
    }
    refused = got.error.code;
  }
  const host = await hostProduct(store, null);
  const board = await boardCache(store, env, host)(product);
  // The stored board is one period: it answers for the newest week, or for exactly the days asked.
  if (board && (!period || (period.from === board.from && period.to === board.to))) {
    const metrics = Object.fromEntries(board.tiles.map(t => [t.key, { value: t.value, previous: t.previous, label: t.label, unit: t.unit, good: t.good }]));
    return { available: true, product, from: board.from, to: board.to, ...(isStale(board.to, now) ? { stale: true } : {}), ...(refused ? { live_error: refused } : {}), metrics, source: 'stored' };
  }
  if (refused) return { available: false, product, reason_code: `board_${refused}`, summary: `không đọc được bảng số ${product}: ${refused}` };
  if (board) return { available: false, product, reason_code: 'period_not_stored', stored: { from: board.from, to: board.to }, summary: `chỉ có số kỳ ${board.from} đến ${board.to}` };
  const sync = await getState(store, syncKey(product));
  return { available: false, product, reason_code: sync?.ok === false ? `board_${sync.code}` : 'optional_setting', key: 'SCOREBOARD_URL', summary: 'sản phẩm này chưa có bảng số: dùng file xuất hoặc số người chủ đưa' };
}
