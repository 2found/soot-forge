// Products: which product a row belongs to, where each product's scoreboard comes from, and which
// metric is its north star. The plugin serves one business with one or more products. Every row it
// writes carries `product`. An older imported row may have none. It reads as its opportunity's
// product, else the host's (said by a caller, else what the first scoreboard this business had named),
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

/**
 * The product's own scoreboard address (the setting SCOREBOARD_URL) as a source: {product, url}, or null when unset. The host
 * fills a product's settings for the run's own product, so they are never read as another product's address.
 */
export function ownSource({ settings, env }, product) {
  if (!product || !settings?.scoreboard_url || (env.SOOT_PROJECT && env.SOOT_PROJECT !== product)) return null;
  return { product, url: safeUrl(settings.scoreboard_url) };
}
/** The key of a product's own address, or null: it goes to that address and nowhere else. */
export const keyFor = env => (env.SCOREBOARD_KEY && !String(env.SCOREBOARD_KEY).includes('${user_config.') ? env.SCOREBOARD_KEY : null);
/** Where a product's last read is remembered. Before products had their own address, the one address wrote `sync`. */
export const HOST_SYNC = 'sync';
export const syncKey = product => `sync:${product}`;

const METRIC_KEY = /^[a-z][a-z0-9_]{0,47}$/;
/** The setting NORTH_STAR: a metric key for every product, or `product=key` entries (comma separated), or both. */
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

/** The host's product: what Nest says, else what this plugin learned when one address served the whole business. */
export async function hostProduct(store, said) {
  return productId(said) ?? productId(await getState(store, 'host_product'));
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
