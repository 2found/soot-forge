import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// The shipped loader with the shipped browser client, against a small host of
// the channel routes. Only the page, the frame's window and the network are
// substituted; the client has its own tests in the SDK.
const appKey = 'spk_widget_fixture_0123456789', base = 'https://runtime.example';
const sdk = await import(new URL('../plugins/live-chat/widget/browser.js', import.meta.url));
const source = readFileSync(new URL('../plugins/live-chat/widget/loader.js', import.meta.url), 'utf8')
  .replace('import(`${base}/public/widget/browser.js`)', 'Promise.resolve(sdk)');
const until = async ok => { for (let i = 0; i < 400; i++) { if (ok()) return; await new Promise(r => setTimeout(r, 2)); } assert.fail('timed out: ' + ok); };

function fixture(t, { challenge = null, storage = new Map() } = {}) {
  const handlers = new Map(), posted = [], requests = [], proofs = [], frames = [], checks = [];
  const chat = { messages: [], state: '' };
  let languageCallback, refuse = null;
  const reply = (status, body) => new Response(JSON.stringify(body), { status });
  const serve = async (input, init = {}) => {
    const url = new URL(input), body = init.body && JSON.parse(init.body), route = `${init.method} ${url.pathname.split('/').at(-1)}`;
    requests.push({ route, body });
    const refused = refuse?.(route);
    if (refused) return reply(refused[0], { code: refused[1], error: refused[1], ...refused[2] });
    if (route === 'GET site') return reply(200, { widget: { name: 'Support', position: 'left' }, challenge });
    if (route === 'POST session') return reply(201, { session: 'scc_' + 's'.repeat(43), visitor: 'VISITORkey0123456789abcd', level: 'anonymous' });
    if (route === 'POST messages') { chat.messages.push({ id: chat.messages.length + 1, from: 'visitor', text: body.text, created_at: '' }); chat.state = 'active'; return reply(202, { accepted: true }); }
    if (route === 'DELETE session') { chat.messages = []; return reply(200, { ended: true }); }
    const after = Number(url.searchParams.get('after'));
    return reply(200, { conversation: chat.state ? { handle: 'chc_web0a1b2c3d4', state: chat.state, owner: 'agent' } : null, messages: chat.messages.filter(m => m.id > after), withdrawn: [], next_after: chat.messages.length });
  };
  const previous = { fetch: globalThis.fetch, storage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage') };
  const localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) };
  globalThis.fetch = serve;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: localStorage });
  const style = () => {
    const values = new Map([['overflow', ['auto', 'important']]]);
    return { getPropertyValue: key => values.get(key)?.[0] || '', getPropertyPriority: key => values.get(key)?.[1] || '',
      setProperty: (key, value, priority) => values.set(key, [value, priority || '']), removeProperty: key => values.delete(key) };
  };
  const document = { currentScript: { dataset: { app: appKey }, src: base + '/public/widget/loader.js' },
    documentElement: { lang: 'en', style: style() }, body: { style: style(), append: node => frames.push(node), appendChild: node => checks.push(node) }, visibilityState: 'visible',
    addEventListener: (type, fn) => handlers.set('document:' + type, fn),
    createElement: () => ({ style: {}, setAttribute() {}, remove() { this.removed = true; }, getBoundingClientRect: () => ({ left: 884, width: 380, bottom: 784 }), contentWindow: { postMessage: message => posted.push(message) } }) };
  const window = { visualViewport: null, turnstile: { render: (_container, options) => { proofs.push(options); return 'proof'; }, remove() {} } };
  const context = { document, window, location: { origin: 'https://site.example' }, innerWidth: 390, innerHeight: 800, URL, crypto, sdk,
    addEventListener: (type, fn) => handlers.set(type, fn), MutationObserver: class { constructor(fn) { languageCallback = fn; } observe() {} }, ResizeObserver: class { observe() {} disconnect() {} },
    removeEventListener: (type, fn) => { if (handlers.get(type) === fn) handlers.delete(type); }, setTimeout, clearTimeout };
  runInNewContext(source, context);
  const frame = frames[0];
  let nonce;
  const receive = (type, extra = {}, origin = base) => handlers.get('message')({ origin, source: frame.contentWindow, data: { soot_chat: 1, nonce, type, ...extra } });
  const ready = async () => { await receive('ready'); nonce = posted.find(m => m.nonce)?.nonce; };
  t.after(async () => { await receive('close'); globalThis.fetch = previous.fetch; if (previous.storage) Object.defineProperty(globalThis, 'localStorage', previous.storage); else delete globalThis.localStorage; });
  return { chat, posted, requests, proofs, checks, frame, context, document, storage, receive, ready, api: () => window.SootChat[appKey],
    count: route => requests.filter(r => r.route === route).length, last: type => posted.findLast(m => m.type === type),
    language: lang => { document.documentElement.lang = lang; languageCallback(); }, refuse: fn => { refuse = fn; } };
}

test('showing and opening the widget makes no visitor; the first Send does', async t => {
  const f = fixture(t);
  assert.equal(f.frame.style.visibility, 'hidden', 'a frame the site refuses shows nothing');
  await f.ready();
  assert.equal(f.frame.style.visibility, 'visible');
  assert.equal(f.last('init').config.name, 'Support');
  assert.equal(f.frame.title, 'Support chat · Support');
  assert.equal(f.frame.allow, 'clipboard-write');
  await f.receive('open'); await until(() => f.last('chat'));
  assert.deepEqual(f.requests.map(r => r.route), ['GET site']);
  assert.equal(f.storage.size, 0);
  await f.receive('send', { text: 'Hello' });
  assert.equal(f.last('done').what, 'send');
  await until(() => f.posted.some(m => m.type === 'chat' && m.chat.messages[0]?.text === 'Hello'));
  assert.deepEqual([f.count('POST session'), f.count('POST messages')], [1, 1]);
});

test('a reloaded page, and a frame that loads again, get the whole chat back', async t => {
  const storage = new Map();
  const f = fixture(t, { storage }); await f.ready(); await f.receive('open');
  await f.receive('send', { text: 'Hello' });
  await until(() => f.posted.some(m => m.chat?.messages.length === 1));
  const before = f.posted.length;
  await f.ready();
  await until(() => f.posted.slice(before).some(m => m.chat?.messages.length === 1));
  assert.equal(f.count('POST session'), 1);
  f.receive('draft', { text: 'half a th' });
  await f.ready();
  assert.equal(f.last('init').draft, 'half a th');
});

test('a collapsed chat reads nothing, and the page gets its scrolling back', async t => {
  const f = fixture(t); await f.ready(); await f.receive('open');
  await f.receive('send', { text: 'Hello' });
  assert.equal(f.document.body.style.getPropertyValue('overflow'), 'hidden');
  await until(() => f.count('GET transcript') > 0);
  await f.receive('close');
  assert.equal(f.document.body.style.getPropertyValue('overflow'), 'auto');
  assert.equal(f.document.body.style.getPropertyPriority('overflow'), 'important');
  await new Promise(r => setTimeout(r, 30));
  const reads = f.count('GET transcript');
  f.context.document.visibilityState = 'visible';
  await new Promise(r => setTimeout(r, 30));
  assert.equal(f.count('GET transcript'), reads);
});

test('the page\'s language reaches the frame, the challenge and the host', async t => {
  const f = fixture(t, { challenge: { provider: 'turnstile', site_key: 'fixture', action: 'soot_public' } }); await f.ready();
  f.language('vi');
  assert.equal(f.last('language').language, 'vi');
  const sending = f.receive('send', { text: 'Xin chào' });
  await until(() => f.proofs.length === 1);
  assert.deepEqual([f.proofs[0].language, f.proofs[0].sitekey, f.proofs[0].action], ['vi', 'fixture', 'soot_public']);
  f.proofs[0].callback('fixture-proof'); await sending;
  assert.deepEqual(f.requests.find(r => r.route === 'POST session').body, { key: appKey, language: 'vi', proof: 'fixture-proof' });
});

test('a check stands in the chat, above the writing box, in the chat\'s colours, and goes when it is done', async t => {
  const f = fixture(t, { challenge: { provider: 'turnstile', site_key: 'fixture', action: 'soot_public' } }); await f.ready();
  const sending = f.receive('send', { text: 'Hello', foot: 156, dark: true });
  await until(() => f.proofs.length === 1);
  assert.deepEqual([f.checks[0].style.left, f.checks[0].style.bottom, f.proofs[0].theme], ['924px', '180px', 'dark']);
  f.proofs[0].callback('fixture-proof'); await sending;
  assert.equal(f.checks[0].removed, true);
});

test('a challenge that fails is asked once more quietly; then the visitor hears nothing was sent', async t => {
  const f = fixture(t, { challenge: { provider: 'turnstile', site_key: 'fixture', action: 'soot_public' } }); await f.ready();
  const sending = f.receive('send', { text: 'Hello' });
  await until(() => f.proofs.length === 1);
  f.proofs[0]['timeout-callback'](); await until(() => f.proofs.length === 2);
  f.proofs[1]['error-callback'](); await sending;
  assert.deepEqual([f.last('refused').code, f.last('refused').pending], ['challenge_failed', false]);
  assert.equal(f.count('POST session') + f.count('POST messages'), 0);
  const again = f.receive('send', { text: 'Hello' });
  await until(() => f.proofs.length === 3);
  f.proofs[2].callback('fixture-proof'); await again;
  assert.equal(f.count('POST messages'), 1);
});

test('a refusal reaches the frame as the host\'s code; a site that is off says so and can be tried again', async t => {
  const f = fixture(t); await f.ready();
  f.refuse(route => route === 'POST messages' && [429, 'guest_budget', { retry_after: 3600 }]);
  await f.receive('send', { text: 'Hello' });
  assert.deepEqual([f.last('refused').what, f.last('refused').code, f.last('refused').retryAfter, f.last('refused').pending], ['send', 'guest_budget', 3600, false]);
  f.refuse(route => route === 'GET site' && [403, 'origin_forbidden']);
  await f.receive('connect');
  assert.equal(f.last('unavailable').code, 'origin_forbidden');
  f.refuse(null);
  const inits = f.posted.filter(m => m.type === 'init').length;
  f.api().retry();
  await until(() => f.posted.filter(m => m.type === 'init').length > inits);
});

test('New conversation ends the chat at the host; the page can open, close and reset the widget', async t => {
  const f = fixture(t); await f.ready();
  f.api().open();
  assert.equal(f.last('open').type, 'open');
  await f.receive('send', { text: 'Hello' });
  await until(() => f.posted.some(m => m.chat?.messages.length === 1));
  f.api().reset();
  assert.equal(f.last('reset').type, 'reset');
  await f.receive('reset');
  assert.equal(f.last('done').what, 'reset');
  assert.equal(f.count('DELETE session'), 1);
  assert.equal(f.storage.size, 0);
  await until(() => f.last('chat').chat.restarted);
  f.api().close();
  assert.equal(f.last('close').type, 'close');
  assert.equal(f.frame.style.width, '80px');
  assert.equal(f.frame.style.left, '16px', 'the side the site chose');
});

test('messages of another origin, or without the nonce, do nothing', async t => {
  const f = fixture(t); await f.ready();
  await f.receive('send', { text: 'Foreign' }, 'https://foreign.example');
  await f.receive('send', { text: 'Forged', nonce: 'other' });
  assert.equal(f.count('POST messages'), 0);
});
