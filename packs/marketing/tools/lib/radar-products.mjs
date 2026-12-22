// Radar sources per product, read from the library on every run: `<product>/radar.json` under MARKETING_ROOT, next to
// the products listed in products.json. A team template never re-syncs once it is installed, so the sources live in the
// library, where the founder or a Soot edits them and the next radar_read sees the change.
//
// radar.json: {"sources": [{"key", "kind"?, "url"}], "keywords"?: [..], "lang"?: "vi"|"any", "retire"?: [key, ..]}.
// A source key is global (one row in `sources`), so a key another product already owns is left to that product and named
// in `problems`. A bad file never stops the others: its product is named in `problems` and the rest are read.
import { eq } from './store.mjs';
import { libraryRoot, readText } from './root.mjs';
import { loadProducts } from './library.mjs';
import { publicHttps } from './radar.mjs';

const KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const PER_PRODUCT = 30;
export const MAX_PRODUCT_SOURCES = 120;
/** A read that failed on this machine's network (no HTTP answer): the source is not at fault. */
export const NETWORK_ERRORS = new Set(['unreachable', 'timeout']);

/** One product's radar.json as {sources, keywords, lang, retire}, or {problem}. */
export function parseRadar(raw) {
  let j;
  try { j = JSON.parse(raw); } catch { return { problem: 'radar.json is not valid JSON.' }; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return { problem: 'radar.json is an object with sources, keywords, lang and retire.' };
  const sources = [], bad = [];
  for (const s of Array.isArray(j.sources) ? j.sources.slice(0, PER_PRODUCT) : []) {
    if (KEY.test(String(s?.key)) && String(s.key).length <= 48 && publicHttps(s?.url) && !sources.some(x => x.key === s.key)) sources.push({ key: s.key, kind: typeof s.kind === 'string' ? s.kind.slice(0, 24) : 'feed', url: s.url });
    else bad.push(String(s?.key ?? '?').slice(0, 48));
  }
  const words = a => (Array.isArray(a) ? a : []).map(k => String(k).trim()).filter(Boolean);
  return { sources, keywords: words(j.keywords).slice(0, 60).map(k => k.slice(0, 40)), lang: j.lang === 'vi' ? 'vi' : 'any', retire: words(j.retire).slice(0, 40).map(k => k.slice(0, 48)), ...(bad.length ? { problem: `ignored sources without a lowercase key and public https url: ${bad.join(', ')}` } : {}) };
}

/**
 * Every product's radar config: {seeds: [{key, kind, url, product}], retire: [key], retiredBy: {key: product}, per: {product: {keywords, lang}},
 * problems: [{product, problem}]}. No library, no products.json or no radar.json for a product is simply no sources.
 */
export async function productRadar(env) {
  const out = { seeds: [], retire: [], retiredBy: {}, per: {}, problems: [] };
  const lr = await libraryRoot(env);
  if (!lr.ok) return out;
  const owner = new Map();
  for (const p of await loadProducts({ root: lr.root }).catch(() => [])) {
    let raw;
    try { raw = await readText(lr.root, `${p.id}/radar.json`, 64 * 1024); } catch (e) { if (e.code !== 'not_found') out.problems.push({ product: p.id, problem: e.message }); continue; }
    const r = parseRadar(raw);
    if (r.problem) out.problems.push({ product: p.id, problem: r.problem });
    if (!r.sources) continue;
    out.per[p.id] = { keywords: r.keywords, lang: r.lang };
    out.retire.push(...r.retire);
    for (const k of r.retire) out.retiredBy[k] ??= p.id;
    for (const s of r.sources) {
      if (owner.has(s.key)) { out.problems.push({ product: p.id, problem: `source ${s.key} is already listed by ${owner.get(s.key)}` }); continue; }
      if (out.seeds.length >= MAX_PRODUCT_SOURCES) { out.problems.push({ product: p.id, problem: 'too many sources in the library (120)' }); break; }
      owner.set(s.key, p.id);
      out.seeds.push({ ...s, product: p.id });
    }
  }
  return out;
}

/**
 * Brings the `sources` table in line with the library, after radar_read added the new keys: a source belongs to the
 * product that lists it now (one moved to another radar.json moves here too), a row without a product that a product
 * retires belongs to that product, and a listed source that was switched off only by network errors (this machine offline, a timeout:
 * never the source's fault) is armed again with its failures cleared. A source a person retired, or one an HTTP answer
 * killed, stays off. Returns the keys armed again.
 */
export async function syncProductSources(store, seeds, retiredBy = {}) {
  const rearmed = [];
  for (const [key, product] of Object.entries(retiredBy)) {
    const row = await store.one('sources', [eq('key', key)]);
    if (row && !row.product) await store.update('sources', [eq('key', key)], { product });
  }
  for (const s of seeds) {
    const row = await store.one('sources', [eq('key', s.key)]);
    if (!row) continue;
    const set = {};
    if (row.product !== s.product) set.product = s.product;
    if (row.disabled_at && NETWORK_ERRORS.has(row.last_error)) { Object.assign(set, { disabled_at: null, fails: 0, retry_after: null }); rearmed.push(s.key); }
    if (Object.keys(set).length) await store.update('sources', [eq('key', s.key)], set);
  }
  return rearmed;
}

/** What a signal is about: the product its source belongs to now, else the one it was read for, else null. */
export async function signalProduct(store) {
  const owner = new Map((await store.query('sources', [], { limit: 200 })).map(r => [r.key, r.product ?? null]));
  return s => owner.get(s.source) ?? s.product ?? null;
}
