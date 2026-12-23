// Products: which product a row belongs to, where each product's scoreboard comes from, and which
// metric is its north star. The plugin serves one business with one or more products. Every row it
// writes carries `product`. An older imported row may have none. It reads as its opportunity's
// product, else the host's (said by a caller, else the product of the single SCOREBOARD_URL board),
// and the next write labels it. Nothing is dropped.
import { eq, isNull, getState, setState, safeUrl, fail } from './base.mjs';

/** A product id as the data carries it (Nest's project of the same id narrows the page to it). */
export const PRODUCT = /^[a-z0-9][a-z0-9_-]{0,63}$/;
export const productId = v => (typeof v === 'string' && PRODUCT.test(v.trim()) ? v.trim() : null);

/**
 * The product a call is about: its `product` input, else the run's own (`SOOT_PROJECT`, set when the run came from a goal,
 * a task or a schedule of a product), else null (every product, as a single-product deployment always did). An input that
 * is not a product id is refused, never guessed.
 */
export function scopeProduct(input, env) {
  if (input?.product !== undefined && input.product !== null && input.product !== '') {
    const p = productId(input.product);
    if (!p) fail('invalid_request', 'product là mã sản phẩm (a-z, 0-9, -, _).');
    return p;
  }
  return productId(env?.SOOT_PROJECT);
}

/** The product's own scoreboard address (the setting SCOREBOARD_URL), as a source: {product, url, own} or null when unset. */
export function ownSource(settings, product) {
  if (!product || !settings?.scoreboard_url) return null;
  return { product, url: safeUrl(settings.scoreboard_url), own: true, legacy: false };
}
/**
 * The scoreboard sources this runtime's env names. `SCOREBOARD_URLS` has one per product: `product=https://…` entries split
 * by comma or newline; a mapped product wins over the board's own label. `SCOREBOARD_URL` is the single source of before
 * products: its board names its own product, and its state keys stay `sync` and `baseline:<week>`. An entry that is not that
 * shape, or whose address is not https (or this machine), is skipped and counted, never guessed.
 */
export function scoreboardSources(env) {
  const out = [], bad = [];
  for (const raw of String(env.SCOREBOARD_URLS ?? '').split(/[,\n]/).map(s => s.trim()).filter(Boolean)) {
    const at = raw.indexOf('=');
    const product = at > 0 ? productId(raw.slice(0, at)) : null, url = at > 0 ? safeUrl(raw.slice(at + 1)) : null;
    if (!product || !url || out.some(s => s.product === product)) { bad.push(product ?? '?'); continue; }
    out.push({ product, url, legacy: false });
  }
  const single = safeUrl(env.SCOREBOARD_URL);
  if (single) out.push({ product: null, url: single, legacy: true });
  return { sources: out.slice(0, 16), bad };
}
/**
 * The sources to read, one per product, in this order: the product's own setting (SCOREBOARD_URL with SCOREBOARD_KEY), its
 * SCOREBOARD_URLS entry, the single SCOREBOARD_URL when that is its board (the host's, or not known yet). A product with
 * none of them has its recorded metrics. With no product: every source the env names, each product once.
 */
export function sourcesFor({ env, settings }, want, host) {
  const { sources } = scoreboardSources(env);
  if (!want) return sources.filter(s => !s.legacy || !host || !sources.some(m => m.product === host));
  const own = ownSource(settings, want) ?? sources.find(s => s.product === want) ?? sources.find(s => s.legacy && (!host || host === want));
  return own ? [own] : [];
}
/**
 * `SCOREBOARD_KEYS`: `product=key` entries split by comma or newline, one key per product API (a key is never
 * sent to another product's API). A malformed entry is skipped and counted, never guessed. Keys are never logged.
 */
export function scoreboardKeys(env) {
  const keys = new Map();
  let bad = 0;
  for (const raw of String(env.SCOREBOARD_KEYS ?? '').split(/[,\n]/).map(s => s.trim()).filter(Boolean)) {
    const at = raw.indexOf('=');
    const product = at > 0 ? productId(raw.slice(0, at)) : null, key = at > 0 ? raw.slice(at + 1).trim() : '';
    if (!product || !/^[\x21-\x7e]{8,512}$/.test(key) || keys.has(product)) { bad++; continue; }
    keys.set(product, key);
  }
  return { keys, bad };
}
const settingKey = env => (env.SCOREBOARD_KEY && !String(env.SCOREBOARD_KEY).includes('${user_config.') ? env.SCOREBOARD_KEY : null);
/** The key for one source, never another's: the product's setting, its SCOREBOARD_KEYS entry, or PRODUCT_ADMIN_KEY for the single URL. */
export const keyFor = (source, env, keys = scoreboardKeys(env).keys) => (source.own ? settingKey(env) : source.legacy ? env.PRODUCT_ADMIN_KEY || null : keys.get(source.product) ?? null);
/** State keys of one source: the single URL keeps the keys it always had. */
export const syncKey = s => (s.legacy ? 'sync' : `sync:${s.product}`);
export const baselineKey = (s, week) => (s.legacy ? `baseline:${week}` : `baseline:${s.product}:${week}`);

const METRIC_KEY = /^[a-z][a-z0-9_]{0,47}$/;
/** `NORTH_STAR`: a metric key for every product, or `product=key` entries (comma separated), or both. */
export function northStarOf(env, product) {
  let all = null, own = null;
  for (const part of String(env.NORTH_STAR ?? '').split(',').map(s => s.trim()).filter(Boolean)) {
    const at = part.indexOf('=');
    if (at < 0) { if (METRIC_KEY.test(part)) all = part; continue; }
    const key = part.slice(at + 1).trim();
    if (productId(part.slice(0, at)) === product && METRIC_KEY.test(key)) own = key;
  }
  return own ?? all;
}

/** The host's product: what Nest says, else what this plugin learned from the single SCOREBOARD_URL board. */
export async function hostProduct(store, said) {
  return productId(said) ?? productId(await getState(store, 'host_product'));
}
export async function rememberHost(store, product) {
  const p = productId(product);
  if (p && (await getState(store, 'host_product')) !== p) await setState(store, 'host_product', p);
}

/** Which product a stored row belongs to: its own, else its opportunity's, else the host's, else null. */
export const rowProduct = (row, oppProduct, host, ref) => productId(row.product) ?? oppProduct.get(row[ref]) ?? host ?? null;

const LABELED = [['decisions', 'opportunity_ref'], ['handoffs', 'opportunity'], ['topics', 'opportunity_ref']];
/**
 * Label rows that carry no product with their opportunity's product, else the host's.
 * Idempotent and bounded: write tools run it, so unlabeled rows do not linger. Returns how many rows it labeled.
 */
export async function adoptProducts(store, host) {
  let labeled = 0;
  const cache = new Map();
  const ofOpp = async ref => {
    if (!ref) return null;
    if (!cache.has(ref)) cache.set(ref, productId((await store.one('opportunities', [eq('ref', ref)]))?.product));
    return cache.get(ref);
  };
  for (const [table, ref] of LABELED) {
    for (const row of await store.query(table, [isNull('product')], { desc: true, limit: 200 })) {
      const product = (await ofOpp(row[ref])) ?? productId(host);
      if (!product) continue;
      labeled += await store.update(table, row.id, { product });
    }
  }
  return labeled;
}
