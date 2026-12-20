// goals_checkin: the weekly scoreboard → check-in step, moved here from company-loop. It reads the run
// product's scoreboard (SCOREBOARD_URL with SCOREBOARD_KEY, both product settings; contract version 1:
// GET ?from&to with X-API-Key → {version: 1, range: {from, to}, metrics: {key: {value, previous, ...}}}) for
// the last 7 full days, and gives every active goal of that product whose metric ref names a board number its
// reading, once per period. A ref is `<product>:<key>`, `small-business:<key>` or `company-loop:<key>` (the
// goal's own product). Guardrail refs are read, never recorded: a breached one raises a card for its period and
// wakes the team once; back inside its limit, the card settles.
import { createHash } from 'node:crypto';
import { eq, fail, getState, iso, lastSevenDays, safeUrl, setState, short } from './base.mjs';
import { goalOf } from './rules.mjs';
import { PAGE_LINK } from './watch.mjs';

const REF = /^([a-z0-9][a-z0-9_-]{0,63}):([a-z][a-z0-9_]{0,47})$/;
const OWN = new Set(['small-business', 'company-loop']);
const PRODUCT = /^[a-z0-9][a-z0-9_-]{0,63}$/;
/** A measurement is not a forecast; the team overrides the confidence at the Friday check-in. */
export const AUTO_CONFIDENCE = 5;
export const STALE_BOARD_DAYS = 8;
const DAY_MS = 86_400_000;
const fmt = n => String(Math.round(n * 100) / 100);

/** The board key of a ref for `product`, or null when the ref is not a number of this product's board. */
export function refKey(ref, product) {
  const m = REF.exec(String(ref ?? ''));
  if (!m) return null;
  return OWN.has(m[1]) || m[1] === product ? m[2] : null;
}

export async function readBoard(deps, product, period = lastSevenDays(deps.now)) {
  const url = safeUrl(deps.settings.scoreboard_url);
  if (!url) return { error: 'bad_url' };
  const { from, to } = period;
  url.searchParams.set('from', from); url.searchParams.set('to', to);
  const headers = { Accept: 'application/json', ...(deps.env.SCOREBOARD_KEY ? { 'X-API-Key': deps.env.SCOREBOARD_KEY } : {}) };
  let res;
  try { res = await deps.fetch(url.toString(), { method: 'GET', headers, signal: AbortSignal.timeout(10_000), redirect: 'error' }); }
  catch { return { error: 'unreachable' }; }
  if (res.status === 401 || res.status === 403) return { error: 'forbidden' };
  if (!res.ok) return { error: res.status >= 500 ? 'unreachable' : 'failed' };
  const out = await res.json().catch(() => null);
  if (!out || out.version !== 1 || !out.metrics || typeof out.metrics !== 'object') return { error: 'bad_board' };
  const range = { from: String(out.range?.from ?? from), to: String(out.range?.to ?? to) };
  return { product, ...range, metrics: out.metrics };
}

const groupOf = (g, r) => { const plain = `sb:guardrail:${g.id}:${r.ref}`; return plain.length <= 100 && /^[A-Za-z0-9:._@-]+$/.test(plain) ? plain : `sb:guardrail:${createHash('sha256').update(`${g.id}\0${r.ref}`).digest('hex').slice(0, 24)}`; };

function guardCard(g, r, value, board) {
  const period = `${board.from}..${board.to}`;
  const side = r.good === 'down' ? 'vượt trần' : 'dưới sàn';
  return {
    id: `${groupOf(g, r)}:${period}`, group: groupOf(g, r),
    title: short(`${r.ref} ${side}: ${fmt(value)} (giới hạn ${fmt(r.limit)})`, 200),
    why: short(`Mục tiêu "${short(g.title, 80)}" có ngưỡng an toàn ${r.ref} ${r.good === 'down' ? 'không quá' : 'không dưới'} ${fmt(r.limit)}; bảng số ${board.product} kỳ ${period} ghi ${fmt(value)}. Đội của mục tiêu xem nguyên nhân và đề xuất cách xử lý; số về lại trong ngưỡng thì thẻ tự đóng.`, 1500),
    link: PAGE_LINK, link_label: 'Mở Mục tiêu',
    options: [{ id: 'seen', label: 'Đã xem', recommended: true }],
  };
}

export async function goals_checkin(input, deps) {
  const { store, now } = deps;
  const product = deps.project || input.product || '';
  if (!PRODUCT.test(product)) fail('needs_product', 'goals_checkin reads one product\'s scoreboard: run it for a product.');
  if (!deps.settings.scoreboard_url) return { ok: true, skipped: true, reason_code: 'optional_setting', key: 'SCOREBOARD_URL', summary: 'chưa có địa chỉ bảng số cho sản phẩm này', notify: false, wake: false };
  const board = await readBoard(deps, product);
  if (board.error) return { ok: true, skipped: true, reason_code: `board_${board.error}`, summary: `không đọc được bảng số ${product}: ${board.error}`, notify: false, wake: false };
  const value = key => { const v = board.metrics?.[key]?.value; return typeof v === 'number' && Number.isFinite(v) ? v : null; };
  const goals = (await store.query('goals', [eq('status', 'active'), eq('project', product)], { limit: 500 })).map(goalOf);
  const period = `${board.from}..${board.to}`;
  const mark = `bảng số ${product} ${period}`;
  const stale = Number(now) - Date.parse(`${board.to}T00:00:00+07:00`) > STALE_BOARD_DAYS * DAY_MS;
  const checked = [], skipped = [], guardrails = [], raise = [], settle = [];
  let woke = false;
  for (const g of goals) {
    for (const r of g.guardrails) {
      const key = refKey(r.ref, product), v = key ? value(key) : null;
      if (v === null) continue;
      const breached = r.good === 'down' ? v > r.limit : v < r.limit;
      guardrails.push({ goal: g.id, ref: r.ref, value: v, limit: r.limit, breached });
      if (input.dry_run) continue;
      const group = groupOf(g, r);
      if (!breached) { settle.push(group); continue; }
      raise.push(guardCard(g, r, v, board));
      if (await getState(store, group) !== period) { await setState(store, group, period); woke = true; }
    }
    const key = refKey(g.metric?.ref, product);
    if (!key) { skipped.push({ goal: g.id, why: 'not_scoreboard_ref' }); continue; }
    const v = value(key);
    if (v === null) { skipped.push({ goal: g.id, ref: g.metric.ref, why: 'metric_not_in_board' }); continue; }
    if (g.start && board.to < g.start) { skipped.push({ goal: g.id, ref: g.metric.ref, why: 'period_before_start' }); continue; }
    if (stale) { skipped.push({ goal: g.id, ref: g.metric.ref, why: 'board_stale', period }); continue; }
    if (typeof g.last_checkin?.note === 'string' && g.last_checkin.note.startsWith(mark)) { skipped.push({ goal: g.id, ref: g.metric.ref, why: 'already_checked_in' }); continue; }
    const prev = board.metrics[key]?.previous;
    const note = short(`${mark}: ${fmt(v)}${typeof prev === 'number' && Number.isFinite(prev) ? ` (kỳ trước ${fmt(prev)})` : ''}`, 300);
    if (input.dry_run) { checked.push({ goal: g.id, ref: g.metric.ref, value: v, period, dry_run: true }); continue; }
    const at = iso(now);
    await store.insert('checkins', { goal: g.id, value: v, confidence: AUTO_CONFIDENCE, note, author: 'scoreboard', at });
    await store.update('goals', g.id, { last_checkin: { at, value: v, confidence: AUTO_CONFIDENCE, note, by: 'scoreboard' } });
    checked.push({ goal: g.id, ref: g.metric.ref, value: v, period });
  }
  const why = {};
  for (const x of skipped) why[x.why] = (why[x.why] ?? 0) + 1;
  const summary = [`ghi số ${checked.length} mục tiêu`, ...(skipped.length ? [`bỏ qua ${skipped.length} (${Object.entries(why).map(([k, n]) => `${k} ${n}`).join(', ')})`] : [])].join('; ');
  const cards = { ...(raise.length ? { raise } : {}), ...(settle.length ? { settle } : {}) };
  const missing = skipped.find(x => ['metric_not_in_board', 'board_stale'].includes(x.why));
  if (!woke && !checked.length && missing) return { ok: true, skipped: true, reason_code: missing.why, summary, at: iso(now), checked, skipped_goals: skipped, guardrails, ...cards, notify: false, wake: false };
  return { ...(woke ? {} : { done: true }), summary, at: iso(now), period, checked, skipped, guardrails, ...cards, notify: woke, wake: woke };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const validDay = d => DAY.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;
export const MAX_BOARD_DAYS = 92;

/** board_read: the product's scoreboard for one period, read only. The first source of a sales answer for a
 * business that has a scoreboard (business-pulse); numbers are aggregates the board already serves. */
export async function board_read(input, deps) {
  const product = deps.project || input.product || '';
  if (!PRODUCT.test(product)) fail('needs_product', 'board_read reads one product\'s scoreboard: run it for a product.');
  if (!deps.settings.scoreboard_url) return { available: false, product, reason_code: 'optional_setting', key: 'SCOREBOARD_URL', summary: 'sản phẩm này chưa có địa chỉ bảng số: dùng file xuất hoặc số người chủ đưa' };
  let period;
  if (input.from !== undefined || input.to !== undefined) {
    const { from, to } = input;
    if (!validDay(from) || !validDay(to)) fail('invalid_request', 'from and to are both days, YYYY-MM-DD.');
    const span = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS;
    if (span < 0) fail('invalid_request', 'from is on or before to.');
    if (span + 1 > MAX_BOARD_DAYS) fail('invalid_request', `A period is at most ${MAX_BOARD_DAYS} days.`);
    period = { from, to };
  }
  const board = await readBoard(deps, product, period);
  if (board.error) return { available: false, product, reason_code: `board_${board.error}`, summary: `không đọc được bảng số ${product}: ${board.error}` };
  const metrics = {};
  for (const [key, m] of Object.entries(board.metrics)) {
    if (!/^[a-z][a-z0-9_]{0,47}$/.test(key) || !m || typeof m !== 'object') continue;
    const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    metrics[key] = { value: num(m.value), previous: num(m.previous), ...(m.label ? { label: short(m.label, 80) } : {}), ...(m.unit ? { unit: short(m.unit, 16) } : {}), ...(m.good ? { good: m.good === 'down' ? 'down' : 'up' } : {}) };
  }
  const stale = Number(deps.now) - Date.parse(`${board.to}T00:00:00+07:00`) > STALE_BOARD_DAYS * DAY_MS;
  return { available: true, product, from: board.from, to: board.to, ...(stale ? { stale: true } : {}), metrics, source: 'scoreboard' };
}
