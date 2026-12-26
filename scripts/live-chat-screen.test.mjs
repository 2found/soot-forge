import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const read = name => readFileSync(new URL(`../plugins/live-chat/screens/customer-chats/${name}`, import.meta.url), 'utf8');

// A screen that shows what customers wrote is the owner's and only reads: Soot refuses it otherwise.
test('the customer chats screen only reads, for the owner', () => {
  const plugin = JSON.parse(readFileSync(new URL('../plugins/live-chat/soot-plugin.json', import.meta.url), 'utf8'));
  const [screen] = plugin.interface.miniapps;
  assert.deepEqual([screen.bundle, screen.slot, screen.access], ['screens/customer-chats/', 'team.tab', 'operator']);
  assert.deepEqual(screen.data, { queries: { chats: { source: 'chat' } } });
  assert.equal(plugin.needs.chats, true);
  assert.doesNotMatch(read('app.js'), /soot\.(run|ask|asks|state|action)\b|fetch\(|innerHTML/);
});

test('both languages say every word', () => {
  const words = Function(read('app.js').match(/const WORDS = (\{[\s\S]*?\n\});/)[0] + ' return WORDS')();
  assert.deepEqual(Object.keys(words.en).sort(), Object.keys(words.vi).sort());
  const used = [...read('app.js').matchAll(/\bW\.(\w+)/g)].map(m => m[1]);
  for (const word of used) assert.ok(word in words.vi, word);
});
