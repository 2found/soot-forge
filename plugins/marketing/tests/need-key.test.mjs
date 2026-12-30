import test from 'node:test';
import assert from 'node:assert/strict';
import { needKey } from '../tools/lib/ops.mjs';

test('a reason that is a sentence does not break the card: its key is still a code', () => {
  assert.equal(needKey({ kind: 'channel', id: 'fb', reason: 'signed_out' }), 'channel:fb:signed_out');
  assert.equal(needKey({ kind: 'channel', id: 'fb', reason: 'Tạm nghỉ, xem lại sau' }), 'channel:fb:other');
  assert.equal(needKey({ kind: 'channel', id: 'fb' }), 'channel:fb:other');
});
