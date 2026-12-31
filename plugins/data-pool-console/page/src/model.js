// @ts-check
// What the page sends and how it reads the answer. The body of every call is
// the data-pool interface body {kind, input} (docs/app-interface.md): the same
// the app's link sheets and knowledge picker send, so the page and those
// callers share one contract with the view/action tools.

export const VIEW_KINDS = ['overview', 'pools', 'query', 'activity', 'status'];
export const ACTION_KINDS = ['write', 'manage'];

/** @param {string} kind @param {object} [input] */
export function viewBody(kind, input = {}) {
  if (!VIEW_KINDS.includes(kind)) throw new Error(`unsupported data-pool view: ${kind}`);
  return { kind, input };
}
/** @param {string} kind @param {object} input */
export function actionBody(kind, input) {
  if (!ACTION_KINDS.includes(kind)) throw new Error(`unsupported data-pool action: ${kind}`);
  return { kind, input };
}

/** A random id from getRandomValues, which works in an opaque-origin frame where randomUUID may not. */
export function randomID(prefix = 'r', bytes = 12) {
  return prefix + '-' + Array.from(globalThis.crypto.getRandomValues(new Uint8Array(bytes)), b => b.toString(16).padStart(2, '0')).join('');
}

/** @typedef {{ ok: true, output: any, receipt?: any } | { ok: false, error: { code: string, message: string } }} CallResult */
/** The kit's answer to an action as one value: it rejects with a code, and a page must tell refused from unknown. @param {Promise<any>} call @returns {Promise<CallResult>} */
export const outcome = call => call.then(r => ({ ok: true, ...r }), e => ({ ok: false, error: { code: e.code ?? 'error', message: e.message } }));

export const PAGE = 20;
export const listDocuments = (/** @type {string} */ pool, after = '') => viewBody('query', { action: 'list', pool, limit: PAGE, ...(after ? { after } : {}) });
export const searchDocuments = (/** @type {string} */ pool, /** @type {string} */ query, offset = 0) => viewBody('query', { action: 'search', pool, query, offset, limit: PAGE });
export const readDocument = (/** @type {string} */ pool, /** @type {string} */ id, offset = 0) => viewBody('query', { action: 'read', pool, id, offset, limit: 8192 });
export const listPools = (organized = false, after = '') => viewBody('pools', { limit: PAGE, ...(organized ? { parent: '' } : {}), ...(after ? { after } : {}) });
export const poolDetail = (/** @type {string} */ pool) => viewBody('pools', { pool });
export const activity = (/** @type {string} */ pool, after = '') => viewBody('activity', { pool, limit: PAGE, ...(after ? { after } : {}) });
export const requestStatus = (/** @type {string} */ requestID) => viewBody('status', { request_id: requestID });

/**
 * A document save. Revision and pool generation are the ones the person read; the
 * service refuses a stale pair as a conflict and the page keeps the draft.
 * @param {{ pool: string, id: string, title: string, content?: string, url?: string, source?: string, tags: string[], revision: number, generation: string }} d
 * @param {string} requestID
 */
export function saveDocument(d, requestID) {
  return actionBody('write', {
    action: 'upsert', pool: d.pool, id: d.id, title: d.title, generation: d.generation, expected_revision: d.revision,
    tags: d.tags, ...(d.url ? { url: d.url } : { content: d.content ?? '', ...(d.source ? { source: d.source } : {}) }), request_id: requestID,
  });
}
/** @param {{ pool: string, generation: string }} pool @param {{ id: string, revision: number }} doc @param {string} requestID */
export const removeDocument = (pool, doc, requestID) => actionBody('write', { action: 'remove', pool: pool.pool, id: doc.id, generation: pool.generation, expected_revision: doc.revision, request_id: requestID });
/** A collection starts closed: the service opens one only once it exists (setPublic). @param {{ pool: string, name: string, organized?: boolean }} p @param {string} requestID */
export const createPool = (p, requestID) => actionBody('manage', { action: 'pool_create', pool: p.pool, name: p.name, ...(p.organized ? { parent: '', inherit: true } : {}), request_id: requestID });
/** @param {{ id: string, generation: string, policy_revision: number }} pool @param {string} requestID */
export const removePool = (pool, requestID) => actionBody('manage', { action: 'pool_remove', pool: pool.id, generation: pool.generation, expected_policy_revision: pool.policy_revision, request_id: requestID });

/**
 * Public or private: whether Soots that answer the public may read the pool
 * (the service's reserved knowledge reader). Only a host manager's call is
 * accepted; the generation and policy revision are the ones the person read.
 * @param {{ id: string, generation: string, policy_revision: number }} pool @param {boolean} value @param {string} requestID
 */
export const setPublic = (pool, value, requestID) => actionBody('manage', { action: 'pool_update', pool: pool.id, public: value, generation: pool.generation, expected_policy_revision: pool.policy_revision, request_id: requestID });

/**
 * One reading of a call result.
 * - done: the service stored a terminal `succeeded` receipt (`replayed` when it was an earlier save).
 * - conflict: a revision/generation went stale; the draft stays.
 * - rejected: refused with a reason; nothing changed.
 * - failed: the service stored a terminal failure.
 * - busy: the host had no free slot (429); nothing ran, the same request may be sent again.
 * - unknown: no answer, or still running; check the request before anything else.
 * @param {CallResult} result
 * @returns {{ state: 'done' | 'conflict' | 'rejected' | 'failed' | 'busy' | 'unknown', replayed?: boolean, message?: string, output?: any }}
 */
const LOST = new Set(['request_in_flight', 'timeout', 'result_unknown', 'unavailable', 'miniapp_call_failed']);

export function classify(result) {
  if (!result.ok) {
    const { code, message } = result.error;
    // Refused before it ran (busy, a reload in progress): resend the same id.
    if (code === 'busy' || code === 'reloading') return { state: 'busy' };
    // A lost answer or a server fault may follow a write that ran (soot-pages
    // result_unknown): keep the pending id, check or resend it, never a new id.
    if (LOST.has(code) || /^http_5\d\d$/.test(code)) return { state: 'unknown', message };
    if (/conflict|stale|revision/i.test(message) || code === 'conflict') return { state: 'conflict', message };
    return { state: 'rejected', message };
  }
  const out = result.output ?? {};
  if (out.status === 'error') return { state: out.code === 'conflict' ? 'conflict' : 'rejected', message: out.message, output: out };
  if (out.status === 'failed') return { state: 'failed', message: out.reason, output: out };
  if (out.status === 'succeeded') {
    // `replayed` is the host's own flag (soot-pages §3, inside the receipt), never a clock comparison.
    return { state: 'done', replayed: result.receipt?.replayed === true || !!out.replay, output: out };
  }
  if (out.status === 'pending' || out.status === 'uncertain') return { state: 'unknown', output: out };
  return { state: 'unknown', message: 'unrecognized receipt', output: out };
}

/** The document under an edit was deleted meanwhile: said by a save over its revision, or by reading it again. @param {string} [message] */
export const isGone = message => /does not exist yet|is not in (the )?collection/.test(message ?? '');

/** A view answer, or an Error carrying the tool's own code. @param {any} output */
export function viewOutput(output) {
  if (output?.status === 'error') throw Object.assign(new Error(output.message || 'refused'), { code: output.code || 'rejected' });
  return output;
}

// Draft recovery (D2.2): only the request id and binding metadata survive a
// reload, never document contents or credentials. Storage may be blocked (an
// opaque-origin frame, private mode): every access is guarded and the page
// works without it.
export const RECOVERY_KEY = 'soot.library.pending.v1';
const RECOVERY_FIELDS = ['request_id', 'kind', 'action', 'pool', 'at'];

/** @param {{ request_id: string, kind: string, action: string, pool: string, at: string }} pending */
export function recoveryRecord(pending) {
  return Object.fromEntries(RECOVERY_FIELDS.map(k => [k, String(/** @type {any} */ (pending)[k] ?? '')]));
}
/** @param {() => Storage | undefined} storage @returns {boolean} whether it was stored */
export function remember(storage, /** @type {any} */ pending) {
  try {
    const s = storage();
    if (!s) return false;
    if (pending) s.setItem(RECOVERY_KEY, JSON.stringify(recoveryRecord(pending)));
    else s.removeItem(RECOVERY_KEY);
    return true;
  } catch { return false; }
}
/** The saved record when it is a valid pending write, else null. @param {any} saved */
export function validRecord(saved) {
  const ok = (/** @type {unknown} */ v, max = 256) => typeof v === 'string' && v.length > 0 && v.length <= max;
  if (!saved || typeof saved !== 'object' || !/^[A-Za-z0-9_-]{8,64}$/.test(saved.request_id) || !ACTION_KINDS.includes(saved.kind) || !ok(saved.action, 32) || !ok(saved.pool)) return null;
  return recoveryRecord(saved);
}
/** @param {() => Storage | undefined} storage */
export function recall(storage) {
  try {
    const raw = storage()?.getItem(RECOVERY_KEY);
    return raw ? validRecord(JSON.parse(raw)) : null;
  } catch { return null; }
}

// Behind a host the frame has no usable storage (an opaque-origin sandbox), so
// the record is held by the app through three view calls (B20): `draft.get`,
// `draft.set` with `value` and `draft.clear`, 8 KB of JSON at most. `io` is
// (kind, value?) => Promise<{ok, output}>; with no host (a page opened on
// its own) the sessionStorage path above is the fallback.
/** @typedef {(kind: 'draft.get' | 'draft.set' | 'draft.clear', value?: object) => Promise<{ ok: boolean, output?: any }>} DraftIO */
/** @param {DraftIO | undefined} io @param {() => Storage | undefined} storage */
export async function rememberDraft(io, storage, /** @type {any} */ pending) {
  if (!io) return remember(storage, pending);
  try {
    const out = pending ? await io('draft.set', recoveryRecord(pending)) : await io('draft.clear');
    return out.ok === true;
  } catch { return false; }
}
/** @param {DraftIO | undefined} io @param {() => Storage | undefined} storage */
export async function recallDraft(io, storage) {
  if (!io) return recall(storage);
  try {
    const out = await io('draft.get');
    return out.ok ? validRecord(out.output?.value) : null;
  } catch { return null; }
}
