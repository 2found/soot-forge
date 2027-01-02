// Delivery journal in SOOT_CHANNEL_STATE_DIR. It holds
// ids only — finished inbound request ids, receipt_id → platform message ids, the
// outbox cursor and the platform offset — never message text or tokens.
import {mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const TTL_MS = 7 * 24 * 3600 * 1000;
const PRUNE_MS = 3600 * 1000;
const FILE = 'journal.json';

export class Journal {
  constructor(dir, {now = Date.now} = {}) {
    this.dir = dir;
    this.now = now;
    mkdirSync(dir, {recursive: true, mode: 0o700});
    this.state = {v: 1, inbound: {}, receipts: {}, cursor: null, offset: null};
    try {
      const loaded = JSON.parse(readFileSync(join(dir, FILE), 'utf8'));
      if (loaded?.v === 1) Object.assign(this.state, loaded);
    } catch {}
    this.prune();
    // chat + message id → receipt, rebuilt from the file: a reply names one on every message.
    this.byMessage = new Map();
    for (const [id, entry] of Object.entries(this.state.receipts)) this.index(id, entry);
  }

  index(receiptID, entry) { for (const id of entry.ids) this.byMessage.set(`${entry.chat} ${id}`, receiptID); }

  prune() {
    this.pruned = this.now();
    const floor = this.pruned - TTL_MS;
    for (const [id, at] of Object.entries(this.state.inbound)) if (at < floor) delete this.state.inbound[id];
    for (const [id, entry] of Object.entries(this.state.receipts)) if (entry.at < floor) {
      delete this.state.receipts[id];
      for (const message of entry.ids) this.byMessage?.delete(`${entry.chat} ${message}`);
    }
  }

  // Atomic replace: a crash leaves either the old or the new journal, never half of one.
  save() {
    if (this.now() - this.pruned > PRUNE_MS) this.prune();
    const path = join(this.dir, FILE);
    const temp = `${path}.${process.pid}.tmp`;
    writeFileSync(temp, JSON.stringify(this.state), {mode: 0o600});
    renameSync(temp, path);
  }

  hasInbound(requestID) { return Object.hasOwn(this.state.inbound, requestID); }
  finishInbound(requestID) {
    this.state.inbound[requestID] = this.now();
    this.save();
  }

  delivered(receiptID) {
    const entry = this.state.receipts[receiptID];
    return entry && !entry.partial ? entry.ids : null;
  }
  // The messages already posted of an item that takes several: a retry goes on from there.
  posted(receiptID) { return this.state.receipts[receiptID]?.ids ?? []; }
  recordDelivery(receiptID, chatID, ids, {partial = false} = {}) {
    const entry = this.state.receipts[receiptID] = {chat: String(chatID), ids: ids.map(String), at: this.now(), ...(partial ? {partial} : {})};
    this.index(receiptID, entry);
    this.save();
  }

  // Which outbox item a platform message belongs to (for reply_to.receipt_id).
  receiptFor(chatID, messageID) {
    return this.byMessage.get(`${chatID} ${messageID}`) ?? null;
  }

  get cursor() { return this.state.cursor; }
  setCursor(seq) {
    if (this.state.cursor !== null && seq <= this.state.cursor) return;
    this.state.cursor = seq;
    this.save();
  }

  get offset() { return this.state.offset; }
  setOffset(offset) {
    this.state.offset = offset;
    this.save();
  }
}
