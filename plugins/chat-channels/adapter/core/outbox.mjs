// Outbox consumer: per-chat ordered delivery
// and journal-first dedup by receipt_id. The stream, its resume and the batched acks
// are the SDK's (link.js).
import {ChannelError, isRunEvent} from './link.js';
import {exitOf} from './client.mjs';
import {PlatformError, sleep} from './errors.mjs';
import {renderItem, renderParts} from './render.mjs';
import {wordItem} from './words.mjs';

const KNOWN = new Set(['reply', 'attention', 'attention_resolved', 'brief', 'notice', 'retract']);
const IN_PLACE = new Set(['question', 'decision']);
// A platform that says how long to wait is waited for here, this long at most and this
// often: many cards settled at once are edited one after the other in one chat.
const WAIT_MOST = 30, WAIT_TIMES = 5;

// The adapter's own lock: outside a DM only a question/decision with an asker, its
// resolution, notices, replies and retracts are posted, and any item the host
// addressed to the owner chat (`place: "owner_chat"`). A refusal only: the
// choices shown are still exactly the item's, never inferred from its kind.
function refusedOutsideDM(item) {
  if (item.chat.kind === 'dm') return false;
  if (item.kind === 'brief') return true;
  if (item.kind !== 'attention') return false;
  if (item.attention?.place === 'owner_chat') return false;
  return !IN_PLACE.has(item.attention?.kind) || !item.attention?.asker;
}

export class Outbox {
  // platform: {name, send(chat, text, {buttons, replyTo}) → id, edit(chat, id, text) → id}
  constructor({link, journal, platform, getSession, typing = null, log = () => {}, onHealth = () => {}, wait = seconds => sleep(seconds * 1000)}) {
    Object.assign(this, {link, journal, platform, getSession, typing, log, onHealth, wait});
    this.queues = new Map();
    this.acks = new Set();
    this.stopping = false;
  }

  async run(signal) {
    try { for await (const item of this.link.stream({signal})) if (!isRunEvent(item)) this.dispatch(item); }
    catch (error) { throw exitOf(error); }
  }

  dispatch(item) {
    if (!item.chat?.id) { this.log('outbox_bad_item'); return this.ack(item, {status: 'skipped'}); }
    const key = String(item.chat.id);
    const previous = this.queues.get(key) ?? Promise.resolve();
    const next = previous.then(() => this.process(item)).catch(error => this.fail(error));
    this.queues.set(key, next);
    next.finally(() => { if (this.queues.get(key) === next) this.queues.delete(key); });
  }

  fail(error) {
    // Exit conditions (token rejected, credential dead) surface through run()'s caller.
    if (!this.fatal) this.fatal = error;
    this.onFatal?.(error);
  }

  async process(item) {
    if (this.stopping) return;   // not started: the host redelivers it
    this.ack(item, await this.deliver(item));
  }

  async deliver(item) {
    const receipt = item.receipt_id;
    if (!KNOWN.has(item.kind)) return {status: 'skipped'};
    if (refusedOutsideDM(item)) return {status: 'skipped'};
    const journaled = this.journal.delivered(receipt);
    if (journaled) return {status: 'delivered', platform_message_ids: journaled};
    const inPlace = item.kind === 'attention_resolved' || item.kind === 'retract';
    let rendered;
    try { rendered = (inPlace ? renderItem : renderParts)(wordItem(item, this.getSession()), {platform: this.platform, copy: this.getSession()?.copy}); }
    catch (error) {
      // A malformed item would crash the adapter on every redelivery: give it up.
      this.log('outbox_render_failed', {receipt_id: receipt, kind: item.kind, name: error?.name});
      return {status: 'failed', reason: 'render_failed'};
    }
    let ids;
    try {
      ids = item.kind === 'attention_resolved' ? await this.resolve(item, rendered) : item.kind === 'retract' ? await this.retract(item, rendered) : await this.post(item, rendered);
    } catch (error) {
      if (!(error instanceof PlatformError) || error.tokenInvalid) throw error;
      this.onHealth('degraded', error.code, error.reason);
      this.log('outbox_platform_failed', {receipt_id: receipt, code: error.code, retryable: error.retryable});
      // The contract's own state for it: the host does not send it again on a timer.
      if (error.unknown) return {status: 'unknown'};
      return {status: 'failed', reason: error.code, retryable: error.retryable};
    }
    if (!ids) return {status: 'skipped'};
    this.journal.recordDelivery(receipt, item.chat.id, ids);
    this.onHealth('connected');
    return {status: 'delivered', platform_message_ids: ids.map(String)};
  }

  // Each message of an item once: what a try before this one posted stays.
  async post(item, parts) {
    this.typing?.stop(item.chat);
    const ids = [...this.journal.posted(item.receipt_id)];
    for (const part of parts.slice(ids.length)) {
      ids.push(String(await this.patiently(() => this.platform.send(item.chat, part.text, {
        buttons: part.buttons, replyTo: ids.length ? null : item.in_reply_to?.platform_message_id ?? null,
      }))));
      if (ids.length < parts.length) this.journal.recordDelivery(item.receipt_id, item.chat.id, ids, {partial: true});
    }
    return ids;
  }

  // One platform call, made again after the wait a 429 names. Only this chat waits.
  async patiently(call) {
    for (let waits = 0; ; waits++) {
      try { return await call(); }
      catch (error) {
        const seconds = error instanceof PlatformError ? error.retryAfter : 0;
        if (!seconds || seconds > WAIT_MOST || waits === WAIT_TIMES || this.stopping) throw error;
        await this.wait(seconds);
        if (this.stopping) throw error;
      }
    }
  }

  // Edit every message that showed the item; a message that cannot be edited any
  // more gets the text as a new post instead.
  async resolve(item, rendered) {
    const ids = [];
    const repost = () => this.patiently(() => this.platform.send(item.chat, rendered.text, {buttons: [], replyTo: item.in_reply_to?.platform_message_id ?? null}));
    const targets = (item.resolved?.edit ?? []).flatMap(edit => edit.platform_message_ids ?? []);
    for (const id of targets) {
      try {
        ids.push(String(await this.patiently(() => this.platform.edit(item.chat, id, rendered.text))));
      } catch (error) {
        if (!(error instanceof PlatformError) || error.retryable || error.tokenInvalid) throw error;
        ids.push(String(await repost()));
      }
    }
    if (!targets.length) ids.push(String(await repost()));
    return ids;
  }

  // Replaces what the withdrawn item posted with the sentence that says so. A
  // message this process never posted, or cannot edit any more, stays: null,
  // and the skipped ack tells the member it is still there.
  async retract(item, rendered) {
    const targets = this.journal.delivered(item.retract?.receipt_id) ?? [];
    const ids = [];
    for (const id of targets) {
      try { ids.push(String(await this.patiently(() => this.platform.edit(item.chat, id, rendered.text)))); }
      catch (error) {
        if (!(error instanceof PlatformError) || error.retryable || error.tokenInvalid) throw error;
        return null;
      }
    }
    return ids.length ? ids : null;
  }

  // An item the stream brought twice (a reconnect while it was being posted) is acked once.
  ack(item, {status, ...options}) {
    const sent = this.link.ack(item.seq, status, options).then(({results}) => {
      const own = results?.find(result => result.receipt_id === item.receipt_id);
      if (own?.ok === false) this.log('outbox_ack_refused', {receipt_id: item.receipt_id, code: own.code});
    }, error => {
      if (error instanceof ChannelError && error.status === 0) return;   // acked already, or stopping
      if (error?.status === 401) return this.fail(exitOf(error));
      this.log('outbox_ack_status', {receipt_id: item.receipt_id, status: error?.status, code: error?.code});
    }).finally(() => this.acks.delete(sent));
    this.acks.add(sent);
  }

  // SIGTERM: let in-flight deliveries finish, then send their acks.
  async drain() {
    this.stopping = true;
    await Promise.allSettled([...this.queues.values()]);
    await Promise.allSettled([...this.acks]);
  }
}
