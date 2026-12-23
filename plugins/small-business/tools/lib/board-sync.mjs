// scoreboard_sync: read a product's scoreboard for the last 7 full days, keep one row per period, and append each finished
// week once to the 2build baseline (`bbs company scoreboard record`, where bbs is installed). metrics_record: a Soot writes
// the numbers of a product that has no address. Everything else (goals_checkin, signals, review, the page) reads what these
// two stored, through boardFor.
import { eq, fail, getState, setState, safeUrl, skippedFor, iso, lastSevenDays, lastFullWeek, short, validDate } from './base.mjs';
import { scoreboardKeys, sourcesFor, keyFor, syncKey, baselineKey, productId, rememberHost, adoptProducts, scopeProduct, hostProduct } from './products.mjs';
import { fetchBoard } from './board.mjs';
import { runBbs } from './bbs.mjs';
import { execFile } from 'node:child_process';
import { isAbsolute } from 'node:path';
import { statSync } from 'node:fs';

const isDir = p => { try { return !!p && statSync(p).isDirectory(); } catch { return false; } };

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

// The single SCOREBOARD_URL keeps its row key; a mapped source keys by its product too, and its product wins.
const rowOf = (board, source) => ({
  key: source && !source.legacy ? `${source.product}|${board.range.from}..${board.range.to}` : `${board.range.from}..${board.range.to}`,
  period_from: board.range.from, period_to: board.range.to, product: source && !source.legacy ? source.product : String(board.product ?? ''),
  metrics: board.metrics, support: board.support ?? null, sources: board.sources ?? [], comparison: board.comparison ?? null,
  cohorts: cleanCohorts(board.cohorts), plans: cleanPlans(board.plans),
});

async function save(store, board, now, source) {
  const row = rowOf(board, source);
  if (await store.update('scoreboard', [eq('key', row.key)], { ...row, fetched_at: iso(now) }) === 0) await store.insert('scoreboard', { ...row, fetched_at: iso(now) });
  return row;
}

/** Releases shipped in an ICT week: tags of PRODUCT_REPO matching RELEASE_TAGS
 * (git patterns, comma separated; default `v*,*-v*`) created inside it. Null when
 * there is no repo or git cannot read it, so the baseline leaves the cell empty. */
export function releasesIn(env, { from, to }) {
  const repo = env.PRODUCT_REPO;
  if (!repo || !isAbsolute(repo)) return Promise.resolve(null);
  const patterns = String(env.RELEASE_TAGS || 'v*,*-v*').split(',').map(x => x.trim()).filter(x => /^[A-Za-z0-9*._/-]{1,64}$/.test(x)).map(x => `refs/tags/${x}`);
  if (!patterns.length) return Promise.resolve(null);
  const start = Date.parse(`${from}T00:00:00+07:00`) / 1000, end = Date.parse(`${to}T00:00:00+07:00`) / 1000 + 86_400;
  return new Promise(resolve => execFile('git', ['-C', repo, 'for-each-ref', '--format=%(refname) %(creatordate:unix)', ...patterns],
    { timeout: 10_000, maxBuffer: 1024 * 1024 }, (err, stdout) => {
      if (err) return resolve(null);
      const seen = new Set();
      for (const line of String(stdout).split('\n')) {
        const [ref, at] = line.trim().split(' ');
        if (ref && Number(at) >= start && Number(at) < end) seen.add(ref);
      }
      resolve(seen.size);
    }));
}

/** Append one finished week to `bbs company scoreboard record`; returns a short status code. */
async function baseline(store, deps, board, source) {
  const week = board.range.from;
  if (await getState(store, baselineKey(source, week))) return 'already';
  const product = source.legacy ? String(board.product ?? '') : source.product;
  if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(product)) return 'bad_product';
  const v = k => (Number.isFinite(board.metrics[k]?.value) && board.metrics[k].value >= 0 ? board.metrics[k].value : null);
  const flags = [['--revenue', v('revenue_vnd')], ['--active-users', v('active_readers')], ['--support-cases', v('support_threads_new')]].filter(([, n]) => n !== null);
  if (!flags.length) return 'no_numbers';
  const releases = await releasesIn(deps.env, board.range);
  if (releases !== null) flags.push(['--releases', releases]);
  const args = ['company', 'scoreboard', 'record', '--product', product, '--week', week, ...flags.flatMap(([f, n]) => [f, String(n)]), '--note', 'small-business scoreboard_sync'];
  // A repo path that is gone must not cost the week: bbs then runs from where the tool runs.
  const r = await runBbs(deps.env, args, { cwd: isDir(deps.env.PRODUCT_REPO) ? deps.env.PRODUCT_REPO : undefined, timeoutMs: 20_000 });
  if (r.missing) return 'bbs_missing';
  if (!r.ok) return `bbs_failed: ${short(r.stderr, 120)}`;
  await setState(store, baselineKey(source, week), { at: iso(deps.now), product });
  return 'recorded';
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
function waitingNeed(env, board) {
  const n = waitingCount(board);
  if (!Number.isFinite(n)) return {};
  const bucket = waitingBucket(n);
  if (!bucket) return { settle: [WAITING_GROUP], resolves_need: true };
  const where = safeUrl(env.SUPPORT_QUEUE_URL)?.toString();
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

/** One source: read, keep the period, record the finished week. {ok, period, baseline, board} or {ok:false, error, since}. */
async function syncSource(deps, source, key) {
  const { store, now } = deps;
  const period = lastSevenDays(now);
  const got = await fetchBoard(deps, source, key, period);
  const sk = syncKey(source);
  if (got.error) {
    // An incident lasts until the next good read: `since` keeps its first day, so one card is filed per incident.
    const before = await getState(store, sk);
    const since = before?.code === got.error.code && before.since ? before.since : iso(now);
    await setState(store, sk, { ok: false, code: got.error.code, message: got.error.message, at: iso(now), since });
    return { ok: false, error: got.error, since };
  }
  const row = await save(store, got.board, now, source);
  const wasForbidden = (await getState(store, sk))?.code === 'forbidden';
  await setState(store, sk, { ok: true, at: iso(now), period: row.key });
  if (source.legacy) await rememberHost(store, got.board.product);
  // The finished Monday..Sunday week goes to the 2build baseline once; the rolling window is the same week on Mondays.
  const lw = lastFullWeek(now);
  let base = await getState(store, baselineKey(source, lw.from)) ? 'already' : null;
  if (!base) {
    const same = got.board.range.from === lw.from && got.board.range.to === lw.to;
    const wk = same ? { board: got.board } : await fetchBoard(deps, source, key, lw);
    base = wk.error ? 'week_unreadable' : await baseline(store, deps, wk.board, source);
  }
  return { ok: true, period: row.key, baseline: base, board: got.board, wasForbidden };
}

export async function scoreboard_sync(input, deps) {
  const { store, env } = deps;
  const { keys } = scoreboardKeys(env);
  // One product (input, else the run's own): its one source. No product: every source the env names.
  const want = scopeProduct(input, env);
  const sources = sourcesFor(deps, want, await hostProduct(store, null));
  // In a chain (`for_digest`) the next step reads the stored numbers, a Soot's recorded ones too: a product with no board
  // address (or no key yet) lets the chain go on, instead of a skip that ends it.
  const noBoard = (key, extra = {}) => (input.for_digest ? { ok: true, synced: false, reason_code: 'optional_credential', key, ...extra } : { ...skippedFor(key), ...extra });
  if (!env.PRODUCT_ADMIN_KEY && !keys.size && !sources.some(s => s.own)) return noBoard('PRODUCT_ADMIN_KEY');
  if (!sources.length) return noBoard('SCOREBOARD_URL', want ? { product: want, reason: 'no_source_for_product' } : {});
  const results = [];
  // A source with no key of its own sends none (the product answers 401/403 and the refusal names it).
  for (const source of sources) results.push({ source, ...(await syncSource(deps, source, keyFor(source, env, keys))) });
  // Rows from before products get their product once the host is known.
  await adoptProducts(store, await getState(store, 'host_product'));
  const first = results[0];
  const list = results.map(r => (r.ok ? { product: r.source.product ?? productId(r.board.product), ok: true, period: r.period, baseline: r.baseline } : { product: r.source.product, ok: false, code: r.error.code }));
  const failed = results.filter(r => !r.ok);
  if (failed.length === results.length) {
    // One plain line; the card is filed by the runtime, once per incident (an incident ends at the next good read).
    const f = results.find(r => r.error.code === 'forbidden') ?? first;
    const raise = f.error.code === 'forbidden'
      ? { id: `sb:scoreboard:forbidden:${f.since.slice(0, 10)}`, group: 'sb:scoreboard:forbidden', title: 'Soot chưa đọc được bảng số của sản phẩm', why: f.error.message, options: [{ id: 'fixed', label: 'Đã đổi khoá', recommended: true }, { id: 'later', label: 'Để sau' }], reraise_after_hours: 72 } : undefined;
    // In a chain the next step still reads the stored numbers; the failure is said, and its card filed, all the same.
    if (input.for_digest) return { ok: true, synced: false, reason_code: f.error.code, message: f.error.message, ...(results.length > 1 ? { sources: list } : {}), ...(raise ? { raise } : {}) };
    return { ok: false, reason_code: f.error.code, error: { code: f.error.code, message: f.error.message }, message: f.error.message, notify: false, wake: false, ...(results.length > 1 ? { sources: list } : {}), ...(raise ? { raise } : {}) };
  }
  const good = results.find(r => r.ok);
  // Readers waiting for a person: the first source that reports support numbers files the card.
  const need = waitingNeed(env, (results.find(r => r.ok && Number.isFinite(waitingCount(r.board))) ?? good).board);
  const settled = results.some(r => r.ok && r.wasForbidden) && !results.some(r => !r.ok && r.error.code === 'forbidden');
  return { ...(input.for_digest ? { ok: true, synced: true } : { done: true }), period: good.period, baseline: good.baseline, ...(results.length > 1 ? { sources: list } : {}), ...need, ...(settled ? { settle: [...(need.settle ?? []), 'sb:scoreboard:forbidden'] } : {}) };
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
