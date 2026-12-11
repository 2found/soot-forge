// The Công ty bundle on bridge v2, run as it ships (page/app.js) against a fake Nest: a minimal DOM, the
// host's init/context messages, and view calls answered by the real page_view tool. The page follows
// Nest's project and has no product switch of its own (audit 2026-11-14 N10: Nest's title bar is the one
// switch); the projects Nest sends (init/context `projects`) still go to the tool as `products`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { world, ITEM } from './world.mjs';

const SOURCE = readFileSync(new URL('../page/app.js', import.meta.url), 'utf8');
const ACME = { id: 'acme', name: 'Acme', teams: ['acme-growth'] };
const BETA = { id: 'beta', name: 'Beta', teams: ['beta-growth'] };

// ---------- a DOM just large enough for the page ----------
function element(tag) {
  const el = {
    tag, attrs: {}, children: [], listeners: {}, style: {}, dataset: {},
    setAttribute(k, v) { el.attrs[k] = v; },
    getAttribute(k) { return el.attrs[k]; },
    addEventListener(type, fn) { (el.listeners[type] ??= []).push(fn); },
    // As a browser does: append(null) prints "null".
    append(...kids) { el.children.push(...kids.map(k => (k === null || k === undefined ? { text: String(k) } : typeof k === 'string' ? { text: k } : k))); },
    replaceChildren(...kids) { el.children = kids; },
    querySelector() { return null; },
    scrollIntoView() {},
    focus() {},
  };
  el.style.setProperty = (k, v) => { el.style[k] = v; };
  return el;
}
const text = n => (typeof n === 'string' ? n : n.text !== undefined ? n.text : n.children.map(text).join(''));
const all = (n, pred, out = []) => { if (n.tag && pred(n)) out.push(n); for (const k of n.children ?? []) all(k, pred, out); return out; };

/** One frame: the page script in its own context, a parent that records posts, and a world for its tool calls. */
async function frame({ items = [{ ...ITEM.content, product: 'acme' }, { ...ITEM.product, product: 'beta' }], env } = {}) {
  const w = world({ env });
  if (items.length) await w.call('digest_save', { opportunities: items });
  const root = element('main');
  const posts = [], views = [], jumps = [];
  let onMessage = null;
  const parent = { postMessage: m => posts.push(m) };
  const document = {
    documentElement: element('html'),
    createElement: element,
    createTextNode: t => ({ text: String(t) }),
    getElementById: id => { if (id === 'app') return root; jumps.push(id); return all(root, n => n.attrs.id === id)[0] ?? null; },
  };
  const window = { parent, addEventListener: (type, fn) => { if (type === 'message') onMessage = fn; } };
  vm.runInNewContext(SOURCE, { window, document, crypto: globalThis.crypto, Intl, setTimeout, clearTimeout, console });
  const host = {
    w, root, posts, views, jumps,
    send: data => onMessage({ source: parent, data }),
    /** Answer every pending view call with the real tool, as Nest would; returns the inputs answered. */
    async settle() {
      for (let i = 0; i < 20; i++) {
        const calls = posts.splice(0).filter(m => m.type === 'call');
        if (!calls.length) { await new Promise(r => setTimeout(r, 5)); if (!posts.length) break; continue; }
        for (const c of calls) {
          views.push(JSON.parse(JSON.stringify(c.input))); // out of the page's realm, for deepEqual
          const output = await w.call(c.mode === 'view' ? 'page_view' : 'page_action', c.input, { page: { page: 'company' } });
          host.send({ v: 2, type: 'result', id: c.id, ok: true, output });
        }
        await new Promise(r => setTimeout(r, 5));
      }
    },
    switchButtons: () => all(root, n => n.attrs.class === 'seg').flatMap(seg => seg.children),
    lastView: () => views[views.length - 1],
  };
  return host;
}
const init = extra => ({ v: 2, type: 'init', theme: 'light', locale: 'vi', tokens: { '--surface': 'white' }, viewer: { kind: 'operator' }, ...extra });

test('with projects: no switch on the page; the tool gets Nest\'s project and the list, and a new choice in Nest is followed', async () => {
  const f = await frame();
  assert.deepEqual(JSON.parse(JSON.stringify(f.posts.map(m => [m.v, m.type]))), [[2, 'ready']]);
  f.posts.length = 0;
  f.send(init({ project: ACME, projects: [ACME, BETA] }));
  await f.settle();
  assert.deepEqual(f.lastView(), { page: 'company', product: 'acme', products: [ACME, BETA] });
  assert.equal(f.switchButtons().length, 0, 'the page draws no product switch (N10)');
  assert.doesNotMatch(text(f.root), /Theo Nest|Bạn đang xem|Mọi sản phẩm\s*Acme/);
  assert.match(text(f.root), /Số lúc [^·]* · Acme/, 'the subtitle names the product shown');
  assert.match(text(f.root), /Đổi sản phẩm ở ô Sản phẩm trên thanh trên cùng của Nest\./, 'where the product changes');

  f.send({ v: 2, type: 'context', project: BETA, projects: [ACME, BETA] });
  await f.settle();
  assert.deepEqual(f.lastView(), { page: 'company', product: 'beta', products: [ACME, BETA] });

  // A context without `projects` keeps the list; one with an empty list sends none.
  f.send({ v: 2, type: 'context', project: null });
  await f.settle();
  assert.deepEqual(f.lastView(), { page: 'company', products: [ACME, BETA] });
  assert.equal(all(f.root, n => n.tag === 'button' && text(n) === 'Xem').length, 0, 'no per-product switch either');
  f.send({ v: 2, type: 'context', project: null, projects: [] });
  await f.settle();
  assert.deepEqual(f.lastView(), { page: 'company' });
});

test('without projects (an older host): the page follows project', async () => {
  const f = await frame();
  f.send(init({ project: ACME }));
  await f.settle();
  assert.deepEqual(f.lastView(), { page: 'company', product: 'acme', products: [ACME] });
  f.send({ v: 2, type: 'context', project: null });
  await f.settle();
  assert.deepEqual(f.lastView(), { page: 'company' });
  assert.equal(f.switchButtons().length, 0);
});

test('the standalone shell (project null, no list) shows every product', async () => {
  const f = await frame();
  f.send(init({ project: null }));
  await f.settle();
  assert.deepEqual(f.views, [{ page: 'company' }]);
  const g = await frame();
  g.send(init({ project: null, projects: [ACME] }));
  await g.settle();
  assert.deepEqual(g.lastView(), { page: 'company', products: [ACME] });
});

test('a later host: keys the page does not know are ignored, never a reason to wait for init', async () => {
  // Nest 0.18.0's init: `level`, and from level 2 `visible` and `cached`.
  const f = await frame();
  f.send({ ...init({ project: ACME, projects: [ACME, { ...BETA, extra: 1 }] }), level: 1, visible: true, cached: [] });
  await f.settle();
  assert.deepEqual(f.lastView(), { page: 'company', product: 'acme', products: [ACME, BETA] }, 'only id, name and teams go to the tool');
  assert.doesNotMatch(text(f.root), /Đang tải/);
  f.send({ v: 2, type: 'context', project: BETA, level: 1 });
  await f.settle();
  assert.equal(f.lastView().product, 'beta');
  f.send({ v: 2, type: 'theme', theme: 'dark', tokens: { '--surface': 'black' }, level: 1 });
});

test('messages that are not bridge v2 are dropped: v1, a missing field, a malformed projects list', async () => {
  for (const bad of [
    { ...init({ project: ACME }), v: 1 },
    init({}),
    { ...init({ project: ACME }), theme: 'sepia' },
    init({ project: { id: 'acme', name: 'Acme' } }),
    init({ project: ACME, projects: ACME }),
    init({ project: ACME, projects: [null] }),
    init({ project: ACME, projects: Array.from({ length: 65 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, teams: [] })) }),
  ]) {
    const f = await frame();
    f.posts.length = 0;
    f.send(bad);
    await f.settle();
    assert.deepEqual(f.views, [], JSON.stringify(bad).slice(0, 80));
  }
  // A project id that is not a product id cannot narrow the page and is not sent as a product.
  const f = await frame();
  f.send(init({ project: null, projects: [ACME, BETA, { id: 'Not A Product', name: 'X', teams: [] }] }));
  await f.settle();
  assert.deepEqual(f.lastView(), { page: 'company', products: [ACME, BETA] });
});

test('N11 (audit 2026-11-14): the page never shows an env name or points to the README', () => {
  const words = [...SOURCE.matchAll(/'([^'\n]*)'|`([^`\n]*)`/g)].map(m => m[1] ?? m[2]).filter(t => /[àáạảãâăèéẹẻẽêìíịỉĩòóọỏõôơùúụủũưỳýỵỷỹđ]/i.test(t));
  for (const t of words.map(w => w.replace(/\$\{[^}]*\}/g, ''))) assert.doesNotMatch(t, /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b|README/, t);
  assert.ok(words.length > 50, 'the Vietnamese strings were found');
});

// ---------- triage (dogfood 2026-12) ----------
const press = async (f, el) => { assert.ok(el, 'a button to press'); el.listeners.click.forEach(fn => fn({ preventDefault() {} })); await f.settle(); };
const byText = (f, re) => all(f.root, n => n.tag === 'button' && re.test(text(n)));
const rows = f => all(f.root, n => /\bopp\b/.test(n.attrs.class ?? '') && /\bitem\b/.test(n.attrs.class ?? ''));
const titleOf = row => text(all(row, n => n.attrs.class === 't')[0]);

const task = (title, product, est_value, est_effort) => ({ ...ITEM.product, title, product, est_value, est_effort, summary: `${title}: tóm tắt`, pain: `${title}: ai khổ` });

test('opportunities: one line each, most valuable first, Go / Để sau / Bỏ on the line, a filter by product, no banner', async () => {
  const f = await frame();
  await f.w.call('digest_save', { opportunities: [task('Việc nhỏ giá trị thấp', 'acme', 'low', 'S'), task('Việc to giá trị cao', 'acme', 'high', 'L'), task('Việc nhỏ giá trị cao', 'beta', 'high', 'S')] });
  f.send(init({ project: null, projects: [ACME, BETA] }));
  await f.settle();
  assert.deepEqual(rows(f).map(titleOf), ['Việc nhỏ giá trị cao', 'Hoàn tiền tự động trong 7 ngày', 'Việc to giá trị cao', 'Việc nhỏ giá trị thấp'], 'high value first, the smaller effort first');
  assert.doesNotMatch(text(f.root), /Chờ bạn chọn|cơ hội chờ bạn chọn|Xem \d+ cơ hội/, 'the heading says the count once');
  assert.doesNotMatch(text(f.root), /null|undefined/, 'no empty slot printed');
  const first = rows(f)[0];
  assert.equal(text(all(first, n => /opp-main/.test(n.attrs.class ?? ''))[0]), 'Việc nhỏ giá trị caoBeta · Sản phẩm · giá trị cao · công nhỏ');
  assert.deepEqual(all(all(first, n => /opp-acts/.test(n.attrs.class ?? ''))[0], n => n.tag === 'button').map(b => b.attrs['aria-label']),
    ['Go: ghi thành việc: Việc nhỏ giá trị cao', 'Để sau: Việc nhỏ giá trị cao', 'Bỏ: Việc nhỏ giá trị cao']);
  assert.match(text(all(first, n => n.tag === 'details')[0]), /^Chi tiết.*Đo bằng/, 'the why and the measure fold away');

  await press(f, byText(f, /^Acme · 2$/)[0]);
  assert.deepEqual(rows(f).map(titleOf), ['Việc to giá trị cao', 'Việc nhỏ giá trị thấp']);
  assert.equal(byText(f, /^Acme · 2$/)[0].attrs['aria-pressed'], 'true');
  await press(f, byText(f, /^Tất cả · 4$/)[0]);
  assert.equal(rows(f).length, 4);

  await press(f, all(f.root, n => n.attrs['aria-label'] === 'Để sau: Việc nhỏ giá trị cao')[0]);
  assert.equal(f.w.rows('opportunities').find(o => o.title === 'Việc nhỏ giá trị cao').state, 'later', 'the row\'s Để sau acts on that row');
});

test('product boards without numbers fold into one line, and Việc sau Go is not drawn before any Go', async () => {
  const f = await frame({ items: [{ ...ITEM.product, product: 'beta' }], env: { SCOREBOARD_URLS: 'acme=https://acme.example/board,beta=https://beta.example/board' } });
  f.send(init({ project: null, projects: [ACME, BETA] }));
  await f.settle();
  assert.equal(all(f.root, n => n.attrs.id === 'pipeline').length, 0);
  const board = () => all(f.root, n => n.attrs.id === 'scoreboard')[0];
  assert.match(text(board()), /^Bảng số theo sản phẩmChưa sản phẩm nào có số: Acme, Beta\./, 'one line, not a row per product that says nothing');
  assert.equal(all(board(), n => n.attrs.class === 'board').length, 0);


  const g = await frame({ items: [{ ...ITEM.product, product: 'beta' }], env: { SCOREBOARD_URLS: 'acme=https://acme.example/board,beta=https://beta.example/board' } });
  await g.w.call('metrics_record', { product: 'acme', period: { from: '2026-11-02', to: '2026-11-08' }, metrics: [{ key: 'signups', value: 120 }] });
  g.send(init({ project: null, projects: [ACME, BETA] }));
  await g.settle();
  const mixed = all(g.root, n => n.attrs.id === 'scoreboard')[0];
  assert.equal(all(mixed, n => n.attrs.class === 'board').length, 1, 'the product with numbers keeps its row');
  assert.match(text(mixed), /Chưa có số: Beta\./);
  // Set up, with a proposal: the next step is "choose", which the Cần bạn heading already says.
  assert.match(text(g.root), /Cần bạn · 1/);
  assert.doesNotMatch(text(g.root), /cơ hội chờ bạn chọn|Xem 1 cơ hội|null|undefined/, 'no banner, and no empty slot printed in its place');
});

test('a Go waiting on its post says how long and at which step, and its button jumps there', async () => {
  const f = await frame();
  f.w.now += 9 * 86_400_000;
  f.send(init({ project: null, projects: [ACME, BETA] }));
  await f.settle();
  const row = all(f.root, n => n.tag === 'tr' && /Truyện tiên hiệp full/.test(text(n)))[0];
  assert.match(text(row), /Chờ đăng bàiđã 9 ngày · chủ đề chờ Writer/);
  assert.match(all(row, n => /badge/.test(n.attrs.class ?? ''))[0].attrs.class, /warn/, 'a week or more is a warning');
  f.jumps.length = 0;
  await press(f, all(row, n => n.tag === 'button' && text(n) === 'Xem chỗ đang chờ')[0]);
  assert.deepEqual(f.jumps, ['pipeline']);
  assert.equal(all(f.root, n => n.attrs.id === 'pipeline').length, 1, 'the place it jumps to is drawn');
});

test('buttons that read the same say which row they act on', async () => {
  const f = await frame();
  f.send(init({ project: null, projects: [ACME, BETA] }));
  await f.settle();
  const labels = re => byText(f, re).map(b => b.attrs['aria-label']);
  const plans = labels(/^Lịch chạy$/);
  assert.ok(plans.length >= 4, `the rhythm and the loop draw Lịch chạy (${plans.length})`);
  assert.ok(plans.every(Boolean), 'each has a name');
  assert.equal(new Set(plans).size, plans.length, plans.join(' | '));
  const teams = labels(/^Xem đội$/);
  assert.ok(teams.every(Boolean));
  assert.equal(new Set(teams).size, teams.length);
});
