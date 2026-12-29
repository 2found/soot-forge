import assert from 'node:assert/strict';
import test from 'node:test';
import {Telegram} from '../plugins/chat-channels/adapter/platform/telegram.mjs';

// A send whose answer never came is `unknown`, so the host does not say it twice.
const failing = code => async () => { throw Object.assign(new TypeError('fetch failed'), {cause: {code}}); };
const fail = async (fetch, method) => {
  const adapter = new Telegram({token: 't', fetch, apiBase: 'http://x'});
  return adapter.call(method).then(() => assert.fail('resolved'), error => error);
};

test('a lost answer is unknown only for a send that may have arrived', async () => {
  assert.equal((await fail(failing('ECONNRESET'), 'sendMessage')).unknown, true);
  assert.equal((await fail(failing('ECONNREFUSED'), 'sendMessage')).unknown, false);
  assert.equal((await fail(failing('ECONNRESET'), 'getUpdates')).unknown, false);
  assert.equal((await fail(async () => new Response('<html>', {status: 200}), 'sendPhoto')).unknown, true);
});
