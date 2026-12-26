// scoreboard_sync: read a product's scoreboard for the last 7 full days and keep one row per period. metrics_record: a Soot writes
// the numbers of a product that has no address. Everything else (goals_checkin, signals, review, the page) reads what these
// two stored, through boardFor.
import { eq, fail, getState, setState, safeUrl, skippedFor, iso, lastSevenDays, short, validDate } from './base.mjs';
import { HOST_SYNC, adoptProducts, hostProduct, keyFor, ownSource, scopeProduct, syncKey } from './products.mjs';
import { fetchBoard } from './board.mjs';

const int = v => (Number.isFinite(v) && v >= 0 ? Math.round(v) : null);
/** Anonymous cohorts by ISO week of signup (counts only, no ids). Anything that is not that shape is dropped: absent means "chưa có". */
export function cleanCohorts(list) {
  if (!Array.isArray(list)) return null;
  const out = list.filter(c => c && typeof c === 'object' && /^\d{4}-W\d{2}$/.test(String(c.cohort))).slice(0, 12)
    .map(c => ({ cohort: c.cohort, signups: int(c.signups), active_w1: int(c.active_w1), active_w2: int(c.active_w2), active_w4: int(c.active_w4), first_payers: int(c.first_payers) }));
  return out.length ? out : null;
}
/** Subscription plans: one row per tier key of the product (the api serves them; this plugin never lists tiers). */
export function cleanPlans(list) {
  if (!Array.isArray(list)) return null;
  const out = list.filter(p => p && typeof p === 'object' && /^[a-z0-9_-]{1,16}$/.test(String(p.tier))).slice(0, 12)
    .map(p => ({ tier: p.tier, started: int(p.started), active: int(p.active), revenue_vnd: int(p.revenue_vnd) }));
  return out.length ? out : null;
}

async function save(store, board, now, product) {
  const row = {
    key: `${product}|${board.range.from}..${board.range.to}`, period_from: board.range.from, period_to: board.range.to, product,
    metrics: board.metrics, support: board.support ?? null, sources: board.sources ?? [], comparison: board.comparison ?? null,
    cohorts: cleanCohorts(board.cohorts), plans: cleanPlans(board.plans), fetched_at: iso(now),
  };
  if (await store.update('scoreboard', [eq('key', row.key)], row) === 0) await store.insert('scoreboard', row);
  return row;
}

// Readers waiting for a person: one Cần bạn card per count bucket, closed when it falls below WAITING_MIN.
export const WAITING_MIN = 5;
export const waitingBucket = n => (!Number.isFinite(n) ? 0 : n >= 50 ? 50 : n >= 20 ? 20 : n >= 10 ? 10 : n >= WAITING_MIN ? WAITING_MIN : 0);
export const WAITING_GROUP = 'sb:support:waiting';

/**
 * {} (nothing to say), {settle, resolves_need} (back under the line) or {raise}. The runtime files the card itself, with no model:
 * its id carries the bucket, so the same bucket is one card (the count in it stays current) and a new bucket replaces it.
 * Nothing is remembered here, so a card that could not be filed is filed on the next sync. Counts only, never a reader.
 */
function waitingNeed(settings, board) {
  const n = waitingCount(board);
  if (!Number.isFinite(n)) return {};
  const bucket = waitingBucket(n);
  if (!bucket) return { settle: [WAITING_GROUP], resolves_need: true };
  const where = safeUrl(settings.support_queue_url)?.toString();
  return { raise: {
    id: `${WAITING_GROUP}:${bucket}`, group: WAITING_GROUP, title: `${n} khách đang chờ người trả lời`,
    why: `${where ? `Mở ${where}` : 'Mở trang hỗ trợ trong quản trị sản phẩm'}, vào các cuộc đang chờ người và trả lời từng người. Thẻ này tự đóng khi còn dưới ${WAITING_MIN} khách chờ; số tăng sang mức mới sẽ nêu lại một lần.`,
    ...(where && /^https?:/.test(where) ? { link: where, link_label: 'Mở hàng chờ hỗ trợ' } : {}),
    options: [{ id: 'handled', label: 'Đã xử lý', recommended: true }, { id: 'later', label: 'Để sau' }],
    reraise_after_hours: 72,
  } };
}

/**
 * Readers waiting for a person. A product may serve `support.readers_waiting` (threads waiting for a person whose
 * reader spoke last); it wins over `by_state.waiting_human`, which also counts threads a person already answered
 * outside the queue (a direct message) and so overstates who waits.
 */
export function waitingCount(board) {
  const s = board?.support;
  if (Number.isFinite(s?.readers_waiting)) return s.readers_waiting;
  return s?.by_state?.waiting_human;
}

/**
 * A product that has no address in Cài đặt but was read before: from the time addresses came from the server's own
 * environment. Its numbers would grow old in silence, so the person gets one card that says where the address goes now.
 */
async function lostAddress(store, product, host) {
  const had = await getState(store, syncKey(product)) ?? (product === host ? await getState(store, HOST_SYNC) : null);
  if (!had) return {};
  return { raise: { id: addressCard(product), title: `Nhập lại địa chỉ bảng số của ${product}`,
    why: `Soot từng đọc bảng số của ${product} nhưng plugin Doanh nghiệp nhỏ giờ chỉ dùng địa chỉ trong Cài đặt của nó. Mở Cài đặt của plugin, chọn sản phẩm ${product}, nhập Địa chỉ bảng số và Khoá bảng số. Các số đã đọc vẫn còn.`,
    options: [{ id: 'fixed', label: 'Đã nhập', recommended: true }, { id: 'later', label: 'Để sau' }], reraise_after_hours: 72 } };
}
const addressCard = product => `sb:scoreboard:address:${product}`;

export async function scoreboard_sync(input, deps) {
  const { store, env, now, settings } = deps;
  const product = scopeProduct(input, env), host = await hostProduct(store, null);
  const source = ownSource(deps, product);
  if (!source) {
    const extra = product ? { product, reason: 'no_source_for_product', ...await lostAddress(store, product, host) } : {};
    // In a chain (`for_digest`) the next step reads the stored numbers, a Soot's recorded ones too: a product with no board
    // address lets the chain go on, instead of a skip that ends it.
    return input.for_digest ? { ok: true, synced: false, reason_code: 'optional_credential', key: 'SCOREBOARD_URL', ...extra } : { ...skippedFor('SCOREBOARD_URL'), ...extra };
  }
  const got = await fetchBoard(deps, source, keyFor(env), lastSevenDays(now)), sk = syncKey(product), before = await getState(store, sk);
  if (got.error) {
    const { code, message } = got.error;
    // An incident lasts until the next good read: `since` keeps its first day, so one card is filed per incident.
    const since = before?.code === code && before.since ? before.since : iso(now);
    await setState(store, sk, { ok: false, code, message, at: iso(now), since });
    const card = code === 'forbidden'
      ? { raise: { id: `sb:scoreboard:forbidden:${since.slice(0, 10)}`, group: 'sb:scoreboard:forbidden', title: 'Soot chưa đọc được bảng số của sản phẩm', why: message, options: [{ id: 'fixed', label: 'Đã đổi khoá', recommended: true }, { id: 'later', label: 'Để sau' }], reraise_after_hours: 72 } } : {};
    // In a chain the next step still reads the stored numbers; the failure is said, and its card filed, all the same.
    if (input.for_digest) return { ok: true, synced: false, reason_code: code, message, ...card };
    return { ok: false, reason_code: code, error: { code, message }, message, notify: false, wake: false, ...card };
  }
  const row = await save(store, got.board, now, product);
  await setState(store, sk, { ok: true, at: iso(now), period: row.key });
  // Rows from before products get their product once the host is known.
  await adoptProducts(store, host);
  const need = waitingNeed(settings, got.board);
  const settle = [...(need.settle ?? []), addressCard(product), ...(before?.code === 'forbidden' ? ['sb:scoreboard:forbidden'] : [])];
  return { ...(input.for_digest ? { ok: true, synced: true } : { done: true }), period: row.key, ...need, settle };
}

const dayOk = s => { try { return typeof s === 'string' && validDate(s); } catch { return false; } };
const UNITS = /^[\p{L}\p{N} %$€£¥₫/.-]{1,12}$/u;
/**
 * metrics_record: a Soot writes one product's numbers for one period (no scoreboard address needed). One row per
 * product, period and metric; writing again replaces it. Aggregates only: a key is a metric name, never a person.
 */
export async function metrics_record(input, deps) {
  const { store, now, soot } = deps;
  const product = scopeProduct(input, deps.env) ?? fail('invalid_request', 'product là mã sản phẩm (a-z, 0-9, -, _).');
  const period = input.period ?? lastSevenDays(now);
  if (!dayOk(period?.from) || !dayOk(period?.to) || period.from > period.to || Date.parse(period.to) - Date.parse(period.from) > 31 * 86_400_000) fail('invalid_request', 'period là {from, to} dạng YYYY-MM-DD, tối đa 31 ngày.');
  const list = Array.isArray(input.metrics) ? input.metrics : [];
  if (!list.length || list.length > 30) fail('invalid_request', 'metrics là danh sách 1–30 số liệu.');
  const problems = [];
  const keys = new Set();
  for (const [i, m] of list.entries()) {
    if (!m || typeof m !== 'object' || !/^[a-z][a-z0-9_]{0,47}$/.test(String(m.key))) problems.push(`#${i + 1} key là tên số liệu (a-z, 0-9, _)`);
    else if (keys.has(m.key)) problems.push(`#${i + 1} ${m.key} trùng`);
    else keys.add(m.key);
    if (!Number.isFinite(m?.value)) problems.push(`#${i + 1} value là một số`);
    for (const f of ['previous', 'target']) if (m?.[f] !== undefined && !Number.isFinite(m[f])) problems.push(`#${i + 1} ${f} là một số`);
    if (m?.unit !== undefined && !(typeof m.unit === 'string' && UNITS.test(m.unit))) problems.push(`#${i + 1} unit tối đa 12 ký tự`);
    if (m?.good !== undefined && !['up', 'down'].includes(m.good)) problems.push(`#${i + 1} good là up hoặc down`);
  }
  if (list.filter(m => m?.north_star === true).length > 1) problems.push('chỉ một số liệu là north_star');
  if (problems.length) fail('invalid_request', `Chưa ghi số nào (tất cả hoặc không): ${problems.join('; ')}.`);
  const at = iso(now), source = typeof input.source === 'string' ? short(input.source, 60) : null;
  for (const m of list) {
    const row = {
      key: `${product}|${period.from}..${period.to}|${m.key}`, product, period_from: period.from, period_to: period.to, metric: m.key,
      label: typeof m.label === 'string' ? short(m.label, 40) : null, unit: m.unit ?? null, value: m.value, previous: m.previous ?? null,
      target: m.target ?? null, good: m.good ?? null, north_star: m.north_star === true, source, recorded_by: typeof soot === 'string' ? short(soot, 64) : null, recorded_at: at,
    };
    if (await store.update('metrics', [eq('key', row.key)], row) === 0) await store.insert('metrics', row);
  }
  return { ok: true, saved: list.length, product, period: `${period.from}..${period.to}` };
}
