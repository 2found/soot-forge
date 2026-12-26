// This plugin's error and its plugin storage client (plugin-storage.mjs), newest rows first.
import { storageClient } from './plugin-storage.mjs';

export class CrmError extends Error {
  constructor(code, message, extra = {}) { super(message); this.code = code; this.extra = extra; }
}
export const fail = (code, message, extra) => { throw new CrmError(code, message, extra); };

export const { storage, wrap } = storageClient({ fail, desc: true });
export { PAGE, eq, gte, lte, isNull, inList } from './plugin-storage.mjs';
