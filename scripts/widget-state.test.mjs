import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// The shipped frame with its own modules. Only the DOM, the composer and the
// clock are substituted; it hears and speaks postMessage like the iframe.
const widget = new URL('../plugins/live-chat/widget/', import.meta.url);
const source = ['frame-copy.js', 'frame-prose.js', 'frame-cards.js', 'frame-islands.js', 'frame.js'].map(name => readFileSync(new URL(name, widget), 'utf8')
  .replace(/^import .*;\n/gm, '').replace(/^export /gm, '')).join('\n').replace(/load: attempt => import\(.*\),$/m, 'load: loadBundle,');
function frameFixture({ bundle = 'here' } = {}) {
  const elements = new Map(), handlers = new Map(), posted = [], islands = [], intervals = new Map();
  let timerID = 0;
  class Element {
    constructor(id = '') { this.id = id; this.hidden = false; this.value = ''; this.children = []; this.dataset = {}; this.style = {}; this.textContent = ''; }
    setAttribute(key, value) { this[key] = value; }
    querySelector(selector) { return element(this.id + ':' + selector); }
    querySelectorAll() { return []; }
    append(...items) { for (const item of items) { this.children = this.children.filter(c => c !== item); this.children.push(item); } }
    insertBefore(item, before) { this.children = this.children.filter(c => c !== item); const at = this.children.indexOf(before); this.children.splice(at < 0 ? this.children.length : at, 0, item); }
    replaceChildren(...items) { this.children = items; }
    focus() {}
    getBoundingClientRect() { return { top: 460 }; }
    contains(target) { return target === this; }
    click() { this.onclick?.(); }
    remove() { this.removed = true; for (const e of elements.values()) e.children = e.children.filter(c => c !== this); }
  }
  const element = id => { if (!elements.has(id)) elements.set(id, new Element(id)); return elements.get(id); };
  const document = { getElementById: element, documentElement: { dataset: {} },
    visibilityState: 'visible', querySelector: () => null, createElement: tag => Object.assign(new Element(), { tagName: tag }),
    addEventListener: (type, fn) => handlers.set('document:' + type, fn) };
  const parent = { postMessage: message => posted.push(message) };
  // The bundle: here at once, or when the test says it came or failed.
  const loads = [];
  const loadBundle = attempt => ({ then(ok, no) {
    const got = { createWidgetComposer: context.createWidgetComposer, createWidgetQuestion: context.createWidgetQuestion };
    loads.push({ attempt, arrive: () => ok(got), fail: () => no(new Error('offline')) });
    if (bundle === 'here') ok(got);
  } });
  const composer = { props: {}, update(props) { Object.assign(this.props, props); },
    setValue(value) { element('text').value = value; }, destroy() {} };
  const context = { document, parent, loadBundle, location: { search: '?parent=https://site.example' }, navigator: { language: 'en-US' }, URLSearchParams, URL,
    createWidgetComposer: (_container, submit, draft) => { composer.submit = submit; composer.draft = draft; return composer; }, isAgentTranscriptAtEnd: () => true,
    // The 2ui AgentQuestion island, reduced to its controlled props.
    createWidgetQuestion: (container, props) => { const island = { container, props, destroyed: false,
      update(next) { this.props = { ...this.props, ...next }; }, destroy() { this.destroyed = true; } }; islands.push(island); return island; },
    TextEncoder, innerHeight: 600,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    ResizeObserver: class { observe() {} disconnect() {} },
    setTimeout: () => 0,
    setInterval: fn => { intervals.set(++timerID, fn); return timerID; }, clearInterval: id => intervals.delete(id),
    addEventListener: (type, fn) => handlers.set(type, fn) };
  runInNewContext(source, context);
  const receive = (type, extra = {}) => handlers.get('message')({ source: parent, origin: 'https://site.example',
    data: { soot_chat: 1, nonce: 'fixture-nonce', type, ...extra } });
  const init = (extra = {}) => receive('init', { language: 'en', config: { name: 'Support', quick_replies: ['What does 2found do?'] }, ...extra });
  const chat = (extra = {}) => receive('chat', { chat: { restarted: false, messages: [], withdrawn: [], state: 'active', owner: 'agent', pointers: [], accepted: [], ...extra } });
  const type = value => { element('text').value = value; composer.draft(value); };
  const sent = (what = 'send') => posted.filter(m => m.type === what);
  return { element, receive, init, chat, type, sent, posted, intervals, composer, context, islands, loads,
    error: () => element('error').textContent, retry: () => element('retry'), activity: () => element('activity').textContent,
    log: () => element('transcript').children };
}
const from = (who, id, text, extra = {}) => ({ id, from: who, text, created_at: '', ...extra });
const open = (extra) => { const f = frameFixture(); f.init(extra); f.receive('open'); return f; };

test('a failed read offers Reconnect, keeps the draft and the phase, and goes with the next read', () => {
  const f = open(); f.type('Keep my question');
  f.chat({ state: 'running', progress: { phase: 'thinking', steps: 0, since: new Date().toISOString() } });
  f.receive('trouble', { code: 'unavailable' });
  assert.match(f.error(), /unavailable/i);
  assert.equal(f.retry().textContent, 'Reconnect');
  assert.equal(f.element('text').value, 'Keep my question');
  assert.equal(f.element('working').hidden, false);
  f.retry().click();
  assert.equal(f.posted.at(-1).type, 'connect');
  f.chat();
  assert.equal(f.element('error-bar').hidden, true);
});

test('what the visitor sends says where the writing box begins, so a check does not cover it', () => {
  const f = open(); f.type('Hello'); f.composer.submit();
  assert.deepEqual([f.sent()[0].foot, f.sent()[0].dark], [140, false]);
});

test('a chat that cannot be reached keeps the page\'s language', () => {
  const f = frameFixture(); f.element('launcher').click();
  f.receive('unavailable', { language: 'vi', draft: 'nháp', code: 'origin_forbidden' });
  assert.equal(f.context.document.documentElement.lang, 'vi');
  assert.equal(f.retry().textContent, 'Kết nối lại');
  assert.equal(f.element('text').value, 'nháp');
});

test('a send stays under way over a background read and ends with its own answer', () => {
  const f = open(); f.type('Still sending'); f.composer.submit(); f.composer.submit();
  assert.equal(f.sent().length, 1);
  assert.equal(f.composer.props.sending, true);
  f.chat();
  assert.equal(f.element('text').value, 'Still sending');
  assert.equal(f.composer.props.sending, true);
  f.receive('done', { what: 'send' });
  assert.equal(f.element('text').value, '');
  assert.equal(f.composer.props.sending, false);
});

test('an accepted line shows at once and gives way to the transcript', () => {
  const f = open();
  const since = new Date().toISOString();
  f.chat({ state: 'queued', progress: { phase: 'queued', steps: 0, since }, accepted: [{ id: 'a', text: 'one' }, { id: 'b', text: 'two' }] });
  assert.deepEqual(f.log().map(n => n.children[1]?.textContent).filter(Boolean), ['one', 'two']);
  assert.equal(f.element('welcome').hidden, true);
  assert.equal(f.activity(), 'Got your message…');
  f.chat({ messages: [from('agent', 1, 'Earlier')], accepted: [{ id: 'b', text: 'two' }] });
  assert.equal(f.log()[0].dataset.message, '1', 'a message comes before what is still waiting');
  assert.equal(f.log()[1].children[1].textContent, 'two');
  f.chat({ messages: [from('visitor', 2, 'one\ntwo')] });
  assert.deepEqual(f.log().filter(n => n.className?.includes('message')).map(n => n.dataset.message), ['1', '2']);
});

test('runtime status uses localized copy without leaking internal state names', () => {
  const f = open();
  for (const [state, words] of [['running', 'Replying…'], ['waiting_input', 'Waiting for your reply'], ['idle', 'Ready to help'], ['some-future-state', 'Ready to help']]) {
    f.chat({ state });
    assert.equal(f.activity(), words);
  }
});

test('a send before the loader says hello is kept and sent after it', () => {
  const f = frameFixture(); f.element('launcher').click(); f.type('Queued before connect'); f.composer.submit();
  assert.equal(f.sent().length, 0);
  f.init();
  assert.deepEqual([f.sent().length, f.sent()[0].nonce, f.sent()[0].text], [1, 'fixture-nonce', 'Queued before connect']);
});

test('replies render light markdown as DOM nodes, never as markup or unsafe links', () => {
  const f = open();
  const text = '**Nest** is the app.\n\n- one [docs](https://trysoot.com/docs)\n- two `soot spawn`\n\n[x](javascript:alert(1)) <img src=x onerror=alert(1)> http://plain.example [u](https://a:b@evil.example/x) [d](data:text/html,x)';
  f.chat({ messages: [from('agent', 1, text), from('visitor', 2, '**mine** <b>x</b>')] });
  const [reply, mine] = f.log();
  const prose = reply.children[1], [lead, list, tail] = prose.children;
  assert.equal(prose.className, 'prose');
  assert.equal(lead.children[0].tagName, 'strong');
  assert.equal(lead.children[0].textContent, 'Nest');
  assert.equal(list.tagName, 'ul');
  const link = list.children[0].children.find(n => n.tagName === 'a');
  assert.equal(link.href, 'https://trysoot.com/docs');
  assert.equal(link.rel, 'noopener noreferrer nofollow');
  assert.equal(list.children[1].children.find(n => n.tagName === 'code').textContent, 'soot spawn');
  assert.ok(tail.children.every(n => typeof n === 'string'), 'unsafe links, html and http stay plain text');
  assert.match(tail.children.join(''), /^\[x\]\(javascript:alert\(1\)\) <img src=x onerror=alert\(1\)> http:/);
  assert.equal(mine.children[1].textContent, '**mine** <b>x</b>');
  assert.doesNotMatch(source, /innerHTML|insertAdjacentHTML|outerHTML|document\.write/);
});

test('a suggestion chip asks its question in one tap and never replaces a draft', () => {
  const f = open(), chip = f.element('quick').children[0];
  f.type('My own words'); chip.click();
  assert.equal(f.sent().length, 0);
  f.type(''); chip.click();
  assert.deepEqual(f.sent().map(m => m.text), ['What does 2found do?']);
});

test('a fenced command renders verbatim in a copyable block, not as markdown', async () => {
  const f = open();
  let copied = '';
  f.context.navigator = { clipboard: { writeText: async text => { copied = text; } } };
  const command = 'soot spawn my-work\nsoot run "**not bold**" <b>x</b>';
  f.chat({ messages: [from('agent', 1, 'Run:\n```sh\n' + command + '\n```\nThen open Nest.')] });
  const [lead, figure, tail] = f.log()[0].children[1].children;
  assert.equal(lead.children.join(''), 'Run:');
  assert.equal(figure.className, 'code-block');
  const [pre, copy] = figure.children;
  assert.equal(pre.children[0].textContent, command);
  assert.equal(tail.children.join(''), 'Then open Nest.');
  await copy.onclick();
  assert.equal(copied, command);
  assert.equal(copy.textContent, 'Copied');
});

test('a markdown table reads row by row, each value labelled by its header', () => {
  const f = open();
  f.chat({ messages: [from('agent', 1, 'Plans:\n\n| Plan | Vietnam | Includes |\n| --- | ---: | --- |\n| **Pro** | 150,000 VND | BYOK, [docs](https://2novel.app/en/pricing) |\n| Free | 0 | |\nAfter.\n\n| not | a table |\nstill prose')] });
  const [lead, table, after, plain] = f.log()[0].children[1].children;
  assert.equal(lead.children.join(''), 'Plans:');
  assert.equal(table.className, 'table');
  const [pro, free] = table.children, [title, pairs] = pro.children;
  assert.equal(title.children[0].textContent, 'Pro');
  assert.deepEqual(pairs.children.map(n => n.tagName), ['dt', 'dd', 'dt', 'dd']);
  assert.equal(pairs.children[0].children.join(''), 'Vietnam');
  assert.equal(pairs.children[3].children.find(n => n.tagName === 'a').href, 'https://2novel.app/en/pricing');
  assert.equal(free.children[1].children.length, 2, 'an empty cell is left out');
  assert.equal(after.children.join(''), 'After.');
  assert.equal(plain.children.join(''), '| not | a table |\nstill prose', 'pipes without a header rule stay text');
});

test('a run that ends without a reply offers to ask again and leaves a draft alone', () => {
  const f = open();
  f.chat({ messages: [from('visitor', 1, 'How do I deploy?')], state: 'running' });
  assert.equal(f.error(), '');
  f.chat({ state: 'failed' });
  assert.match(f.error(), /couldn't answer/);
  assert.equal(f.composer.props.error, false, 'the draft did nothing wrong');
  f.type('A draft'); f.retry().click();
  assert.deepEqual(f.sent().map(m => m.text), ['How do I deploy?']);
  f.receive('done', { what: 'send' });
  assert.equal(f.element('text').value, 'A draft');
  f.chat({ state: 'queued' });
  assert.equal(f.element('error-bar').hidden, true);
  const empty = open(); empty.chat({ state: 'failed' });
  assert.equal(empty.error(), '', 'nothing was asked yet');
});

test('each refusal is worded, keeps the text, and says what helps', () => {
  for (const [code, words, label, more] of [['challenge_failed', /nothing was sent/i, 'Resend'], ['secret_detected', /password or a secret key/, undefined], ['invalid_request', /invalid/i, undefined],
    ['site_busy', /too quickly/, 'Retry', { retryAfter: 5 }], ['rate_limited', /in about 30 minutes/, 'Retry', { retryAfter: 1800 }], ['guest_budget', /paused for today/, undefined, { retryAfter: 40000 }],
    ['not_admitted', /unavailable/i, 'Resend'], ['conversation_closed', /new conversation/i, 'New conversation']]) {
    const f = open(); f.type('Keep my question'); f.composer.submit();
    f.receive('refused', { what: 'send', code, pending: false, ...more });
    assert.match(f.error(), words, code);
    assert.equal(f.retry().hidden, !label, code);
    if (label) assert.equal(f.retry().textContent, label, code);
    assert.equal(f.element('text').value, 'Keep my question');
    assert.equal(f.composer.props.readOnly, false);
    f.chat();
    assert.match(f.error(), words, code + ' stays until the visitor does something');
    if (label === 'Resend' || label === 'Retry') { f.type('Shorter'); f.retry().click(); assert.equal(f.sent().at(-1).text, 'Shorter', 'what the composer says now'); }
    if (label === 'New conversation') { f.retry().click(); assert.equal(f.element('reset-confirm').hidden, false); assert.equal(f.sent('reset').length, 0); }
  }
});

test('an unconfirmed message locks the composer until Resend settles it, also after a reload', () => {
  const f = open(); f.type('Did it arrive?'); f.composer.submit();
  f.receive('refused', { what: 'send', code: 'unavailable', pending: true });
  assert.match(f.error(), /unconfirmed/);
  assert.equal(f.composer.props.readOnly, true);
  f.retry().click();
  assert.deepEqual([f.sent().length, f.sent('retry').length], [1, 1], 'never a second send');
  f.receive('done', { what: 'retry' });
  assert.deepEqual([f.element('text').value, f.composer.props.readOnly, f.error()], ['', false, '']);

  const g = open(); g.chat({ pending: { id: 'x', text: 'Did it arrive?' } });
  assert.deepEqual([g.element('text').value, g.composer.props.readOnly, g.retry().textContent], ['Did it arrive?', true, 'Resend']);
  g.chat();
  assert.deepEqual([g.element('text').value, g.composer.props.readOnly, g.error()], ['', false, ''], 'another tab settled it');
});

test('a reply in progress shows its phase, step count and wait, and nothing of the work itself', () => {
  const f = open(), since = new Date(Date.now() - 12_000).toISOString();
  f.chat({ state: 'running', progress: { phase: 'thinking', steps: 0, since } });
  assert.equal(f.element('working').hidden, false);
  assert.equal(f.element('working-label').textContent, 'Thinking…');
  assert.equal(f.element('working-meta').textContent, ' · 12s');
  assert.equal(f.activity(), 'Thinking…');
  f.chat({ state: 'running', progress: { phase: 'working', steps: 2, since, tool: 'knowledge_search' }, messages: [from('agent', 3, 'Here you go')] });
  assert.match(f.element('working-meta').textContent, /^ · step 2 · 1[23]s$/);
  assert.equal(f.log().at(-1), f.element('working'));
  assert.equal(f.log().at(-2).dataset.message, '3');
  f.chat({ state: 'completed' });
  assert.equal(f.element('working').hidden, true);
  assert.equal(f.activity(), 'Ready to help');
  assert.equal(f.intervals.size, 0, 'no clock keeps ticking once the reply is done');
});

test('a skewed visitor clock never shows a negative or hour-long wait', () => {
  const f = open();
  f.chat({ progress: { phase: 'queued', steps: 0, since: new Date(Date.now() + 60_000).toISOString() } });
  assert.equal(f.element('working-meta').textContent, '');
  f.chat({ progress: { phase: 'thinking', steps: 0, since: new Date(Date.now() - 3_600_000).toISOString() } });
  assert.equal(f.element('working-meta').textContent, ' · 600s');
});

test('a person of the team is named; a withdrawn message goes, with its card', () => {
  const f = open(), asked = from('agent', 3, 'Which?', { question: card() });
  f.chat({ messages: [from('member', 1, 'Hi, I can help', { name: 'Long' }), from('member', 2, 'x'), asked] });
  assert.equal(f.log()[0].children[0].textContent, 'Long');
  assert.equal(f.log()[1].children[0].textContent, 'Staff');
  f.chat({ withdrawn: [2, 3, 99] });
  assert.deepEqual(f.log().map(n => n.dataset?.message).filter(Boolean), ['1']);
  assert.equal(f.islands[0].destroyed, true);
});

// ---- question cards and pointers (live-chat-attention v1) ----
const card = (extra = {}) => ({ item: 'r_ask', prompt: 'Which plan?', multi: false,
  options: [{ label: 'Personal' }, { label: 'Team', description: 'up to 5 people' }, { label: 'Business' }], ...extra });
const asking = (extra = {}) => from('agent', 41, 'Which plan?\n- Personal\n- Team\n- Business', { question: card(extra) });
const opened = (extra = {}) => {
  const f = open();
  f.chat({ messages: [from('visitor', 40, 'Change plan'), asking(extra)], state: 'waiting_input', question: card(), waiting: { on: 'asker', reason: 'question' } });
  return [f, f.islands[0]];
};
const lines = f => f.log().filter(n => n.className === 'pointer');
const noteOf = f => f.log().find(n => n.dataset?.message === '41').children.at(-1);
const answered = (labels, extra = {}) => asking({ resolution: { outcome: 'answered', ...(labels ? { labels } : {}), at: 'x' }, ...extra });

test('a question renders as one card, never also as the bullet text', () => {
  const [f, island] = opened();
  const article = f.log().find(n => n.dataset?.message === '41');
  assert.match(article.className, /question-card/);
  assert.equal(article.children.some(n => n.className === 'prose'), false, 'no text bubble');
  assert.deepEqual([island.props.title, island.props.confirmLabel, island.props.prompt, island.props.answered, island.props.multiple], ['Question', 'Send', 'Which plan?', false, false]);
  assert.deepEqual(island.props.options.map(o => o.label), ['Personal', 'Team', 'Business']);
  assert.equal(island.props.options[1].description, 'up to 5 people');
  assert.equal(f.composer.props.canSend, true, 'the composer stays enabled while a card is open');
  f.chat({ messages: [asking()], state: 'waiting_input' });
  assert.equal(f.islands.length, 1);
});

test('choose and Send posts one answer; the resolution freezes the card with the receipt', () => {
  const [f, island] = opened();
  island.props.onValueChange(['1']); island.props.onConfirm(); island.props.onConfirm();
  const answers = f.sent('answer');
  assert.equal(answers.length, 1, 'a double tap sends once');
  assert.deepEqual([answers[0].item, [...answers[0].choices]], ['r_ask', [1]]);
  assert.equal(island.props.busy, true);
  f.receive('done', { what: 'answer', item: 'r_ask' });
  f.chat({ messages: [answered(['Team']), from('visitor', 42, 'Team')], state: 'running' });
  assert.deepEqual([island.props.answered, island.props.busy, island.props.footer, [...island.props.value]], [true, false, 'Answered · Team', ['1']]);
  assert.equal(noteOf(f).hidden, true, 'no refusal note');
  const reload = open(); reload.chat({ messages: [answered(['Team'])], state: 'completed' });
  assert.deepEqual([reload.islands[0].props.answered, reload.islands[0].props.footer], [true, 'Answered · Team']);
});

test('a typed answer says Answered without labels; a multiple choice may come back in another order', () => {
  const [f, island] = opened();
  f.chat({ messages: [answered()] });
  assert.deepEqual([island.props.footer, [...island.props.value]], ['Answered', []]);
  const [g, many] = opened({ multi: true });
  many.props.onValueChange(['2', '0']); many.props.onConfirm();
  assert.deepEqual([...g.sent('answer')[0].choices], [0, 2]);
  g.receive('done', { what: 'answer', item: 'r_ask' });
  g.chat({ messages: [answered(['Business', 'Personal'], { multi: true })] });
  assert.equal(noteOf(g).hidden, true);
});

test('an answer that lost a race gets a plain note, not an error', () => {
  for (const [code, message, footer, note] of [
    ['already_resolved', answered(['Team']), 'Answered · Team', 'This question was already answered.'],
    ['moved_on', asking({ resolution: { outcome: 'closed', at: 'x' } }), 'Question closed', 'This question has changed.']]) {
    const [f, island] = opened();
    island.props.onValueChange(['0']); island.props.onConfirm();
    f.receive('refused', { what: 'answer', item: 'r_ask', code, pending: false });
    f.chat({ messages: [message] });
    assert.deepEqual([island.props.footer, noteOf(f).textContent, noteOf(f).hidden, f.element('error-bar').hidden], [footer, note, false, true]);
  }
  const [f, island] = opened();
  island.props.onValueChange(['0']); island.props.onConfirm();
  f.receive('refused', { what: 'answer', item: 'r_ask', code: 'not_asker', pending: false });
  assert.equal(noteOf(f).textContent, 'Only the person who asked can answer this.');
  assert.equal(island.props.busy, false);
});

test('an answer nobody confirmed holds its card for Resend, also after a reload; a refused one is chosen again', () => {
  const pending = { id: 'a1', text: '', answer: { conversation: 'c', item: 'r_ask', choices: [1] } };
  const [f, island] = opened();
  island.props.onValueChange(['1']); island.props.onConfirm();
  f.receive('refused', { what: 'answer', item: 'r_ask', code: 'unavailable', pending: true });
  f.chat({ state: 'waiting_input', pending });
  assert.match(f.error(), /unconfirmed/);
  assert.equal(island.props.busy, true);
  f.retry().click();
  assert.deepEqual([f.sent('answer').length, f.sent('retry').length], [1, 1]);
  f.receive('done', { what: 'retry' });
  assert.deepEqual([island.props.busy, f.error()], [false, '']);

  const [g, held] = opened();
  g.type('typed meanwhile');
  g.chat({ state: 'waiting_input', pending });
  assert.deepEqual([held.props.busy, [...held.props.value], g.element('text').value], [true, ['1'], 'typed meanwhile']);

  const [h, busy] = opened();
  busy.props.onValueChange(['0']); busy.props.onConfirm();
  h.receive('refused', { what: 'answer', item: 'r_ask', code: 'site_busy', retryAfter: 5, pending: false });
  assert.equal(busy.props.busy, false);
  h.retry().click();
  assert.equal(h.sent('answer').length, 2);
});

test('pointers render one line after their message, once, and none when the Soot already replied', () => {
  const [f] = opened();
  const pointers = [{ item: 'ap_1', class: 'approval', reply: false, after_message: 40 }, { item: 'h_1', class: 'team', reply: true, after_message: 41 }];
  for (let i = 0; i < 2; i++) f.chat({ state: 'waiting_human', waiting: { on: 'team', reason: 'approval' }, pointers });
  const shown = lines(f);
  assert.equal(shown.length, 1);
  assert.equal(shown[0].textContent, 'This needs the team\'s approval. I\'ve let them know; you\'ll get the answer right here.');
  assert.equal(shown[0]['aria-live'], 'polite');
  assert.equal(f.log().indexOf(shown[0]), f.log().findIndex(n => n.dataset?.message === '41') - 1, 'placed before the next message');
  assert.equal(f.activity(), 'Waiting for the team\'s approval');
});

test('unavailable for today offers no Resend loop, and an older one does not hide a later failure', () => {
  const pointers = [{ item: 'u_1', class: 'unavailable', reply: false, after_message: 5 }];
  const f = open(); f.chat({ messages: [from('visitor', 5, 'One more question')], state: 'failed', pointers });
  assert.equal(lines(f)[0].textContent, 'Soot is paused for today. Please come back later.');
  assert.equal(f.error(), '');
  f.chat({ messages: [from('visitor', 9, 'Tomorrow question')], state: 'failed', pointers });
  assert.equal(f.retry().textContent, 'Resend');
});

test('cards, pointers and the chrome follow the page language', () => {
  const [f, island] = opened();
  f.chat({ state: 'waiting_human', waiting: { on: 'team', reason: 'approval' }, pointers: [{ item: 't_1', class: 'team', reply: false, after_message: 41 }] });
  f.receive('language', { language: 'vi' });
  assert.deepEqual([island.props.title, island.props.confirmLabel, f.activity()], ['Câu hỏi', 'Gửi', 'Đang chờ đội ngũ duyệt']);
  assert.equal(lines(f)[0].textContent, 'Mình đã chuyển việc này cho đội ngũ. Bạn sẽ nhận trả lời ngay tại đây.');
  f.chat({ messages: [answered(['Team'])] });
  assert.equal(island.props.footer, 'Đã trả lời · Team');
  const [vi, en] = ['vi', 'en'].map(l => runInNewContext(readFileSync(new URL('frame-copy.js', widget), 'utf8').replace('export const copy =', 'copy =') + '; copy', {})[l]);
  assert.deepEqual(Object.keys(vi).sort(), Object.keys(en).sort());
});

test('a new conversation asks first, then clears everything; a refused one can be tried again', () => {
  const [f, island] = opened();
  f.chat({ pointers: [{ item: 't_1', class: 'team', reply: false, after_message: 41 }] });
  f.type('unsent'); f.element('reset').click();
  assert.equal(f.sent('reset').length, 0);
  f.element('confirm-reset').click();
  f.receive('refused', { what: 'reset', code: 'unavailable', pending: false });
  assert.match(f.error(), /session closure/);
  f.retry().click();
  assert.equal(f.sent('reset').length, 2);
  f.receive('done', { what: 'reset' });
  assert.deepEqual([island.destroyed, lines(f).length, f.element('text').value, f.element('welcome').hidden, f.element('reset-confirm').hidden], [true, 0, '', false, true]);
});

test('a chat that ended elsewhere is cleared, and what the visitor is typing stays', () => {
  const [f, island] = opened(); f.type('typing');
  f.chat({ restarted: true, state: '' });
  assert.deepEqual([island.destroyed, f.log().some(n => n.dataset?.message), f.element('welcome').hidden, f.element('text').value], [true, false, false, 'typing']);
});

test('messages of another origin or nonce are ignored', () => {
  const f = open();
  f.receive('chat', { nonce: 'other', chat: { messages: [from('agent', 1, 'forged')] } });
  assert.equal(f.log().some(n => n.dataset?.message === '1'), false);
});

test('the powered-by line links the brand word to the product site in a new tab', () => {
  const f = open(), [before, link, after] = f.element('chat:footer').children;
  assert.deepEqual([before, after, link.tagName, link.textContent, link.href, link.target, link.rel], ['Powered by ', '', 'a', 'Soot', 'https://trysoot.com', '_blank', 'noopener noreferrer']);
});

test('the writing box is asked for when the chat is opened or about to be, not by every page', () => {
  const f = frameFixture({ bundle: 'later' }); f.init();
  assert.equal(f.loads.length, 0, 'a page that only shows the button');
  f.element('launcher').onpointerenter();
  f.element('launcher').click();
  f.receive('open');
  assert.equal(f.loads.length, 1, 'once');
  const g = frameFixture({ bundle: 'later' }); g.init(); g.receive('open');
  assert.equal(g.loads.length, 1, 'the page opened it');
});

test('what came before the writing box is in it when it arrives: draft, state and an open question', () => {
  const f = frameFixture({ bundle: 'later' }); f.init({ draft: 'half a sentence' }); f.receive('open');
  f.chat({ state: 'waiting_input', messages: [from('agent', 1, 'Which?', { question: { item: 'q', prompt: 'Which?', multi: false, options: [{ label: 'A' }, { label: 'B' }] } })] });
  assert.equal(f.islands.length, 0);
  f.loads[0].arrive();
  assert.equal(f.element('text').value, 'half a sentence');
  assert.equal(f.composer.props.canSend, true);
  assert.equal(f.islands[0].props.prompt, 'Which?');
  f.islands[0].props.onValueChange(['1']);
  f.islands[0].props.onConfirm();
  assert.deepEqual([...f.sent('answer')[0].choices], [1]);
});

test('a card that is dropped before the writing box arrives is not drawn', () => {
  const f = frameFixture({ bundle: 'later' }); f.init(); f.receive('open');
  f.chat({ messages: [from('agent', 1, 'Which?', { question: { item: 'q', prompt: 'Which?', multi: false, options: [{ label: 'A' }] } })] });
  f.chat({ restarted: true });
  f.loads[0].arrive();
  assert.equal(f.islands.length, 0);
});

test('a suggestion can be asked before the writing box is there', () => {
  const f = frameFixture({ bundle: 'later' }); f.init(); f.receive('open');
  f.element('quick').children[0].click();
  assert.equal(f.sent()[0].text, 'What does 2found do?');
  f.receive('done', { what: 'send' });
  f.loads[0].arrive();
  assert.equal(f.element('text').value, '', 'the sent words are not left in it');
});

test('a writing box that did not load says so over a good read, and Reconnect asks for it again', () => {
  const f = frameFixture({ bundle: 'later' }); f.init(); f.receive('open');
  f.loads[0].fail();
  f.chat();
  assert.match(f.error(), /unavailable/i);
  assert.equal(f.retry().textContent, 'Reconnect');
  f.retry().click();
  assert.deepEqual(f.loads.map(l => l.attempt), [0, 1]);
  f.loads[1].arrive();
  assert.equal(f.element('error-bar').hidden, true);
  assert.equal(f.composer.props.canSend, true);
});
