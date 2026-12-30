// This plugin's error, its setup answers and its plugin storage client (plugin-storage.mjs), newest rows first.
import { storageClient } from './plugin-storage.mjs';

export class MarketingError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
export const fail = (code, message) => { throw new MarketingError(code, message); };
/** Post states being posted, posted or unconfirmed: the words may not change. */
export const IN_FLIGHT = ['publishing', 'published', 'unpublishing', 'uncertain'];

/** Where a person enters a key; the app opens it from this link. */
export const SETUP_LINK = 'nest://settings/setup';
/** An optional credential a sub-op needs and the host did not give: a decided answer, never a crash. */
export const needsCredential = (key, why) => {
  const message = `${why} Mở Kho khóa để nhập ${key} (${SETUP_LINK}).`;
  return { ok: false, reason_code: 'needs_credential', key, message, link: SETUP_LINK, error: { code: 'needs_credential', message } };
};
/** An optional credential that is not set: the tool has nothing to do and says so quietly. */
export const skippedFor = key => ({ ok: true, skipped: true, reason_code: 'optional_credential', key, notify: false, wake: false });

export const { storage, wrap } = storageClient({ fail, desc: true, searchLimit: 50 });
export { IN_MAX, eq, gte, lte, isNull, inList } from './plugin-storage.mjs';
