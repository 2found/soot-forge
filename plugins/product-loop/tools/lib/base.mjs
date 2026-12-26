// Shared helpers of the product-loop tools: errors, the plugin-storage client (contract plugin-storage v1), dates and texts.

import { storageClient } from './plugin-storage.mjs';

export class LoopError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
export const fail = (code, message) => { throw new LoopError(code, message); };

/** An env this machine does not set: nothing to do, said quietly (the runtime reads it as `skipped`). */
export const skippedFor = key => ({ ok: true, skipped: true, reason_code: 'optional_credential', key, notify: false, wake: false });

export const { storage, wrap } = storageClient({ fail });
export { eq, inList, getState, setState } from './plugin-storage.mjs';

export const iso = ms => new Date(ms).toISOString();
export const short = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };

// ---------- addresses ----------
const HTTPS = /^https:\/\/[^/\s]+/, LOCAL = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/;
/** An https address (plain http only to this machine) as a URL, or null. */
export function safeUrl(raw) {
  const s = String(raw ?? '').trim();
  if (!s || !(HTTPS.test(s) || LOCAL.test(s))) return null;
  try { return new URL(s); } catch { return null; }
}
