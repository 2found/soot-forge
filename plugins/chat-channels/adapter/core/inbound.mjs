// Platform-neutral inbound pipeline (Soot's docs/contracts/channel-adapter.md
// and channel-places.md).
//
// An event is {requestID, sender, chat, addressed, messageID, text, attachment, pictures,
// command: null|'new'|'start', payload, button, replyToMessageID}, or
// {requestID, chat, left: true} when the bot left or was removed from a chat, or
// {requestID, chat, movedTo} when the platform gave the chat another id. The
// platform supplies `ops`: say(chat, formatted, {replyTo}), sayPrivately(event, formatted),
// deleteMessage(chat, messageID) → boolean, toast(event, text|null),
// memberCount(chat) → integer|null. The platform downloads a picture with
// ops.picture({ref, mime, name, size}) → {name, mime, data} (core/pictures.mjs).
import {detectSecret} from './secrets.mjs';
import {plainText} from './render.mjs';
import {say} from './copy.mjs';
import {wordToast} from './words.mjs';
import {PictureError} from './pictures.mjs';

// Refusals whose one notice is posted in a group too, threaded.
const GROUP_NOTICES = new Set(['rate_limited', 'guest_budget']);

// A host-served pattern, case-insensitive; a missing or broken one matches nothing.
function matches(pattern, text) {
  if (!pattern || !text) return false;
  try { return new RegExp(pattern, 'i').test(text); } catch { return false; }
}

export class Inbound {
  constructor({client, journal, platform, getSession, ops, typing = null, log = () => {}}) {
    this.typing = typing;
    this.claimed = new Set();   // groups named since the session began that the host listens to
    this.client = client;
    this.journal = journal;
    this.platform = platform;
    this.getSession = getSession;
    this.ops = ops;
    this.log = log;
  }

  get copy() { return this.getSession()?.copy ?? {}; }

  // Handles one platform update end to end. The request id is journaled only after
  // the host gave a final answer; a crash before that re-sends with the same id.
  async handle(event) {
    if (event.left || event.movedTo) {
      const outcome = event.left ? await this.left(event) : await this.moved(event);
      this.log('inbound', {request_id: event.requestID, outcome});
      return outcome;
    }
    if (this.journal.hasInbound(event.requestID)) {
      if (event.button) await this.ops.toast(event, null).catch(() => {});
      return 'duplicate';
    }
    const outcome = await this.route(event);
    if (outcome !== 'dropped') this.journal.finishInbound(event.requestID);
    this.log('inbound', {request_id: event.requestID, outcome});
    return outcome;
  }

  // A bug or an unexpected platform failure on one update must not wedge the
  // stream: log it and move on. Exits and a rejected bot token still propagate.
  async handleSafely(event) {
    try { return await this.handle(event); }
    catch (error) {
      if (error?.exitCode !== undefined || error?.tokenInvalid) throw error;
      this.log('inbound_error', {request_id: event.requestID, name: error?.name, code: error?.code});
      return 'error';
    }
  }

  async route(event) {
    // Unaddressed group/guild messages never leave the adapter; an
    // owner chat claim is a command, so it counts as addressed.
    const claim = this.claimCode(event);
    if (!event.addressed && event.chat.kind !== 'dm' && claim === null) return this.listens(event.chat) ? this.overheard(event) : 'dropped';
    if (event.button) return this.answer(event);
    if (claim !== null) return this.claim(event, claim);

    // The code pattern also matches ordinary 8-letter words ("Schedule"), so a
    // pattern-only match from a sender who is already linked is a message.
    // Unlinked senders are admitted too: theirs is still a claim.
    let code = this.pairingCode(event);
    let admitted = null;
    if (code && event.command !== 'start' && event.chat.kind === 'dm') {
      const {status, body} = await this.client.post('/v1/channel/admission', {sender: event.sender, chat: event.chat, addressed: true});
      if (status === 200 && body.admitted === true && body.principal?.linked !== false) { code = null; admitted = true; }
    }
    if (code) {
      if (event.chat.kind !== 'dm') {
        await this.ops.sayPrivately(event, this.text(this.copy.pair_in_dm)).catch(error => this.log('say_failed', {code: error?.code}));
        return 'pair_in_dm';
      }
      const {status, body} = await this.client.post('/v1/channel/pairings/claim', {
        request_id: event.requestID, sender: event.sender, chat: event.chat, code,
      });
      await this.reply(event, body.reply);
      return status === 200 ? 'paired' : body.code || `claim_${status}`;
    }

    admitted ??= await this.admit(event);
    if (admitted !== true) return admitted;
    if (event.attachment) {
      await this.reply(event, this.copy.attachment_refused);
      return 'attachment_refused';
    }
    // Pictures go on only from a DM on a binding with images on.
    const pictures = event.command ? [] : (event.pictures ?? []);
    if (pictures.length && (this.getSession()?.binding?.images !== true || event.chat.kind !== 'dm')) {
      await this.reply(event, this.copy.attachment_refused);
      return 'images_refused';
    }
    if (event.command) {
      const {status, body} = await this.client.post('/v1/channel/conversations/resolve', {
        request_id: event.requestID, sender: event.sender, chat: event.chat, new: event.command === 'new',
      });
      await this.reply(event, body.reply ?? body.notice);
      return status === 200 ? `resolved_${event.command}` : body.code || `resolve_${status}`;
    }
    const text = (event.text ?? '').trim();
    if (!text && !pictures.length) return 'empty';
    if (text && detectSecret(text)) return this.secret(event);
    const maxBytes = this.getSession()?.limits?.text_bytes ?? 16384;
    if (Buffer.byteLength(text) > maxBytes) {
      await this.reply(event, this.copy.too_long);
      return 'too_long';
    }
    const images = [];
    for (const picture of pictures) {
      try { images.push(await this.ops.picture(picture)); }
      catch (error) {
        if (!(error instanceof PictureError)) throw error;
        await this.reply(event, say(this.getSession(), error.code));
        return error.code;
      }
    }
    const body = {
      request_id: event.requestID, sender: event.sender, chat: event.chat,
      platform_message_id: String(event.messageID), text,
    };
    if (images.length) {
      body.images = images;
      // The body bound the session states; JSON and text add a little.
      const bound = this.getSession()?.limits?.message_bytes;
      if (bound && images.reduce((n, im) => n + im.data.length, 0) + Buffer.byteLength(text) + 4096 > bound) {
        await this.reply(event, say(this.getSession(), 'images_too_many'));
        return 'images_too_many';
      }
    }
    const receipt = event.replyToMessageID ? this.journal.receiptFor(event.chat.id, event.replyToMessageID) : null;
    if (receipt) body.reply_to = {receipt_id: receipt};
    const result = await this.client.post('/v1/channel/messages', body);
    if (result.status === 200 || result.status === 202) {
      if (!result.body.duplicate) this.typing?.start(event.chat);
      return result.body.duplicate ? 'message_duplicate' : 'message_accepted';
    }
    if (result.status === 413) await this.reply(event, images.length ? say(this.getSession(), 'images_too_many') : this.copy.too_long);
    else if (result.status === 422 && result.body.code === 'images_refused') await this.reply(event, this.copy.attachment_refused);
    else if (result.status === 422 && result.body.code === 'invalid_request' && images.length) await this.reply(event, say(this.getSession(), 'image_unreadable'));
    else if (result.status === 422) return this.secret(event);
    else await this.reply(event, result.body.reply ?? result.body.notice);
    return result.body.code || `message_${result.status}`;
  }

  async admit(event) {
    const request = {sender: event.sender, chat: await this.placeChat(event.chat), addressed: event.addressed || event.chat.kind === 'dm'};
    if (event.button) request.button = true;
    const {status, body} = await this.client.post('/v1/channel/admission', request);
    if (status !== 200) {
      await this.reply(event, body.notice ?? body.reply);
      return body.code || `admission_${status}`;
    }
    if (body.admitted === true) return true;
    // The host decides when a refusal gets its one fixed sentence; send it only then.
    // `blocked` is always silent, and a press never gets a message.
    const posted = event.chat.kind === 'dm' || (GROUP_NOTICES.has(body.reason) && !event.button);
    if (body.notice && body.reason !== 'blocked' && posted) await this.reply(event, body.notice);
    return `not_admitted_${body.reason || 'unknown'}`;
  }

  async answer(event) {
    const admitted = await this.admit({...event, addressed: true});
    if (admitted !== true) {
      await this.ops.toast(event, null).catch(error => this.log('toast_failed', {code: error?.code}));
      return admitted;
    }
    const {status, body} = await this.client.post('/v1/channel/answers', {
      request_id: event.requestID, sender: event.sender, chat: event.chat, token: event.button,
    });
    await this.ops.toast(event, wordToast(status, body, this.getSession())).catch(error => this.log('toast_failed', {code: error?.code}));
    return status === 200 ? (body.duplicate ? 'answer_duplicate' : 'answered') : body.code || `answer_${status}`;
  }

  // The host checks the code and that the sender is the linked owner. A 429
  // carries no sentence and is not retried: a claim must not hold the chat for minutes.
  async claim(event, code) {
    const {status, body} = await this.client.post('/v1/channel/places/claim', {
      request_id: event.requestID, sender: event.sender, chat: await this.placeChat(event.chat), code,
    }, {retryRateLimit: false});
    await this.reply(event, body.reply);
    if (status === 200 && body.place?.listen) this.claimed.add(event.chat.id);
    if (status === 200) return body.duplicate ? 'owner_chat_duplicate' : 'owner_chat';
    return body.code || `claim_${status}`;
  }

  // Not journaled: the host applies it on every call, and a Discord request id
  // names the chat, not one event.
  async left(event) {
    const {status, body} = await this.client.post('/v1/channel/places/left', {request_id: event.requestID, chat: event.chat});
    return status === 200 ? 'left' : body.code || `left_${status}`;
  }

  // Applied on every call too. A host from before this route has nothing to follow.
  async moved(event) {
    if (this.claimed.delete(event.chat.id)) this.claimed.add(event.movedTo);
    const {status, body} = await this.client.post('/v1/channel/places/moved', {request_id: event.requestID, chat: event.chat, to: event.movedTo});
    return status === 200 ? 'moved' : body.code || `moved_${status}`;
  }

  // A group the host names (session.places.listen) is a room of people: what does
  // not call the bot is passed on as such, and answered with nothing at all.
  listens(chat) { return this.claimed.has(chat.id) || (this.getSession()?.places?.listen ?? []).includes(chat.id); }

  async overheard(event) {
    const text = (event.text ?? '').trim();
    if (!text || event.command || detectSecret(text) || Buffer.byteLength(text) > (this.getSession()?.limits?.text_bytes ?? 16384)) return 'dropped';
    const {status, body} = await this.client.post('/v1/channel/messages', {
      request_id: event.requestID, sender: event.sender, chat: event.chat, platform_message_id: String(event.messageID), text, addressed: false,
    });
    return status === 202 ? 'overheard' : body.code || `overheard_${status}`;
  }

  // The chat as sent on admission and claim, with the member count when the
  // platform reports one.
  async placeChat(chat) {
    if (chat.kind === 'dm' || !this.ops.memberCount) return chat;
    const count = await this.ops.memberCount(chat).catch(error => {
      if (error?.exitCode !== undefined || error?.tokenInvalid) throw error;
      return null;
    });
    return Number.isInteger(count) && count >= 0 ? {...chat, member_count: count} : chat;
  }

  async secret(event) {
    const deleted = await this.ops.deleteMessage(event.chat, event.messageID).catch(() => false);
    await this.reply(event, this.copy.secret_warning);
    return deleted ? 'secret_deleted' : 'secret_warned';
  }

  pairingCode(event) {
    if (event.command === 'start') return event.payload?.trim() || null;
    if (event.command) return null;
    const pattern = this.getSession()?.pairing?.code_pattern;
    const text = (event.text ?? '').trim();
    return matches(pattern, text) ? text : null;
  }

  // Only outside a DM, matched on the text with the bot mention removed. The
  // code is what follows the command word.
  claimCode(event) {
    const pattern = this.getSession()?.places?.claim_pattern;
    const text = (event.text ?? '').trim();
    if (event.button || event.chat.kind === 'dm' || !matches(pattern, text)) return null;
    const space = text.search(/\s/);
    return space < 0 ? '' : text.slice(space).trim();
  }

  text(sentence) { return sentence ? plainText(sentence, this.platform) : ''; }

  async reply(event, sentence) {
    if (!sentence) return;
    try {
      await this.ops.say(event.chat, this.text(sentence), {replyTo: event.chat.kind === 'dm' ? null : event.messageID});
    } catch (error) {
      if (error?.exitCode !== undefined || error?.tokenInvalid) throw error;
      this.log('say_failed', {code: error?.code});
    }
  }
}
