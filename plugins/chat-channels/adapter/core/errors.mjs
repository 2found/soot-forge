import {backoff as step} from './link.js';

export {sleep} from './link.js';

// Process outcomes the contract fixes: 0 = credential dead or
// replaced (the supervisor decides), 78 = configuration the adapter cannot fix.
export const EXIT_OK = 0;
export const EXIT_CONFIG = 78;

export class ExitError extends Error {
  constructor(code, detail) {
    super(`exit ${code}: ${detail}`);
    this.exitCode = code;
    this.detail = detail;
  }
}

// A platform call that failed. `retryable` decides the outbox ack;
// `tokenInvalid` means the platform refused the bot's setup (exit 78); `reason` is the
// StatusReport reason, `code` stays the low-level detail.
export class PlatformError extends Error {
  constructor(code, {retryable = false, tokenInvalid = false, retryAfter = 0, editGone = false, unknown = false, reason = null} = {}) {
    super(code);
    this.code = code;
    this.reason = reason;
    this.retryable = retryable;
    this.tokenInvalid = tokenInvalid;
    this.retryAfter = retryAfter;
    this.editGone = editGone;
    this.unknown = unknown;
  }
}

// A request that failed before it could reach the platform: sending it again
// cannot say anything twice.
const NOT_SENT = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH', 'UND_ERR_CONNECT_TIMEOUT']);
export const notSent = error => NOT_SENT.has(error?.cause?.code ?? error?.code);

// A platform that stops answering is given up after `ms`, never waited for.
export const within = (ms, signal) => signal ? AbortSignal.any([signal, AbortSignal.timeout(ms)]) : AbortSignal.timeout(ms);

// Logs carry codes and ids only: never message text, tokens or platform payloads.
export function makeLogger(stream = process.stderr) {
  return (event, fields = {}) => {
    try { stream.write(JSON.stringify({at: new Date().toISOString(), event, ...fields}) + '\n'); } catch {}
  };
}

// A deadline for Promise.race that never keeps the process alive on its own.
export const deadline = ms => new Promise(resolve => setTimeout(resolve, ms).unref?.());

// Platform calls wait as host calls do; `attempt` counts from 0 here.
export const backoff = (attempt, base, max) => step(attempt + 1, base, max);
