// Which product a call is about. Where its code is, is the factory's to know.
import { fail } from './base.mjs';

/** A product id as the data carries it (the id of the team that runs it). */
export const PRODUCT = /^[a-z0-9][a-z0-9_-]{0,63}$/;
export const productId = v => (typeof v === 'string' && PRODUCT.test(v.trim()) ? v.trim() : null);

/**
 * The product a call is about: its `product` input, else the team's own (`SOOT_TEAM`), else null. An input
 * that is not a product id is refused, never guessed.
 */
export function scopeProduct(input, env) {
  if (input?.product !== undefined && input.product !== null && input.product !== '') {
    const p = productId(input.product);
    if (!p) fail('invalid_request', 'product là mã sản phẩm (a-z, 0-9, -, _).');
    return p;
  }
  return productId(env?.SOOT_TEAM);
}
