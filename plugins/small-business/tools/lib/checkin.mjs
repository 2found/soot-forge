// goals_checkin: the weekly scoreboard -> check-in step. It reads the stored board (scoreboard_sync writes it from the
// address in the settings, metrics_record from a Soot), so one chain, scoreboard_sync then goals_checkin, serves every kind of
// source. Every active goal whose metric ref names a board number (`small-business:<key>`) gets its reading once per period.
// A goal that falls behind its pace wakes the team once, and again only after it caught up and fell behind anew.
// Guardrail refs are read, never recorded: a breached one wakes the team once for its period. The team finds the cause
// and asks the owner only for what the owner decides: a number past its limit is nothing they can press, so it is no card. A goal whose last day the numbers now cover is closed here with its score: nobody has
// to remember it, and it no longer stands beside the goal that follows it. board_read is the same board for a Soot that answers a question.
import { createHash } from 'node:crypto';
import { eq, fail, getState, ictDay, iso, lastSevenDays, setState, short, validDate } from './base.mjs';
import { boardFor, fetchBoard, isStale, resolveRef, tileOf } from './board.mjs';
import { SYNC } from './board-sync.mjs';
import { breaks, goalOf } from './rules.mjs';
import { paceOf } from './pace.mjs';

/** A measurement is not a forecast; the team overrides the confidence at the Friday check-in. */
export const AUTO_CONFIDENCE = 5;
export const MAX_BOARD_DAYS = 92;
const fmt = n => String(Math.round(n * 100) / 100);

/** What the wake is about, in words: the text of a team's repeat is a copy that may be older than this step. */
const lineOf = b => `${b.title}: ${fmt(b.value)}, cần ${fmt(b.target)}${b.days_left === null ? '' : `, còn ${b.days_left} ngày`}`;
const NEXT = 'Find why the number at the top of `behind` is behind, start the one task that helps it most now, and say in one line which goal, how far, and what was started. Ask the owner only for what the owner decides. Change no goal.';
const groupOf = (g, r) => { const plain = `sb:guardrail:${g.id}:${r.ref}`; return plain.length <= 100 && /^[A-Za-z0-9:._@-]+$/.test(plain) ? plain : `sb:guardrail:${createHash('sha256').update(`${g.id}\0${r.ref}`).digest('hex').slice(0, 24)}`; };

export async function goals_checkin(input, deps) {
  const { store, now, env } = deps;
  const board = await boardFor(store, env), period = board && `${board.from}..${board.to}`;
  const goals = (await store.query('goals', [eq('status', 'active')], { limit: 500 })).map(goalOf);
  /** A ref as {tile} or {why}. */
  const read = ref => {
    const key = resolveRef(ref);
    if (!key) return { why: 'not_scoreboard_ref' };
    if (!board) return { why: 'no_numbers' };
    const tile = tileOf(board, key);
    return Number.isFinite(tile?.value) ? { tile } : { why: 'metric_not_in_board' };
  };
  const checked = [], skipped = [], guardrails = [], settle = [], closed = [], behind = [];
  let woke = false;
  /** Its last day is past and the board reaches it: the goal is done, scored by how far it came from baseline to target. */
  const closeEnded = async (g, tile) => {
    if (input.dry_run || g.level === 'direction' || !g.end || g.end >= ictDay(now) || board.to < g.end) return;
    const score = paceOf(g, tile.value, ictDay(now)).progress;
    if (await store.update('goals', [eq('id', g.id), eq('revision', g.revision)], { status: 'done', score, revision: g.revision + 1 }) > 0) closed.push({ goal: g.id, title: g.title, value: tile.value, score });
  };
  /** Told once when it falls behind; a goal back on its pace may be told again. */
  const watchPace = async (g, tile) => {
    if (input.dry_run || g.level === 'direction') return;
    const pace = paceOf(g, tile.value, ictDay(now)), key = `sb:behind:${g.id}`, told = await getState(store, key);
    if (pace.state === 'behind' && !told) { await setState(store, key, period); behind.push({ goal: g.id, title: g.title, value: tile.value, target: g.metric.target, days_left: pace.days_left }); woke = true; }
    if (told && ['on_track', 'reached'].includes(pace.state)) await setState(store, key, null);
  };
  for (const g of goals) {
    for (const r of g.guardrails) {
      const { tile } = read(r.ref);
      if (!tile) continue;
      const breached = breaks(r, tile.value);
      guardrails.push({ goal: g.id, ref: r.ref, value: tile.value, limit: r.limit, breached });
      if (input.dry_run) continue;
      const group = groupOf(g, r);
      settle.push(group); // a card of before this version closes
      if (!breached) continue;
      if (await getState(store, group) !== period) { await setState(store, group, period); woke = true; }
    }
    const { tile, why } = read(g.metric?.ref);
    if (why) { skipped.push({ goal: g.id, ...(why === 'not_scoreboard_ref' ? {} : { ref: g.metric.ref }), why }); continue; }
    const ref = g.metric.ref, mark = `bảng số ${period}`;
    if (g.start && board.to < g.start) { skipped.push({ goal: g.id, ref, why: 'period_before_start' }); continue; }
    if (isStale(board.to, now)) { skipped.push({ goal: g.id, ref, why: 'board_stale', period }); continue; }
    if (typeof g.last_checkin?.note === 'string' && g.last_checkin.note.startsWith(mark)) { skipped.push({ goal: g.id, ref, why: 'already_checked_in' }); await watchPace(g, tile); await closeEnded(g, tile); continue; }
    if (input.dry_run) { checked.push({ goal: g.id, ref, value: tile.value, period, dry_run: true }); continue; }
    const note = short(`${mark}: ${fmt(tile.value)}${Number.isFinite(tile.previous) ? ` (kỳ trước ${fmt(tile.previous)})` : ''}`, 300), at = iso(now);
    await store.insert('checkins', { goal: g.id, value: tile.value, confidence: AUTO_CONFIDENCE, note, author: 'scoreboard', at });
    await store.update('goals', g.id, { last_checkin: { at, value: tile.value, confidence: AUTO_CONFIDENCE, note, by: 'scoreboard' } });
    checked.push({ goal: g.id, ref, value: tile.value, period });
    await watchPace(g, tile);
    await closeEnded(g, tile);
  }
  const why = {};
  for (const x of skipped) why[x.why] = (why[x.why] ?? 0) + 1;
  behind.sort((a, b) => (a.days_left ?? Infinity) - (b.days_left ?? Infinity));
  const summary = [...(behind.length ? [`${behind.length} mục tiêu vừa chậm nhịp (${behind.map(lineOf).join('; ')})`] : []), `ghi số ${checked.length} mục tiêu`, ...(closed.length ? [`chốt ${closed.length} mục tiêu hết hạn`] : []), ...(skipped.length ? [`bỏ qua ${skipped.length} (${Object.entries(why).map(([k, n]) => `${k} ${n}`).join(', ')})`] : [])].join('; ');
  const cards = settle.length ? { settle } : {};
  // Nothing could be read at all: a skip with its reason, never a quiet "already checked in".
  const missing = skipped.find(x => ['no_numbers', 'metric_not_in_board', 'board_stale'].includes(x.why));
  if (!woke && !checked.length && missing) return { ok: true, skipped: true, reason_code: missing.why, summary, at: iso(now), checked, skipped_goals: skipped, guardrails, ...cards, notify: false, wake: false };
  return { ...(woke ? {} : { done: true }), summary, at: iso(now), checked, ...(closed.length ? { closed } : {}), ...(behind.length ? { behind, next: NEXT } : {}), skipped, guardrails, ...cards, notify: woke, wake: woke };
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
/** board_read: the numbers of one period, read only: from the address when there is one, else the stored
 * board. The first source of a sales answer for a business that has a scoreboard; aggregates, never a person. */
export async function board_read(input, deps) {
  const { store, env, now } = deps;
  const period = periodOf(input);
  let refused = null;
  if (deps.settings.scoreboard_url) {
    const got = await fetchBoard(deps, period ?? lastSevenDays(now));
    if (got.board) {
      const metrics = {};
      for (const [key, m] of Object.entries(got.board.metrics)) {
        if (!/^[a-z][a-z0-9_]{0,47}$/.test(key)) continue;
        metrics[key] = { value: num(m.value), previous: num(m.previous), ...(m.label ? { label: short(m.label, 80) } : {}), ...(m.unit ? { unit: short(m.unit, 16) } : {}), ...(m.good ? { good: m.good === 'down' ? 'down' : 'up' } : {}) };
      }
      const { from, to } = got.board.range;
      return { available: true, from, to, ...(isStale(to, now) ? { stale: true } : {}), metrics, source: 'scoreboard' };
    }
    refused = got.error.code;
  }
  const board = await boardFor(store, env);
  // The stored board is one period: it answers for the newest week, or for exactly the days asked.
  if (board && (!period || (period.from === board.from && period.to === board.to))) {
    const metrics = Object.fromEntries(board.tiles.map(t => [t.key, { value: t.value, previous: t.previous, label: t.label, unit: t.unit, good: t.good }]));
    return { available: true, from: board.from, to: board.to, ...(isStale(board.to, now) ? { stale: true } : {}), ...(refused ? { live_error: refused } : {}), metrics, source: 'stored' };
  }
  if (refused) return { available: false, reason_code: `board_${refused}`, summary: `không đọc được bảng số: ${refused}` };
  if (board) return { available: false, reason_code: 'period_not_stored', stored: { from: board.from, to: board.to }, summary: `chỉ có số kỳ ${board.from} đến ${board.to}` };
  const sync = await getState(store, SYNC);
  return { available: false, reason_code: sync?.ok === false ? `board_${sync.code}` : 'optional_setting', key: 'SCOREBOARD_URL', summary: 'chưa có bảng số: dùng file xuất hoặc số người chủ đưa' };
}
