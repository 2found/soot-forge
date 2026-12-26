// Hubless radar: the audience's own places (feeds) read by a tool chain with no model, new items kept once per
// url in `signals`; a small model is woken only to triage a batch. Read-only: it never posts, replies or signs in.
import { createHash } from 'node:crypto';
import { fail, eq } from './store.mjs';
import { setSetting } from './ops.mjs';
import { fold } from './guard.mjs';
import { productRadar, signalProduct, syncProductSources } from './radar-products.mjs';

const HOUR = 3_600_000;
const iso = ms => new Date(ms).toISOString();
const text = s => String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const short = (s, n) => { const t = text(s); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
/** A feed address is https and a public name: a radar source never reaches this machine or a private network. */
export function publicHttps(u) {
  try {
    const x = new URL(String(u));
    if (x.protocol !== 'https:' || x.username || x.password) return null;
    const h = x.hostname.toLowerCase();
    if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || /^[\d.]+$/.test(h) || h.includes(':')) return null;
    return x.href;
  } catch { return null; }
}

/** RSS 2.0 items and Atom entries as {title, url, summary}. */
export function parseFeed(xml) {
  const out = [];
  const body = String(xml ?? '');
  for (const m of body.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
    const block = m[2];
    const title = text(block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/)?.[1]);
    const atom = block.match(/<link\b[^>]*\bhref="([^"]+)"/)?.[1];
    const url = text(atom ?? block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/)?.[1] ?? block.match(/<guid\b[^>]*>([\s\S]*?)<\/guid>/)?.[1]).replace(/&amp;/g, '&');
    const summary = text(block.match(/<(?:description|summary|content)\b[^>]*>([\s\S]*?)<\/(?:description|summary|content)>/)?.[1]);
    if (title && publicHttps(url)) out.push({ title: short(title, 200), url, summary: short(summary, 400) });
  }
  return out;
}

const keyOf = u => createHash('sha1').update(u).digest('hex').slice(0, 8).toUpperCase();
export const SIGNAL_STATES = ['new', 'kept', 'dismissed', 'used'];

const VI_CHARS = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
/**
 * After this many failed reads in a row a source is switched off (a person can clear `disabled_at` to turn it back on).
 * A failure is an HTTP error other than 429 or an answer that is not a feed. A network error (no HTTP status: this
 * machine offline, a timeout) says nothing about the source: it only rests the source NET_REST. A 429 rests it a day.
 * Neither counts.
 */
export const MAX_FAILS = 3;
export const MAX_WAKE_ITEMS = 15;
const DAY = 24 * HOUR;
export const NET_REST = 6 * HOUR;
/** A source switched off by failures (never one retired on purpose) is read once more this long after it went off. */
export const RETRY_OFF = 14 * DAY;
/** Rows of `sources` that are not radar feeds: reply threads and notification cursors kept by replies_sync. */
const NOT_FEEDS = new Set(['reddit_thread', 'notifications']);
export const isFeed = r => !NOT_FEEDS.has(r?.kind);
/** Switched off by MAX_FAILS failures, so it gets its retry; `retire` switches a source off with fails below MAX_FAILS. */
export const offByFailures = r => !!r.disabled_at && (r.fails ?? 0) >= MAX_FAILS;
const retryAt = r => Date.parse(r.disabled_at) + RETRY_OFF;
const resting = (r, now) => !!r.retry_after && now < Date.parse(r.retry_after);

/** Every radar feed is off (or none is set up): the radar reads nothing. `null` while one feed is still on. */
export function radarStarving(rows, now) {
  const feeds = rows.filter(isFeed);
  if (feeds.some(r => !r.disabled_at)) return null;
  if (!feeds.length) return { reason: 'no_sources', message: 'Radar chưa có nguồn nào: không đọc được tín hiệu thị trường.' };
  const failed = feeds.filter(offByFailures);
  const next = failed.length ? new Date(Math.min(...failed.map(r => Math.max(retryAt(r), now)))).toISOString().slice(0, 10) : null;
  const parts = [failed.length ? `${failed.length} tắt vì lỗi liên tiếp (tự thử lại từ ${next})` : null, feeds.length - failed.length ? `${feeds.length - failed.length} đã gỡ` : null].filter(Boolean);
  return { reason: 'all_sources_off', sources: feeds.length, ...(next ? { retry_from: next } : {}),
    message: `Mọi nguồn radar đều đang tắt (${parts.join(', ')}): radar không đọc được gì. Cần thêm nguồn mới hoặc bật lại nguồn còn sống.` };
}
/** A wake not answered within this is taken as refused (a budget, a stopped Soot): the batch may wake again. */
export const PENDING_HOLD = 6 * HOUR;

/**
 * Is an item about this product's readers? `keywords` (accent-folded, any one hit) and `lang: 'vi'` (the text carries
 * Vietnamese letters, so an English subreddit never reaches the model). No keywords and lang any: everything passes.
 * Returns the number of keyword hits (0 = off topic) so the best items rank first.
 */
export function relevance(item, { keywords = [], lang = 'any' } = {}) {
  const raw = `${item.title} ${item.summary}`;
  if (lang === 'vi' && !VI_CHARS.test(raw)) return 0;
  if (!keywords.length) return 1;
  const hay = fold(raw);
  return keywords.reduce((n, k) => n + (hay.includes(fold(k)) ? 1 : 0), 0);
}

/**
 * radar_read {sources?, per_call?, min_hours?, wake_at?, keywords?, lang?, max_items?, wake_gap_hours?, retire?}: seeds the
 * `sources` table (new keys only; an edit made on the table is never overwritten), reads the sources that are due (oldest
 * first, at most `per_call`), keeps each new item once. Items off topic (keywords, language) are kept as dismissed, so they are
 * never read twice and never reach the model. A source that answers 429 rests a day and a network error rests it NET_REST,
 * neither counted; after MAX_FAILS failures in a row it is switched off and reported as skipped, then read once more every
 * RETRY_OFF (a good read turns it back on). Wakes the triage Soot at most once per `wake_gap_hours` (default 20), counted from
 * the last wake it answered (a wake the host refused counts nothing and may repeat after PENDING_HOLD), with at most
 * `max_items` (15) of the best new signals; the surplus is dismissed with a note. When no feed is left on the answer says
 * `starving: true` with the reason, and a scheduled read raises it once (notify) until a feed is on again.
 */
export async function radar_read(input, { store, now, fetch, env }) {
  // The library's <product>/radar.json sources join the schedule's own, each tagged with its product (radar-products.mjs).
  const lib = await productRadar(env);
  const seeds = [...(Array.isArray(input.sources) ? input.sources : []), ...lib.seeds];
  if (Array.isArray(input.sources) && input.sources.length > 40) fail('invalid_request', 'At most 40 sources.');
  const keywords = (Array.isArray(input.keywords) ? input.keywords : []).map(k => String(k).trim()).filter(Boolean).slice(0, 60);
  const lang = input.lang === 'vi' ? 'vi' : 'any';
  const known = new Set((await store.query('sources', [], { limit: 200 })).map(r => r.key));
  for (const s of seeds) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(s?.key)) || !publicHttps(s.url)) fail('invalid_request', 'A source needs a lowercase key and a public https url.');
    if (!known.has(s.key)) await store.insert('sources', { key: s.key, kind: s.kind ?? 'feed', url: s.url, ...(s.product ? { product: s.product } : {}) });
  }
  const rearmed = await syncProductSources(store, lib.seeds, lib.retiredBy);
  // Retired sources (dead, answering 429, or the wrong language) are switched off for good (fails 0: no retry); their rows
  // and signals stay. A source already off (by failures or the network) can be retired too, which ends its retries.
  const retired = [];
  for (const key of [...(Array.isArray(input.retire) ? input.retire.slice(0, 40) : []), ...lib.retire.filter(k => !lib.seeds.some(x => x.key === k))]) {
    const row = await store.one('sources', [eq('key', String(key))]);
    if (row && isFeed(row) && row.last_error !== 'retired') { await store.update('sources', [eq('key', row.key)], { disabled_at: row.disabled_at ?? iso(now), fails: 0, retry_after: null, last_error: 'retired' }); retired.push(row.key); }
  }
  const perCall = Math.min(Math.max(Number(input.per_call) || 2, 1), 5);
  const minMs = (Number(input.min_hours) || 6) * HOUR;
  const all = (await store.query('sources', [], { limit: 200 })).filter(isFeed);
  const retryDue = r => offByFailures(r) && now >= retryAt(r) && !resting(r, now);
  const skipped = all.filter(r => r.disabled_at && !retryDue(r)).map(r => ({ source: r.key, why: `tắt: ${r.last_error ?? 'không đọc được'}${offByFailures(r) ? `; thử lại từ ${new Date(Math.max(retryAt(r), now)).toISOString().slice(0, 10)}` : ''}` }))
    .concat(all.filter(r => !r.disabled_at && resting(r, now)).map(r => ({ source: r.key, why: `nghỉ đến ${r.retry_after.slice(0, 16)}: ${r.last_error ?? ''}`.trim() })));
  const sources = all
    .filter(r => retryDue(r) || (!r.disabled_at && !resting(r, now) && (!r.last_read_at || now - Date.parse(r.last_read_at) >= minMs)))
    .sort((a, b) => Date.parse(a.last_read_at ?? 0) - Date.parse(b.last_read_at ?? 0)).slice(0, perCall);
  const read = [];
  for (const src of sources) {
    let items = [], error = null, status = 0;
    try {
      const res = await fetch(src.url, { redirect: 'follow', signal: AbortSignal.timeout(15_000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; soot-radar/1.0)', Accept: 'application/atom+xml, application/rss+xml, application/xml, text/xml' } });
      if (!res.ok) { status = res.status; error = `HTTP ${res.status}`; }
      else {
        const body = (await res.text()).slice(0, 1_500_000);
        status = res.status;
        // A page that is not RSS, Atom or RDF (a login wall, an HTML error page) is a failure, not an empty feed.
        if (/<(?:rss|feed|rdf:RDF)\b/i.test(body)) items = parseFeed(body); else error = 'not_a_feed';
      }
    } catch (e) { error = e?.name === 'TimeoutError' ? 'timeout' : 'unreachable'; }
    let fresh = 0, off = 0;
    for (const it of items.slice(0, 40)) {
      if (await store.one('signals', [eq('url', it.url)])) continue;
      const score = relevance(it, lib.per[src.product] ?? { keywords, lang });
      await store.insert('signals', { ref: 'RS-' + keyOf(it.url), source: src.key, ...(src.product ? { product: src.product } : {}), title: it.title, url: it.url, summary: it.summary, state: score ? 'new' : 'dismissed', score, ...(score ? {} : { note: 'tự bỏ: ngoài chủ đề' }), found_at: iso(now) });
      if (score) fresh++; else off++;
    }
    // A network error (no status) and a 429 rest the source and count nothing; any other error is a failure.
    const rest = error && !status ? NET_REST : status === 429 ? DAY : 0;
    const counted = error && !rest;
    const fails = !error ? 0 : counted ? (src.fails ?? 0) + 1 : (src.fails ?? 0);
    const retrying = !!src.disabled_at;
    // A retry that reads turns the source back on; one the source answered with an error (a 429 too) keeps it off for
    // another RETRY_OFF; a network error on the retry says nothing about the source: it rests and is retried after.
    const off_now = retrying ? (!error ? false : status ? true : null) : !!(counted && fails >= MAX_FAILS);
    const disabled_at = off_now === true ? iso(now) : off_now === false ? null : src.disabled_at ?? null;
    await store.update('sources', [eq('key', src.key)], { last_read_at: iso(now), last_error: retrying && off_now === null ? src.last_error : error, fails, retry_after: rest ? iso(now + rest) : null, disabled_at });
    read.push({ source: src.key, new: fresh, ...(off ? { off_topic: off } : {}), ...(error ? { error } : {}), ...(retrying ? { retried: true } : {}), ...(off_now === true ? { disabled: true } : retrying && off_now === false ? { enabled: true } : {}) });
    if (off_now === true) skipped.push({ source: src.key, why: `${retrying ? 'vẫn tắt, thử lại lần nữa' : `tắt sau ${fails} lần lỗi`}: ${error}; thử lại từ ${iso(now + RETRY_OFF).slice(0, 10)}` });
    else if (retrying && error) skipped.push({ source: src.key, why: `vẫn tắt, nghỉ đến ${iso(now + rest).slice(0, 16)}: ${error}` });
  }
  const starving = radarStarving((await store.query('sources', [], { limit: 200 })), now);
  const raised = (await store.one('settings', [eq('key', 'radar_starving')]))?.value ?? null;
  // Raised once per starving spell, by a scheduled read only; a feed back on ends the spell.
  const raiseNow = !!starving && input.schedule === true && !raised?.raised_at;
  if (raiseNow) await setSetting(store, 'radar_starving', { since: iso(now), raised_at: iso(now), reason: starving.reason });
  else if (!starving && raised) await setSetting(store, 'radar_starving', null);
  let waiting = await store.query('signals', [eq('state', 'new')], { limit: 500 });
  // `at` is the last wake the triage Soot answered (it read or marked the batch); `pending_at` a wake not answered yet.
  // A wake the host refused (a token budget, a stopped Soot) is never answered, so it does not start the gap: after
    // PENDING_HOLD (or wake_gap_hours, when shorter; 0 holds nothing) the same batch may wake again.
  const woke = (await store.one('settings', [eq('key', 'radar_woke')]))?.value ?? { at: null };
  const sinceWake = waiting.filter(s => !woke.at || (s.found_at ?? '') > woke.at).length;
  const threshold = Math.min(Math.max(Number(input.wake_at) || 8, 1), 60);
  const gapMs = Math.max(Number(input.wake_gap_hours ?? 20), 0) * HOUR;
  const rested = !woke.at || now - Date.parse(woke.at) >= gapMs;
  const waitingAnswer = woke.pending_at && now - Date.parse(woke.pending_at) < Math.min(PENDING_HOLD, gapMs);
  const wake = input.schedule === true && sinceWake >= threshold && rested && !waitingAnswer;
  const cap = Math.min(Math.max(Number(input.max_items) || MAX_WAKE_ITEMS, 1), MAX_WAKE_ITEMS);
  let dropped = 0;
  if (wake) {
    await setSetting(store, 'radar_woke', { at: woke.at ?? null, pending_at: iso(now) });
    // The triage Soot is shown the best few, never the whole backlog.
    const ranked = [...waiting].sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || String(b.found_at).localeCompare(String(a.found_at)));
    for (const s of ranked.slice(cap)) { await store.update('signals', [eq('ref', s.ref)], { state: 'dismissed', note: 'tự bỏ: vượt giới hạn mỗi lần' }); dropped++; }
    waiting = ranked.slice(0, cap);
  }
  return { read, new_total: read.reduce((n, r) => n + r.new, 0), waiting: waiting.length, ...(retired.length ? { retired } : {}), ...(rearmed.length ? { rearmed } : {}), ...(lib.problems.length ? { config_problems: lib.problems } : {}), ...(skipped.length ? { skipped } : {}), ...(dropped ? { dropped } : {}),
    ...(starving ? { starving: true, starving_reason: starving.reason, message: starving.message, ...(starving.retry_from ? { retry_from: starving.retry_from } : {}) } : { starving: false }),
    ...(raiseNow ? { summary: `${starving.message} Raise ONE report_blocker saying so to the founder (which sources are off and why: radar_read skipped); do not raise it again, the radar raises it once until a source is on again.` } : {}),
    notify: wake || raiseNow, wake, ...(wake ? { wake_items: waiting.length } : {}) };
}

/** The triage Soot answered the wake: the gap starts at that wake, not at a refused one. */
async function answeredWake(store) {
  const woke = (await store.one('settings', [eq('key', 'radar_woke')]))?.value;
  if (woke?.pending_at) await setSetting(store, 'radar_woke', { at: woke.pending_at });
}

/** signals_list is a read tool (the host gives it a read-only storage token): it never answers the wake;
 * signals_mark, which the triage Soot calls on every batch, does. A signal is about the product its source belongs to now.
 * `product` keeps that product's signals; without
 * it a run about one product (the envelope's project) sees that product's signals and the ones of no product. */
export async function signals_list(input, { store, project = null }) {
  const state = SIGNAL_STATES.includes(input.state) ? input.state : 'new';
  const asked = PRODUCT.test(String(input.product ?? '')) ? input.product : null;
  const run = !asked && PRODUCT.test(String(project ?? '')) ? project : null;
  const limit = Math.min(Number(input.limit) || (state === 'new' ? MAX_WAKE_ITEMS : 20), state === 'new' ? MAX_WAKE_ITEMS : 40);
  const about = await signalProduct(store);
  const all = (await store.query('signals', [eq('state', state)], { order: 'found_at', desc: true, limit: 500 })).map(r => ({ ...r, product: about(r) }))
    .filter(r => (asked ? r.product === asked : !run || !r.product || r.product === run));
  const rows = all.slice(0, limit);
  // A new signal's score is the radar's keyword relevance, used only to rank the wake; a triaged one's is the 0–3 grade.
  return { state, ...(asked || run ? { product: asked || run } : {}), signals: rows.map(r => ({ ref: r.ref, source: r.source, title: r.title, url: r.url, summary: short(r.summary, 220), ...(r.product ? { product: r.product } : {}), ...(r.note ? { note: r.note } : {}),
    ...(state !== 'new' && r.action ? { score: r.score, action: r.action } : {}) })), more: Math.max(0, all.length - rows.length),
    // How many are this product's own, for a schedule's wake rule: a signal of no product is shown to every product and is no one's reason to wake.
    ...(asked || run ? { own: all.filter(r => r.product === (asked || run)).length } : {}) };
}

const PRODUCT = /^[a-z0-9][a-z0-9-]{0,31}$/;
export const SIGNAL_ACTIONS = ['blog', 'video', 'social', 'seo', 'watch', 'none'];
const MAKES_A_PIECE = new Set(['blog', 'video', 'social', 'seo']);

/** signals_mark {items:[{ref, state, note?, score?, action?}]}: all or nothing, so one wrong ref changes none.
 * score (0–3) and action come together: the weekly review grades what the daily triage kept. */
export async function signals_mark(input, { store }) {
  const items = Array.isArray(input.items) ? input.items : [];
  if (!items.length || items.length > 40) fail('invalid_request', 'items is 1–40 {ref, state, note, score, action}.');
  const seen = new Set();
  const rows = [];
  for (const it of items) {
    if (!['kept', 'dismissed', 'used'].includes(it?.state) || seen.has(it.ref)) fail('invalid_request', 'Each ref once, with state kept, dismissed or used.');
    if (it.state === 'kept' && !String(it.note ?? '').trim()) fail('invalid_request', 'A kept signal needs a one-line note: the angle and why now.');
    const graded = it.score !== undefined || it.action !== undefined;
    if (graded) {
      if (!Number.isInteger(it.score) || it.score < 0 || it.score > 3 || !SIGNAL_ACTIONS.includes(it.action)) fail('invalid_request', `${it.ref}: score (0–3) and action (${SIGNAL_ACTIONS.join(', ')}) go together.`);
      if (MAKES_A_PIECE.has(it.action) && it.score < 2) fail('invalid_request', `${it.ref}: action ${it.action} makes a piece, which needs score 2 or 3; a weaker signal is watch or none.`);
    }
    seen.add(it.ref);
    const row = await store.one('signals', [eq('ref', it.ref)]);
    if (!row) fail('not_found', `No signal ${it.ref}.`);
    rows.push([row, it]);
  }
  const about = await signalProduct(store);
  for (const [row, it] of rows) {
    const product = about(row);
    const grade = it.action !== undefined ? { score: it.score, action: it.action } : {};
    await store.update('signals', [eq('ref', row.ref)], { state: it.state, note: short(it.note, 300) || row.note || null, ...(product && product !== row.product ? { product } : {}), ...grade });
  }
  await answeredWake(store);
  return { marked: rows.length, ...(rows.some(([, it]) => it.action !== undefined) ? { graded: rows.filter(([, it]) => it.action !== undefined).length } : {}) };
}

/** The kept signals a writer may use: newest first, unused. */
export async function keptSignals(store, n = 3) {
  const rows = await store.query('signals', [eq('state', 'kept')], { order: 'found_at', desc: true, limit: n });
  return rows.map(r => ({ ref: r.ref, title: short(r.title, 100), angle: short(r.note, 160), url: r.url, ...(r.action ? { score: r.score, action: r.action } : {}) }));
}
