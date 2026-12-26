// Which product a call is about, and the project (the code on this machine) a product is built in.
import { fail } from './base.mjs';

/** A product id as the data carries it (the Nest's project of the same id). */
export const PRODUCT = /^[a-z0-9][a-z0-9_-]{0,63}$/;
export const productId = v => (typeof v === 'string' && PRODUCT.test(v.trim()) ? v.trim() : null);

/**
 * The product a call is about: its `product` input, else the run's own (`SOOT_PROJECT`), else null (every product). An input
 * that is not a product id is refused, never guessed.
 */
export function scopeProduct(input, env) {
  if (input?.product !== undefined && input.product !== null && input.product !== '') {
    const p = productId(input.product);
    if (!p) fail('invalid_request', 'product là mã sản phẩm (a-z, 0-9, -, _).');
    return p;
  }
  return productId(env?.SOOT_PROJECT);
}

/** The `PRODUCT_REPOS` entries (`product=<project>`, split by comma or newline), the first of a product wins. */
function projects(env) {
  const out = new Map();
  for (const raw of String(env.PRODUCT_REPOS ?? '').split(/[,\n]/)) {
    const at = raw.indexOf('='), id = at > 0 ? productId(raw.slice(0, at)) : null, project = raw.slice(at + 1).trim();
    if (id && project && !out.has(id)) out.set(id, project);
  }
  return out;
}
const fallback = env => String(env.PRODUCT_REPO ?? '').trim();
/** The project a product builds in: its `PRODUCT_REPOS` entry, else `PRODUCT_REPO`; '' when none. */
export const projectOf = (env, product) => projects(env).get(productId(product)) ?? fallback(env);
/** Does this machine build anything at all? */
export const hasBuild = env => !!fallback(env) || projects(env).size > 0;
/**
 * Does this machine build for this product? A `PRODUCT_REPOS` entry names the product, so it is its own. The PRODUCT_REPO
 * fallback is every product's, except that a product's own run (its project) must be the same product.
 */
export const buildsHere = (env, product) => projects(env).has(productId(product)) || (!!fallback(env) && !(env.SOOT_PROJECT && product && env.SOOT_PROJECT !== product));
