// Which product a call is about. Where its code is, is the factory's to know.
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
