// The product's scoreboard: the words and units of its numbers, one read of the frozen contract (GET ?from&to with
// X-API-Key -> {version: 1, product, range: {from, to}, metrics: {key: {value, previous, label, unit, good}}}) and the
// stored numbers every other tool reads: `scoreboard` (HTTP rows, board-sync.mjs) and `metrics` (numbers a Soot recorded).
// Aggregates only; a key goes to its own product's address and nowhere else.
import { addDays, eq, getJson, isNull, short } from './base.mjs';
import { northStarOf, productId } from './products.mjs';

/** A board older than this says nothing about the week. */
export const STALE_DAYS = 8;
export const isStale = (to, now) => Number(now) - Date.parse(`${to}T00:00:00+07:00`) > STALE_DAYS * 86_400_000;

/** Metric keys of the contract with their Vietnamese label and which way is better. */
export const METRICS = {
  revenue_vnd: ['Doanh thu', 'up'], topups: ['Lượt thanh toán', 'up'], payers: ['Khách trả tiền', 'up'], first_payers: ['Khách trả tiền lần đầu', 'up'],
  subscriptions_started: ['Gói mới', 'up'], subscriptions_active: ['Gói đang chạy', 'up'], signups: ['Đăng ký mới', 'up'],
  active_readers: ['Người đọc', 'up'], support_threads_new: ['Hỗ trợ mới', 'down'], support_handoffs: ['Chuyển người', 'down'],
};
/** The words of a metric: the contract's default label for its keys, else the data's own label, else its key. */
export const labelOf = (key, m) => METRICS[key]?.[0] || (typeof m?.label === 'string' && m.label.trim() ? short(m.label, 40) : key);
/** A label for a person where nobody named the metric: its key without underscores. */
export const humanLabel = (key, label) => (label && label !== key ? label : String(key ?? '').replace(/_/g, ' ').trim() || null);
/** Its unit: the data's, else the contract's (revenue in VND, the rest counts). */
export const unitOf = (key, m) => (typeof m?.unit === 'string' && m.unit.trim() ? short(m.unit, 12) : key === 'revenue_vnd' ? 'vnd' : 'count');
/** Which way is better: the data's, else the contract's, else up. */
export const goodOf = (key, m) => (m?.good === 'down' || m?.good === 'up' ? m.good : METRICS[key]?.[1] ?? 'up');

const WHY = {
  forbidden: host => `${host} từ chối khoá quản trị: hãy nhập khoá có vai trò agent_mod (hoặc admin) cho PRODUCT_ADMIN_KEY ở Thiết lập.`,
  unreachable: host => `${host} không trả lời bảng số; Soot thử lại hôm sau.`,
  failed: (host, status) => `${host} trả lỗi ${status} khi đọc bảng số.`,
  bad: host => `${host} trả bảng số không đúng dạng (cần version 1 có metrics).`,
};

const valid = b => b && b.version === 1 && b.metrics && typeof b.metrics === 'object' && !Array.isArray(b.metrics)
  && /^\d{4}-\d{2}-\d{2}$/.test(b.range?.from ?? '') && /^\d{4}-\d{2}-\d{2}$/.test(b.range?.to ?? '')
  && Object.values(b.metrics).every(m => m && typeof m === 'object' && (m.value === null || Number.isFinite(m.value)) && (m.previous == null || Number.isFinite(m.previous)));

// A mapped source names its product when its key is refused: each product API has its own key.
const whyFor = source => (source.legacy ? WHY : source.own ? { ...WHY, forbidden: host => `${host} từ chối khoá bảng số của sản phẩm ${source.product}: nhập lại Khoá bảng số trong Cài đặt của plugin.` } : { ...WHY, forbidden: host => `${host} từ chối khoá của sản phẩm ${source.product}: nhập dòng ${source.product}=<khoá agent_mod> cho SCOREBOARD_KEYS ở Thiết lập.` });

/** One period of one source: {board} or {error: {code: bad_url|unreachable|forbidden|failed|bad_board, message}}. */
export async function fetchBoard(deps, source, key, { from, to }) {
  if (!source.url) return { error: { code: 'bad_url', message: `Địa chỉ bảng số của sản phẩm ${source.product} chưa đúng (cần https).` } };
  const u = new URL(source.url.toString());
  u.searchParams.set('from', from); u.searchParams.set('to', to);
  const r = await getJson(deps, u, key ? { 'X-API-Key': key } : {}, whyFor(source));
  if (r.error) return { error: { ...r.error, code: r.error.code === 'bad' ? 'bad_board' : r.error.code } };
  return valid(r.out) ? { board: r.out } : { error: { code: 'bad_board', host: u.host, message: WHY.bad(u.host) } };
}

/**
 * The newest stored HTTP period (by its end day), or null. With a product: that product's newest, where a row without
 * a product label (the single SCOREBOARD_URL before it named one) counts as the host's.
 */
export async function latestBoard(store, product, host) {
  if (!product) return (await store.query('scoreboard', [], { order: 'period_to', desc: true, limit: 1 }))[0] ?? null;
  return (await httpRows(store, product, host, 1))[0] ?? null;
}
async function httpRows(store, product, host, limit) {
  const own = await store.query('scoreboard', [eq('product', product)], { order: 'period_to', desc: true, limit });
  if (product !== host) return own;
  const bare = (await Promise.all([store.query('scoreboard', [eq('product', '')], { order: 'period_to', desc: true, limit }), store.query('scoreboard', [isNull('product')], { order: 'period_to', desc: true, limit })])).flat();
  return [...own, ...bare].sort((a, b) => (a.period_to < b.period_to ? 1 : a.period_to > b.period_to ? -1 : 0)).slice(0, limit);
}
/** Products the stored numbers name (HTTP rows and recorded metrics). */
export async function dataProducts(store) {
  const [http, table] = await Promise.all([store.query('scoreboard', [], { order: 'period_to', desc: true, limit: 200 }), store.query('metrics', [], { order: 'period_to', desc: true, limit: 500 })]);
  return [...new Set([...http, ...table].map(r => productId(r.product)).filter(Boolean))];
}

/** Recorded metrics of a product grouped by period, newest first: [{from, to, metrics:{key: {...}}, at, source}]. */
async function tablePeriods(store, product) {
  const rows = await store.query('metrics', [eq('product', product)], { order: 'period_to', desc: true, limit: 500 });
  const by = new Map();
  for (const r of rows) {
    const k = `${r.period_from}..${r.period_to}`;
    if (!by.has(k)) by.set(k, { from: r.period_from, to: r.period_to, metrics: {}, at: r.recorded_at, source: r.source });
    const p = by.get(k);
    if (!(r.metric in p.metrics)) p.metrics[r.metric] = { value: r.value, previous: r.previous, label: r.label, unit: r.unit, good: r.good, target: r.target, north_star: r.north_star === true };
    if (r.recorded_at > p.at) p.at = r.recorded_at;
  }
  return [...by.values()].sort((a, b) => (a.to < b.to ? 1 : a.to > b.to ? -1 : 0));
}

const finite = v => (Number.isFinite(v) ? v : null);
/**
 * One product's scoreboard: the newest period from either source (an HTTP board wins a tie, and recorded
 * metrics of that same period fill keys it lacks). Every tile carries its label, unit, direction and target from the
 * data, the contract's words as the defaults; the north star is NORTH_STAR, else a recorded `north_star`, else revenue, else
 * the first. `trend` is the north star at the same weekday over up to 8 weeks. Null when the product has no numbers.
 */
export async function boardFor(store, env, product, host) {
  const [http, table] = await Promise.all([product ? httpRows(store, product, host, 60) : store.query('scoreboard', [], { order: 'period_to', desc: true, limit: 60 }), product ? tablePeriods(store, product) : []]);
  const h = http[0], t = table[0];
  if (!h && !t) return null;
  const useHttp = h && (!t || h.period_to >= t.to);
  const head = useHttp ? { from: h.period_from, to: h.period_to, metrics: { ...h.metrics } } : { from: t.from, to: t.to, metrics: { ...t.metrics } };
  let source = useHttp ? 'http' : 'table';
  if (useHttp && t && t.from === h.period_from && t.to === h.period_to) {
    for (const [k, m] of Object.entries(t.metrics)) if (!(k in head.metrics)) { head.metrics[k] = m; source = 'both'; }
  }
  // A recorded metric without its previous number takes it from the period before, recorded the same way.
  const before = table.find(p => p.to < head.from);
  const tiles = Object.entries(head.metrics).slice(0, 30).map(([key, m]) => {
    const value = finite(m?.value), previous = finite(m?.previous) ?? finite(before?.metrics?.[key]?.value);
    return { key, label: labelOf(key, m), unit: unitOf(key, m), value, previous, pct: pct(value, previous), good: goodOf(key, m), target: finite(m?.target), north_star: m?.north_star === true };
  });
  const wanted = northStarOf(env, product) ?? tiles.find(x => x.north_star)?.key ?? (tiles.some(x => x.key === 'revenue_vnd') ? 'revenue_vnd' : tiles[0]?.key);
  const north = tiles.find(x => x.key === wanted) ?? tiles[0] ?? null;
  // The same metric a week apart: rolling HTTP rows and recorded periods alike.
  const at = new Map();
  for (const r of http) { const v = finite(r.metrics?.[north?.key]?.value); if (v !== null && !at.has(r.period_to)) at.set(r.period_to, v); }
  for (const p of table) { const v = finite(p.metrics?.[north?.key]?.value); if (v !== null && !at.has(p.to)) at.set(p.to, v); }
  const trend = [];
  for (let k = 7; k >= 0; k--) { const v = at.get(addDays(head.to, -7 * k)); if (v !== undefined) trend.push(v); }
  return {
    product: product ?? (productId(h?.product) || null), from: head.from, to: head.to, source,
    recorded_at: useHttp ? h.fetched_at : t.at, recorded_source: !useHttp ? short(t.source ?? '', 60) || null : null,
    north: north ? { ...north, trend: trend.length >= 3 ? trend : null } : null,
    // Every metric, the north star too (the page lifts it out by key).
    tiles,
    comparison: useHttp ? h.comparison ?? null : null, cohorts: useHttp ? h.cohorts ?? null : null, plans: useHttp ? h.plans ?? null : null,
    sources: useHttp ? (h.sources ?? []).slice(0, 8) : [], reasons: useHttp ? (h.support?.handoff_reasons ?? []).slice(0, 6) : [],
  };
}
const pct = (v, p) => (Number.isFinite(v) && Number.isFinite(p) && p > 0 ? Math.round(((v - p) / p) * 100) : null);

const REF = /^([a-z0-9][a-z0-9_-]{0,63}):([a-z][a-z0-9_]{0,47})$/;
/** `small-business:<key>` is a number of the goal's own product; `company-loop:<key>` is how older goals wrote it. */
const OWN = new Set(['small-business', 'company-loop']);
/** The {product, key} a metric ref names, for a goal of `own`; null when it is not a scoreboard ref. */
export function resolveRef(ref, own) {
  const m = REF.exec(String(ref ?? ''));
  if (!m) return null;
  const product = OWN.has(m[1]) ? own || null : m[1];
  return product ? { product, key: m[2] } : null;
}

/** Boards read once per call: product -> boardFor's answer or null. */
export function boardCache(store, env, host) {
  const seen = new Map();
  return product => { if (!seen.has(product)) seen.set(product, boardFor(store, env ?? {}, product, host)); return seen.get(product); };
}
/** One number of a board by key, or null. */
export const tileOf = (board, key) => (key ? board?.tiles.find(t => t.key === key) ?? null : null);
