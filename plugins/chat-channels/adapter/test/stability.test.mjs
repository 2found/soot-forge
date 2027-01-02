// What kept a bot silent or lost words: a platform that hangs, one chat holding
// the others, a group that changes its id, markup Telegram refuses, a retry half way.
import assert from 'node:assert/strict';
import test from 'node:test';
import {PlatformError} from '../core/errors.mjs';
import {Inbound} from '../core/inbound.mjs';
import {Journal} from '../core/journal.mjs';
import {Outbox} from '../core/outbox.mjs';
import {Telegram} from '../platform/telegram.mjs';
import {tempDir, until} from './helpers.mjs';

const ME = {id: 70, username: 'shop_bot'};
// A Telegram answering each call from `answer(method, params)`.
function telegram(answer) {
  const calls = [];
  const bot = new Telegram({token: 't', pollTimeout: 0, backoffBase: 1, fetch: async (url, init) => {
    const method = url.split('/').at(-1), params = JSON.parse(init.body);
    calls.push({method, params});
    if (method === 'getUpdates') await new Promise(resolve => setTimeout(resolve, 5));
    const result = await answer(method, params, init.signal);
    const body = result?.error_code ? {ok: false, ...result} : {ok: true, result};
    return {ok: !result?.error_code, status: result?.error_code ?? 200, json: async () => body};
  }});
  bot.me = ME;
  return {bot, calls};
}
const update = (id, chat, text) => ({update_id: id, message: {message_id: id, from: {id: 5, first_name: 'A'}, chat, text}});
const dm = id => ({id, type: 'private'});

test('every call to the platform ends by itself', async () => {
  const signals = [];
  const {bot} = telegram((method, params, signal) => { signals.push(signal); return {message_id: 1}; });
  await bot.send({id: '1', kind: 'dm'}, 'x');
  assert.ok(signals[0] instanceof AbortSignal);
});

test('a chat that waits holds no other, and a crash re-reads exactly what was not done', async () => {
  const stop = new AbortController(), seen = [];
  const {bot} = telegram(method => method === 'getUpdates' && !seen.length ? [update(1, dm(10), 'slow'), update(2, dm(20), 'quick'), update(3, dm(10), 'after')] : []);
  const journal = new Journal(tempDir());
  let release;
  const held = new Promise(resolve => { release = resolve; });
  const listening = bot.listen({handleSafely: async event => { if (event.text === 'slow') await held; seen.push(event.text); }}, journal, stop.signal);
  await until(() => seen.includes('quick'));
  assert.deepEqual(seen, ['quick']);
  assert.equal(journal.offset, null);
  release();
  await until(() => journal.offset === 4);
  assert.deepEqual(seen, ['quick', 'slow', 'after']);
  stop.abort();
  await listening;
});

test('a group that changes its id is followed, in sending and for the host', async () => {
  const {bot, calls} = telegram((method, params) => params.chat_id === '-5' ? {error_code: 400, description: 'group chat was upgraded', parameters: {migrate_to_chat_id: -1005}} : {message_id: 9});
  const group = {id: '-5', kind: 'group'};
  assert.equal(await bot.send(group, 'x'), '9');
  await bot.send(group, 'y');
  assert.deepEqual(calls.map(call => call.params.chat_id), ['-5', '-1005', '-1005']);
  const event = bot.eventFromUpdate({update_id: 7, message: {message_id: 1, chat: {id: -5, type: 'group'}, migrate_to_chat_id: -1005}});
  assert.equal(event.movedTo, '-1005');
});

test('markup Telegram cannot read goes out as plain words', async () => {
  const {bot, calls} = telegram((method, params) => params.parse_mode ? {error_code: 400, description: "Bad Request: can't parse entities"} : {message_id: 3});
  assert.equal(await bot.send({id: '1', kind: 'dm'}, '<b>a &amp; b</b>'), '3');
  assert.equal(calls.at(-1).params.text, 'a & b');
});

test('an answer of several messages goes on where it stopped', async () => {
  const journal = new Journal(tempDir()), sent = [];
  let fail = true;
  const platform = {name: 'x', limit: 100, style: {text: t => t, bold: t => t, italic: t => t, code: t => t, pre: t => t, link: t => t},
    send: async (chat, text) => { if (sent.length === 1 && fail) { fail = false; throw new PlatformError('x_500', {retryable: true}); } sent.push(text); return String(sent.length); }};
  const outbox = new Outbox({link: {}, journal, platform, getSession: () => ({copy: {}})});
  const item = {receipt_id: 'ob_1', kind: 'reply', chat: {id: '1', kind: 'dm'}, text: ['a', 'b', 'c'].map(letter => letter.repeat(90)).join('\n\n'), links: []};
  assert.equal((await outbox.deliver(item)).status, 'failed');
  assert.deepEqual((await outbox.deliver(item)).platform_message_ids, ['1', '2', '3']);
  assert.equal(sent.length, 3);
  assert.equal(journal.receiptFor('1', '2'), 'ob_1');
});

test('in the group of a team, what does not call the bot is passed on as words between people', async () => {
  const posted = [];
  const inbound = new Inbound({journal: new Journal(tempDir()), platform: {}, ops: {}, getSession: () => ({places: {listen: ['-9']}}),
    client: {post: async (path, body) => { posted.push({path, body}); return {status: 202, body: {accepted: true}}; }}});
  const line = (id, chat, text) => inbound.handle({requestID: id, sender: {id: '5'}, chat: {id: chat, kind: 'group'}, addressed: false, messageID: '1', text});
  assert.equal(await line('tg:70:u:1', '-8', 'nơi khác'), 'dropped');
  assert.equal(await line('tg:70:u:2', '-9', 'xem ảnh nhé'), 'overheard');
  assert.equal(posted.length, 1);
  assert.equal(posted[0].body.addressed, false);
});
