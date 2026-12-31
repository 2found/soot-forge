// Shared helpers of the product tools: errors, the plugin-storage client, who is calling, texts, and what may not be stored.
import { storageClient } from './plugin-storage.mjs';

export class ProductError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
export const fail = (code, message) => { throw new ProductError(code, message); };
export const { storage, wrap } = storageClient({ fail });
export { eq, inList, isNull, lte, getState, setState } from './plugin-storage.mjs';

export const iso = ms => new Date(ms).toISOString();
export const short = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
/** Like short, but keeps line breaks. */
export const cut = (s, n) => { const t = String(s ?? '').replace(/[^\S\n]+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };

/** The person on the page: only the host sets these fields, never a model's input. */
export const onPage = ctx => !!(ctx?.miniapp ?? ctx?.page) && ctx?.viewer?.kind === 'operator';

/** A text of the input: trimmed, null when empty, refused when too long or when it carries a key. */
export function textOf(value, max, name) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') fail('invalid_request', `${name} phải là chữ.`);
  const t = value.trim();
  if (t.length > max) fail('invalid_request', `${name} dài quá ${max} ký tự.`);
  if (holdsKey(t)) fail('secret', `${name} có vẻ chứa khóa hay mật khẩu. Chỉ ghi tên khóa và nơi giữ nó.`);
  return t || null;
}
const KEYS = [/-----BEGIN [A-Z ]*PRIVATE KEY/, /\b(?:sk|pk|rk)[-_](?:live|test|ant|proj)[-_]\w{8,}/i, /\bgh[pousr]_\w{20,}/, /\bgithub_pat_\w{20,}/, /\bAKIA[0-9A-Z]{16}\b/, /\bAIza[\w-]{30,}/, /\bxox[abprs]-[\w-]{10,}/,
  /:\/\/[^\s/:@]+:[^\s/@]+@/, /\b(?:password|passwd|secret|token|api[_-]?key)\s*[=:]\s*(?!\$|<|\{)["']?[^\s"']{8,}/i];
export const holdsKey = s => KEYS.some(k => k.test(s));

/** An https address, or null. */
export function webUrl(raw) { try { const u = new URL(String(raw ?? '')); return u.protocol === 'https:' && !u.username && !u.password ? u.href : null; } catch { return null; } }

/** The next free ref of a table: P-1, P-2… The column is unique, so of two calls at once one tries again. */
export async function insertNumbered(store, table, prefix, row) {
  for (let i = 0; i < 5; i++) {
    const last = await store.query(table, [], { order: 'no', desc: true, limit: 1 }), no = (last[0]?.no ?? 0) + 1;
    try { await store.insert(table, { ref: `${prefix}-${no}`, no, ...row }); return `${prefix}-${no}`; } catch (e) { if (e.code !== 'conflict') throw e; }
  }
  return fail('conflict', 'Nhiều người cùng thêm một lúc. Bấm lại.');
}
