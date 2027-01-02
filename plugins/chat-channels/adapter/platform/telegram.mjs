// Telegram Bot API side: getUpdates long polling, HTML messages, inline keyboards.
import {PlatformError, notSent, backoff, sleep, within} from '../core/errors.mjs';
import {Lanes} from '../core/lanes.mjs';
import {PICTURE_BYTES, PICTURE_MIME, download} from '../core/pictures.mjs';

const CALL_MS = 30_000, FILE_MS = 60_000;
const THREADS_KEPT = 1000;
const CONFLICT_BACKOFF_MAX = 5 * 60_000;
const MEMBER_COUNT_TTL_MS = 10 * 60_000;
const GONE = new Set(['left', 'kicked']);
const ATTACHMENTS = ['photo', 'document', 'sticker', 'voice', 'video', 'audio', 'animation', 'video_note'];

const escHTML = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const style = {
  text: escHTML,
  bold: inner => `<b>${inner}</b>`,
  italic: inner => `<i>${inner}</i>`,
  code: text => `<code>${escHTML(text)}</code>`,
  pre: text => `<pre>${escHTML(text)}</pre>`,
  link: (label, url) => `<a href="${escHTML(url).replace(/"/g, '&quot;')}">${escHTML(label)}</a>`,
};
const plainOf = html => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

export class Telegram {
  constructor({token, apiBase = 'https://api.telegram.org', fetch = globalThis.fetch, log = () => {}, pollTimeout = 25, backoffBase = 1000}) {
    this.name = 'telegram';
    this.limit = 4096;
    this.style = style;
    this.movedTo = new Map();        // old chat id → the id Telegram gave it since
    this.threads = new Map();        // chat + message id → forum topic
    this.token = token;
    this.apiBase = apiBase.replace(/\/+$/, '');
    this.fetch = fetch;
    this.log = log;
    this.pollTimeout = pollTimeout;
    this.backoffBase = backoffBase;
    this.me = null;
    this.memberCounts = new Map();   // chat id → {count, at}
  }

  async call(method, params = {}, {signal} = {}) {
    let response, body;
    try {
      response = await this.fetch(`${this.apiBase}/bot${this.token}/${method}`, {
        method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(params),
        signal: within(method === 'getUpdates' ? this.pollTimeout * 1000 + CALL_MS : CALL_MS, signal),
      });
      body = await response.json().catch(error => { if (error?.name === 'SyntaxError') return null; throw error; });
    } catch (error) {
      if (signal?.aborted) throw error;
      // A message whose answer was lost may be in the chat already.
      throw new PlatformError('telegram_network', {retryable: true, unknown: method.startsWith('send') && !notSent(error), reason: 'platform_unreachable'});
    }
    if (body?.ok) return body.result;
    if (body === null && response.ok && method.startsWith('send')) throw new PlatformError('telegram_no_answer', {retryable: true, unknown: true, reason: 'platform_unreachable'});
    const status = body?.error_code ?? response.status;
    const description = String(body?.description ?? '').toLowerCase();
    if (status === 401 || (status === 404 && method === 'getMe')) throw new PlatformError(`telegram_${method.toLowerCase()}_${status}`, {tokenInvalid: true, reason: 'platform_token_rejected'});
    if (status === 429) throw new PlatformError('telegram_429', {retryable: true, retryAfter: Number(body?.parameters?.retry_after) || 1, reason: 'platform_rate_limited'});
    // 409 on getUpdates: a webhook is set, or another program polls this bot.
    if (status === 409) throw new PlatformError('telegram_409', {retryable: true, reason: description.includes('webhook') ? 'telegram_webhook_active' : 'telegram_poll_conflict'});
    if (status >= 500) throw new PlatformError(`telegram_${status}`, {retryable: true, reason: 'platform_unreachable'});
    if (description.includes('message is not modified')) throw new PlatformError('telegram_not_modified');
    if (status === 403) throw new PlatformError('telegram_403_blocked');
    if (body?.parameters?.migrate_to_chat_id) throw Object.assign(new PlatformError('telegram_moved'), {movedTo: String(body.parameters.migrate_to_chat_id)});
    if (description.includes("can't parse entities")) throw new PlatformError('telegram_bad_markup');
    const editGone = description.includes('message to edit not found') || description.includes("can't be edited");
    throw new PlatformError(`telegram_${status}`, {editGone});
  }

  async start() {
    const me = await this.call('getMe');
    this.me = me;
    return {id: String(me.id), username: me.username, display_name: me.first_name};
  }

  links() {
    const bot = this.me?.username;
    return bot ? {dm: `https://t.me/${bot}?start={code}`, group: `https://t.me/${bot}?startgroup={code}`} : null;
  }

  // Telegram update → inbound event, or null.
  eventFromUpdate(update) {
    const me = this.me;
    // The bot left or was removed from a group.
    if (update.my_chat_member) {
      const change = update.my_chat_member;
      const chat = chatOf(change.chat);
      if (!chat || chat.kind === 'dm' || String(change.new_chat_member?.user?.id) !== String(me.id)) return null;
      return GONE.has(change.new_chat_member.status) ? {requestID: `tg:${me.id}:u:${update.update_id}`, chat, left: true} : null;
    }
    if (update.callback_query) {
      const query = update.callback_query;
      const chat = query.message?.chat;
      return {
        requestID: `tg:${me.id}:cb:${query.id}`, callbackID: query.id,
        sender: sender(query.from), chat: chat ? chatOf(chat) : null, addressed: true,
        messageID: query.message ? String(query.message.message_id) : null, button: query.data ?? '',
      };
    }
    const message = update.message;
    if (!message) return null;
    const chat = chatOf(message.chat);
    if (!chat) return null;
    // A group that grows gets another id; everything about it follows.
    if (message.migrate_to_chat_id) {
      const movedTo = String(message.migrate_to_chat_id);
      this.movedTo.set(chat.id, movedTo);
      return {requestID: `tg:${me.id}:u:${update.update_id}`, chat, movedTo};
    }
    if (message.from?.is_bot) return null;
    if (message.is_topic_message && message.message_thread_id) this.inThread(chat.id, message.message_id, message.message_thread_id);
    let text = message.text ?? message.caption ?? '';
    const entities = message.entities ?? message.caption_entities ?? [];
    const username = (me.username ?? '').toLowerCase();
    let addressed = chat.kind === 'dm' || message.reply_to_message?.from?.id === me.id;
    let command = null, payload = '', foreign = false;
    const strip = [];
    for (const entity of entities) {
      const piece = text.slice(entity.offset, entity.offset + entity.length);
      if (entity.type === 'mention' && piece.slice(1).toLowerCase() === username) { addressed = true; strip.push(entity); }
      else if (entity.type === 'text_mention' && entity.user?.id === me.id) { addressed = true; strip.push(entity); }
      else if (entity.type === 'bot_command' && entity.offset === 0) {
        const [name, target] = piece.slice(1).split('@');
        if (target && target.toLowerCase() !== username) foreign = true;
        else {
          if (target) addressed = true;
          // `/owner@<bot> CODE` is matched as `/owner CODE`, /start alike.
          if (target && ['owner', 'start'].includes(name.toLowerCase())) strip.push({offset: entity.offset + 1 + name.length, length: target.length + 1});
          if (name === 'start' || name === 'new') {
            command = name;
            payload = text.slice(entity.length).trim();
          }
        }
      }
    }
    if (foreign && !strip.length && chat.kind !== 'dm') addressed = false;
    for (const entity of [...strip].sort((a, b) => b.offset - a.offset))
      text = text.slice(0, entity.offset) + text.slice(entity.offset + entity.length);
    return {
      requestID: `tg:${me.id}:u:${update.update_id}`,
      sender: sender(message.from), chat, addressed,
      messageID: String(message.message_id),
      text: text.trim(),
      // A photo, or a document sent as a file that is a picture, is a picture
      //; anything else is an attachment the adapter refuses.
      pictures: picturesOf(message),
      attachment: ATTACHMENTS.some(kind => message[kind] !== undefined && !(kind === 'photo' || (kind === 'document' && PICTURE_MIME.has(message.document.mime_type)))),
      command, payload,
      replyToMessageID: message.reply_to_message ? String(message.reply_to_message.message_id) : null,
    };
  }

  // GetFile, then the file URL. The token is in the URL, so the
  // download error never carries it.
  async picture(picture) {
    return download(picture, async ref => {
      const file = await this.call('getFile', {file_id: ref});
      if (!file?.file_path) return null;
      return this.fetch(`${this.apiBase}/file/bot${this.token}/${file.file_path}`, {signal: within(FILE_MS)});
    });
  }

  inThread(chatID, messageID, thread) {
    this.threads.set(`${chatID} ${messageID}`, thread);
    if (this.threads.size > THREADS_KEPT) this.threads.delete(this.threads.keys().next().value);
  }

  // Long polling. The offset moves past an update only after the inbound pipeline
  // journaled it, so a crash re-reads it and re-sends the same request_id.
  async listen(inbound, journal, signal, onHealth = () => {}) {
    let attempt = 0;
    while (!signal.aborted) {
      let updates;
      try {
        updates = await this.call('getUpdates', {
          offset: journal.offset ?? undefined, timeout: this.pollTimeout, allowed_updates: ['message', 'callback_query', 'my_chat_member'],
        }, {signal});
        attempt = 0;
        onHealth('connected');
      } catch (error) {
        if (signal.aborted) return;
        if (!(error instanceof PlatformError) || error.tokenInvalid) throw error;
        onHealth('degraded', error.code, error.reason);
        this.log('telegram_poll_failed', {code: error.code, reason: error.reason});
        // A conflict only clears when the person acts (webhook removed, other poller
        // stopped): keep trying, at most every 5 minutes.
        const max = error.code === 'telegram_409' ? CONFLICT_BACKOFF_MAX : undefined;
        await sleep(Math.max(error.retryAfter * 1000, backoff(attempt++, this.backoffBase, max)), signal);
        continue;
      }
      // Chats run beside each other; the offset moves past what is done with nothing
      // open before it, so a crash re-reads exactly the rest.
      const lanes = new Lanes(), open = updates.map(update => update.update_id);
      const settled = new Set();
      await Promise.all(updates.map(update => {
        const event = this.eventFromUpdate(update);
        return lanes.run(event?.chat?.id ?? '', async () => {
          if (signal.aborted) return;
          if (event?.chat) await inbound.handleSafely(event);
          else if (event?.callbackID) await this.toast(event, null).catch(() => {});
          settled.add(update.update_id);
          let last = null;
          while (settled.has(open[0])) last = open.shift();
          if (last !== null) journal.setOffset(last + 1);
        });
      }));
    }
  }

  // Ops shared with the core.
  async send(chat, text, {buttons = [], replyTo = null} = {}) {
    const params = {chat_id: chat.id, text, parse_mode: 'HTML', link_preview_options: {is_disabled: true}};
    if (buttons.length) params.reply_markup = {inline_keyboard: buttons.map(button => [button.token
      ? {text: button.label, callback_data: button.token} : {text: button.label, url: button.url}])};
    if (replyTo) params.reply_parameters = {message_id: Number(replyTo), allow_sending_without_reply: true};
    const thread = replyTo && this.threads.get(`${chat.id} ${replyTo}`);
    if (thread) params.message_thread_id = thread;
    const message = await this.written('sendMessage', params);
    return String(message.message_id);
  }

  typing(chat) { return this.call('sendChatAction', {chat_id: this.movedTo.get(chat.id) ?? chat.id, action: 'typing'}); }

  // A call that writes text: to where the chat is now, and without the markup
  // when Telegram cannot read it, since words without bold beat no words.
  async written(method, params) {
    params = {...params, chat_id: this.movedTo.get(params.chat_id) ?? params.chat_id};
    try { return await this.call(method, params); }
    catch (error) {
      if (error.movedTo) {
        this.movedTo.set(params.chat_id, error.movedTo);
        return this.call(method, {...params, chat_id: error.movedTo});
      }
      if (error.code !== 'telegram_bad_markup') throw error;
      const {parse_mode: _, ...plain} = params;
      return this.call(method, {...plain, text: plainOf(params.text)});
    }
  }

  async edit(chat, messageID, text) {
    try {
      await this.written('editMessageText', {
        chat_id: chat.id, message_id: Number(messageID), text, parse_mode: 'HTML',
        link_preview_options: {is_disabled: true}, reply_markup: {inline_keyboard: []},
      });
    } catch (error) {
      if (error.code !== 'telegram_not_modified') throw error;
    }
    return String(messageID);
  }

  // Cached per chat; a failed lookup is cached too and the count omitted.
  async memberCount(chat) {
    const cached = this.memberCounts.get(chat.id);
    if (cached && Date.now() - cached.at < MEMBER_COUNT_TTL_MS) return cached.count;
    let count = null;
    try { count = await this.call('getChatMemberCount', {chat_id: chat.id}); }
    catch (error) {
      if (error?.tokenInvalid) throw error;
      this.log('telegram_member_count_failed', {code: error?.code});
    }
    if (!Number.isInteger(count)) count = null;
    this.memberCounts.set(chat.id, {count, at: Date.now()});
    return count;
  }

  async deleteMessage(chat, messageID) {
    if (!messageID) return false;
    try { return Boolean(await this.call('deleteMessage', {chat_id: chat.id, message_id: Number(messageID)})); }
    catch { return false; }
  }

  async toast(event, text) {
    if (!event.callbackID) return;
    const params = {callback_query_id: event.callbackID};
    if (text) params.text = String(text).slice(0, 200);
    await this.call('answerCallbackQuery', params);
  }

  ops() {
    return {
      say: (chat, text, {replyTo} = {}) => this.send(chat, text, {replyTo}),
      sayPrivately: (event, text) => this.send(event.chat, text, {replyTo: event.messageID}),
      deleteMessage: (chat, id) => this.deleteMessage(chat, id),
      toast: (event, text) => this.toast(event, text),
      memberCount: chat => this.memberCount(chat),
      picture: picture => this.picture(picture),
    };
  }
}

function chatOf(chat) {
  if (chat.type === 'private') return {id: String(chat.id), kind: 'dm'};
  if (chat.type === 'group' || chat.type === 'supergroup') return {id: String(chat.id), kind: 'group', ...(chat.title ? {title: chat.title} : {})};
  return null;
}

function sender(user = {}) {
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
  return {id: String(user.id), ...(name ? {name} : {}), ...(user.username ? {username: user.username} : {})};
}

// The largest photo size within the host's per-picture bound (the sizes grow;
// a size without file_size is taken as fitting and checked on download).
function picturesOf(message) {
  const out = [];
  if (Array.isArray(message.photo) && message.photo.length) {
    const fits = message.photo.filter(p => !(p.file_size > PICTURE_BYTES));
    const best = (fits.length ? fits : message.photo).at(-1);
    out.push({ref: best.file_id, mime: 'image/jpeg', name: `photo-${message.message_id}.jpg`, size: best.file_size});
  }
  const doc = message.document;
  if (doc && PICTURE_MIME.has(doc.mime_type))
    out.push({ref: doc.file_id, mime: doc.mime_type, name: doc.file_name || `image-${message.message_id}`, size: doc.file_size});
  return out;
}
