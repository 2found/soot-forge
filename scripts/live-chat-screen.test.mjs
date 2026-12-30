import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const read = name => readFileSync(new URL(`../plugins/live-chat/screens/customer-chats/${name}`, import.meta.url), 'utf8');
const app = read('app.js');
const { WORDS } = Function(read('words.js') + ' return { WORDS }')();
const desk = Function(read('desk.js') + ' return { channelName, sourceName, matterWords, groupOf, GROUPS, openMatters, holderName, span, mergeLines, timeline }')();
const W = WORDS.vi;

// The screen of a team's desk puts marks and asks after work. Words to a customer go only by the box and the dialogs the
// Soot app draws, so nothing in here may send any.
test('the desk screen only marks: no act of it carries words to anybody', () => {
  const plugin = JSON.parse(readFileSync(new URL('../plugins/live-chat/soot-plugin.json', import.meta.url), 'utf8'));
  const [screen] = plugin.interface.miniapps;
  assert.deepEqual([screen.bundle, screen.slot, screen.access], ['screens/customer-chats/', 'team.tab', 'member']);
  assert.deepEqual(screen.data.queries, { desk: { source: 'desk' } });
  const acts = ['close', 'flag', 'label', 'nudge', 'reopen', 'take'];
  assert.deepEqual(Object.entries(screen.data.actions).map(([name, a]) => [name, a.desk]).sort(), acts.map(a => [a, a]));
  assert.equal(plugin.needs.chats, true);
  assert.doesNotMatch(app, /soot\.(ask|asks|state|upload)\b|fetch\(|innerHTML/);
  assert.equal([...app.matchAll(/soot\.run\(/g)].length, 2, 'every act goes by act() or each()');
  const used = new Set([...app.matchAll(/\b(?:act|each)\("(\w+)"/g)].map(m => m[1]));
  assert.deepEqual([...used].sort(), acts, 'what is declared is what is used');
});

test('both languages say every word, and every word is one of them', () => {
  assert.deepEqual(Object.keys(WORDS.en).sort(), Object.keys(W).sort());
  assert.deepEqual(Object.keys(WORDS.en.errors).sort(), Object.keys(W.errors).sort());
  for (const word of [...(app + read('desk.js')).matchAll(/\bW\.(\w+)/g)].map(m => m[1])) assert.ok(word in W, word);
  for (const group of desk.GROUPS) assert.ok(W[group], group);
});

test('who waits for the reader comes first, and what is anybody’s is theirs too', () => {
  const row = (step, ...holders) => desk.groupOf({ next: { step, holders } }, 'mai');
  assert.deepEqual([row('person'), row('person', 'person'), row('person', 'ha', 'mai'), row('person', 'ha')], ['mine', 'mine', 'mine', 'other']);
  assert.deepEqual([row('work', 'team:eng'), row('fault'), row('reply'), row('visitor'), row('new-step')], ['work', 'fault', 'reply', 'visitor', 'visitor']);
  assert.equal(desk.GROUPS[0], 'mine');
});

test('open work: the reader’s own, then nobody’s, then the rest; what ended is out', () => {
  const m = (task, assignee, more) => ({ task, assignee, status: 'todo', ...more });
  const guest = { matters: [m('a', 'team:eng'), m('b', 'person'), m('c', 'mai'), m('d', 'mai', { status: 'done' }), m('e', 'mai', { ended_at: '2026-01-01' })] };
  assert.deepEqual(desk.openMatters(guest, 'mai').map(x => x.task), ['c', 'b', 'a']);
});

test('who has the work is said by name, never by an id', () => {
  const about = { me: 'mai', people: [{ id: 'ha', name: 'Hà' }, { id: 'x1', name: '' }], teams: [{ id: 'eng', name: 'Engineering' }] };
  const says = id => desk.holderName(id, about, W);
  assert.deepEqual(['', 'person', 'mai', 'ha', 'x1', 'gone', 'operator', 'team:eng', 'team:gone', 'soot:bea'].map(says),
    [W.anyone, W.anyone, W.you, 'Hà', W.someone, W.someone, W.owner, 'Đội Engineering', W.assistant, W.assistant]);
  assert.deepEqual([desk.span(0, W), desk.span(59 * 6e4, W), desk.span(3 * 36e5, W), desk.span(50 * 36e5, W)], ['1 phút', '59 phút', '3 giờ', '2 ngày']);
  assert.deepEqual([desk.channelName('zalo'), desk.channelName('fax'), desk.channelName('')], ['Zalo', 'fax', 'Chat']);
});

test('what was said on every channel and what was done stand in one order, once each', () => {
  const line = (chat, id, at, text = '') => ({ chat, id, at, text, from: 'visitor' });
  const lines = desk.mergeLines([line('a', 1, '2026-01-01T01:00:00Z'), line('a', 2, '2026-01-01T03:00:00Z', 'old')], [line('b', 1, '2026-01-01T02:00:00Z'), line('a', 2, '2026-01-01T03:00:00Z', 'new')]);
  assert.deepEqual(lines.map(l => [l.chat, l.id, l.text]), [['a', 1, ''], ['b', 1, ''], ['a', 2, 'new']]);
  const guest = { matters: [{ title: 'M', since: '2026-01-01T01:30:00Z', status: 'canceled', ended_at: '2026-01-01T04:00:00Z' }, { title: 'Old', since: '2025-01-01T00:00:00Z', status: 'todo' }] };
  assert.deepEqual(desk.timeline(guest, lines, true).map(x => x.event || x.line.chat), ['a', 'opened', 'b', 'a', 'endedDrop'], 'what is older than the words read is not shown');
  assert.equal(desk.timeline(guest, lines, false)[0].title, 'Old');
});

test('a piece of work is named once: its kind apart, and no note that says the title over', () => {
  const kinds = [{ title: 'Money' }, { title: 'Money: refund' }];
  assert.deepEqual(desk.matterWords('Money: top-up not in', '', kinds), { kind: 'Money', words: 'top-up not in', note: '' });
  assert.deepEqual(desk.matterWords('Money: refund: a month', '', kinds), { kind: 'Money: refund', words: 'a month', note: '' });
  assert.deepEqual(desk.matterWords('Money: top-up of…', 'top-up of 50 is not in', kinds), { kind: 'Money', words: 'top-up of 50 is not in', note: '' });
  assert.deepEqual(desk.matterWords('Rename me', 'the old one is misspelt', kinds), { kind: '', words: 'Rename me', note: 'the old one is misspelt' });
});

test('a way in is called what its owner calls it', () => {
  assert.equal(desk.sourceName({ id: 'a', name: 'Blog', channel: 'web' }), 'Blog');
  assert.equal(desk.sourceName({ id: 'sdk', channel: 'telegram' }), desk.channelName('telegram'));
  assert.equal(desk.sourceName(undefined), '');
});
