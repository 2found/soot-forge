import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TOOLS } from '../tools/product.mjs';
import { OP_NAMES } from '../tools/lib/items.mjs';
import { answered, plugin, world } from './world.mjs';

const REPO = { place: 'web', remote: 'https://git.example/shop/web', base: 'develop', production: 'main', checks: ['pnpm test'], deploy_how: 'factory', deploy_steps: 'Run ./deploy.sh', environments: [{ id: 'production', branch: 'main', url: 'https://shop.example/' }] };
const item = (title, more) => ({ kind: 'feature', title, ...more });

test('manifest, roles and code name the same tools, operations and environment', () => {
  assert.deepEqual(plugin.tools.map(t => t.name).sort(), Object.keys(TOOLS).sort());
  assert.deepEqual([...plugin.roles.owner.tools].sort(), Object.keys(TOOLS).sort());
  assert.deepEqual(plugin.tools.find(t => t.name === 'product_action').parameters.properties.op.enum.toSorted(), OP_NAMES.toSorted());
  const code = readdirSync(new URL('../tools/lib', import.meta.url)).map(f => readFileSync(new URL(`../tools/lib/${f}`, import.meta.url), 'utf8')).join('\n');
  for (const [, name] of code.matchAll(/\benv\.([A-Z_]+)\b/g)) assert.ok(plugin.needs.env.includes(name) || name in plugin.needs.credentials || name.startsWith('SOOT_'), name);
});

test('the runner answers an error object for an unknown tool', async () => {
  const out = await new Promise(resolve => { const c = execFile('node', ['tools/product.mjs', 'nope'], { cwd: fileURLToPath(new URL('..', import.meta.url)) }, (e, o) => resolve([e?.code ?? 0, JSON.parse(o)])); c.stdin.end('{}'); });
  assert.deepEqual([out[0], out[1].error.code], [0, 'invalid_request']);
});

test('only the owner on the page acts; a Soot proposes, and nothing is sent', async () => {
  const w = world();
  assert.equal(await w.code(w.tool('product_action', { op: 'add', item: item('X') })), 'forbidden');
  assert.equal(await w.code(w.tool('product_action', { op: 'add', item: item('X') }, { miniapp: {}, viewer: { kind: 'member' } })), 'forbidden');
  const a = await w.tool('item_propose', { kind: 'bug', title: 'Tên bị cắt', source: 'voc' });
  assert.deepEqual([a.item.state, w.f.tasks.length], ['idea', 0]);
  assert.equal((await w.tool('item_propose', { kind: 'bug', title: 'tên bị cắt' })).already, true);
  assert.equal(w.store.data.items.length, 1);
});

test('one press gives the work with version, code and how it is deployed; two presses are one work', async () => {
  const w = world();
  await w.act({ op: 'repo_save', repo: REPO });
  const v = await w.act({ op: 'version_add', version: { name: '1.2', goal: 'Mua nhanh hơn' } });
  const out = await w.act({ op: 'add', send: true, item: item('Trả tiền một chạm', { done_when: '- Trả được\n- Có biên nhận', repo: 'web', version: v.ref }) });
  assert.equal(out.sent[0].state, 'sent');
  const { title, detail, guest, request_id } = w.f.tasks[0].sent;
  assert.deepEqual([title, guest, request_id], ['Trả tiền một chạm', false, 'P-1']);
  assert.match(detail, /^place: web\nversion: 1\.2\nitem: P-1\n\nWhy: /);
  for (const part of ['Done when:\n- Trả được\n- Có biên nhận', 'work goes to: develop', 'the factory releases it', 'Run ./deploy.sh', 'https://shop.example/']) assert.ok(detail.includes(part), part);
  assert.equal((await w.act({ op: 'send', refs: ['P-1'] })).sent[0].already, true);
  assert.equal(w.f.tasks.length, 1);
  assert.equal((await w.view()).versions[0].state, 'active');
});

test('work without code asks for none, and words of customers are not vouched for', async () => {
  const w = world();
  await w.act({ op: 'add', send: true, item: { kind: 'video', title: 'Video giới thiệu' } });
  assert.doesNotMatch(w.f.tasks[0].sent.detail, /place:|version:|About the code|Done when/);
  await w.tool('item_propose', { kind: 'bug', title: 'Lỗi khách báo', source: 'voc' });
  await w.act({ op: 'send', refs: ['P-2'] });
  assert.equal('guest' in w.f.tasks[1].sent, false);
  await w.tool('item_propose', { kind: 'other', title: 'CI chạy một lần' });
  await w.act({ op: 'send', refs: ['P-3'] });
  assert.equal(w.f.tasks[2].sent.guest, false, 'the owner read what an assistant wrote, and gave it');
  w.f.set(answered('done', 'Đã xong video.'), 'P-1'); w.f.set(answered('done', 'Đã sửa.'), 'P-2');
  await w.tool('items_watch');
  assert.deepEqual([w.item('P-1').state, w.item('P-2').state], ['done', 'landed'], 'code waits for its release');
});

test('an answer that never came is sent again as the same work, also after an edit', async () => {
  const w = world();
  w.f.lose = 'after';
  const first = await w.act({ op: 'add', send: true, item: item('Tìm kiếm') });
  assert.equal(first.failed[0].why, 'unknown');
  assert.equal(w.item('P-1').state, 'planned');
  w.f.lose = null;
  const again = await w.act({ op: 'edit', ref: 'P-1', send: true, item: item('Tìm kiếm có dấu') });
  assert.deepEqual([again.sent[0].state, w.f.tasks.length], ['sent', 1]);
  assert.match(again.sent[0].note, /theo lời cũ/);
});

test('work that ended unfinished goes again as new work told of the last; work that went on is taken as it is', async () => {
  const w = world();
  await w.act({ op: 'add', send: true, item: item('Xuất tệp') });
  w.f.set(answered('partial', 'Còn thiếu PDF.'));
  await w.tool('items_watch');
  assert.equal(w.item('P-1').state, 'stopped');
  await w.act({ op: 'send', refs: ['P-1'] });
  assert.deepEqual(w.f.tasks.map(t => t.request_id), ['P-1', 'P-1-2']);
  assert.match(w.f.tasks[1].sent.detail, /earlier try[^\n]*Còn thiếu PDF/);
  w.f.set(answered('failed', 'Hỏng.')); await w.tool('items_watch');
  w.f.set({ state: 'doing', reason: 'run_working', reply: undefined });
  await w.act({ op: 'send', refs: ['P-1'] });
  assert.deepEqual([w.f.tasks.length, w.item('P-1').state], [2, 'sent']);
});

test('work that ended unfinished and went on at the factory comes back by itself', async () => {
  const w = world();
  await w.act({ op: 'add', send: true, item: item('CI chạy một lần') });
  w.f.set(answered('partial', 'Chưa được gộp.')); await w.tool('items_watch');
  const note = w.item('P-1').note, same = await w.tool('items_watch');
  assert.deepEqual([w.item('P-1').state, w.item('P-1').note, same.changed], ['stopped', note, []]);
  w.f.set({ state: 'doing', reason: 'run_working', reply: undefined }); await w.tool('items_watch');
  assert.equal(w.item('P-1').state, 'sent');
  w.f.set(answered('partial', 'Còn một phần.')); await w.tool('items_watch');
  w.f.set(answered('done', 'Xong rồi.')); await w.tool('items_watch');
  assert.deepEqual([w.item('P-1').state, w.item('P-1').note, w.f.tasks.length], ['landed', 'Xong rồi.', 1]);
  w.f.set(answered('partial', 'x')); await w.act({ op: 'add', send: true, item: item('B') });
  w.f.set(answered('partial', 'Dở.'), 'P-2'); await w.tool('items_watch'); w.f.tasks.length = 0;
  const gone = await w.tool('items_watch');
  assert.deepEqual([gone.changed, w.item('P-2').note], [[], 'Xưởng mới làm được một phần. Dở.'], 'what it said stays');
});

test('dropped and opened again, ended work is still a new try', async () => {
  const w = world();
  await w.act({ op: 'add', send: true, item: item('A') });
  assert.equal(await w.code(w.act({ op: 'drop', ref: 'P-1' })), 'stale', 'work at the factory is not dropped here');
  w.f.set(answered('declined', 'Không làm.')); await w.tool('items_watch');
  await w.act({ op: 'drop', ref: 'P-1' }); await w.act({ op: 'reopen', ref: 'P-1' }); await w.act({ op: 'send', refs: ['P-1'] });
  assert.equal(w.f.tasks.at(-1).request_id, 'P-1-2');
});

test('a question shows the owner\'s part alone, and is not answered here', async () => {
  const w = world();
  await w.act({ op: 'add', send: true, item: item('A') });
  w.f.set({ state: 'waiting', reason: 'run_waiting', question: { title: 'Hỏi chủ: Màu gì?', missing: 'Chi tiết: token --x' } });
  await w.tool('items_watch');
  assert.deepEqual([w.item('P-1').state, w.item('P-1').note], ['asking', 'Màu gì?']);
});

test('no right, no factory: said on the page, and the rest of the press is not tried', async () => {
  const w = world({ env: { SOOT_RUNTIME_TOKEN: '' } });
  await w.act({ op: 'add', item: item('A') }); await w.act({ op: 'add', item: item('B') });
  const out = await w.act({ op: 'send', refs: ['P-1', 'P-2'] });
  assert.deepEqual([out.failed.length, out.failed[0].why, w.item('P-1').state], [1, 'no_rights', 'planned']);
  const x = world({ env: { FACTORY_TEAM: 'nowhere@mac' } });
  assert.match((await x.act({ op: 'add', send: true, item: item('A') })).failed[0].note, /nowhere@mac/);
});

test('a version is out only when its work is; it becomes the one customers use', async () => {
  const w = world(), v = (await w.act({ op: 'version_add', version: { name: '2.0' } })).ref;
  assert.equal(await w.code(w.act({ op: 'version_out', id: v })), 'open_items', 'an empty version');
  await w.act({ op: 'add', send: true, item: item('A', { version: v }) }); await w.act({ op: 'add', item: item('B', { version: v }) });
  w.f.set(answered('done', 'Xong.')); await w.tool('items_watch');
  assert.equal(await w.code(w.act({ op: 'version_out', id: v })), 'open_items');
  await w.act({ op: 'move', ref: 'P-2', version: null }); await w.act({ op: 'version_out', id: v });
  const page = await w.view();
  assert.deepEqual([w.item('P-1').state, page.product.version_now, page.current], ['live', '2.0', null]);
  assert.equal(await w.code(w.act({ op: 'move', ref: 'P-2', version: v })), 'stale');
});

test('the card for the factory: what is there, what is missing, one row, no key ever', async () => {
  const w = world(), brief = () => w.store.data.brief[0];
  await w.act({ op: 'repo_save', repo: { place: 'web' } });
  assert.deepEqual([brief().missing, brief().repos[0].deploy.how], [['source', 'deploy', 'version'], 'unknown']);
  await w.act({ op: 'repo_save', repo: { ...REPO, machine: '@mac' } }); await w.act({ op: 'profile_save', profile: { version_now: '1.1' } }); await w.act({ op: 'version_add', version: { name: '1.2', goal: 'G' } });
  assert.equal(w.store.data.brief.length, 1);
  assert.deepEqual([brief().form, brief().missing, brief().version_now, brief().version_next, brief().version_goal], [1, [], '1.1', '1.2', 'G']);
  assert.deepEqual([brief().repos[0].kind, brief().repos[0].machine, brief().repos[0].deploy.environments[0].url], ['git', 'mac', 'https://shop.example/']);
  for (const bad of [{ remote: 'https://me:pw123456@git.example/x' }, { deploy_steps: 'export TOKEN=abcdef1234567890' }, { needs: 'ghp_abcdefghijklmnopqrstuvwxyz0123' }]) assert.equal(await w.code(w.act({ op: 'repo_save', repo: { ...REPO, ...bad } })), 'secret', JSON.stringify(bad));
  await w.act({ op: 'repo_save', repo: { ...REPO, needs: 'DEPLOY_TOKEN, giữ trong Kho khóa', deploy_steps: 'TOKEN=$DEPLOY_TOKEN ./deploy.sh' } });
  for (const bad of [{ remote: 'javascript:alert(1)' }, { place: '../x' }, { environments: [{ id: 'p', url: 'http://x.example' }] }]) assert.equal(await w.code(w.act({ op: 'repo_save', repo: { ...REPO, ...bad } })), 'invalid_request', JSON.stringify(bad));
});

test('what a Soot or the factory filled in waits for Nhận, and keeps what it does not name', async () => {
  const w = world();
  await w.act({ op: 'repo_save', repo: { ...REPO, deploy_how: null } });
  await w.event('brief', { product: 'Cửa hàng', repos: [{ place: 'web', deploy_how: 'ci' }] });
  const out = await w.tool('items_watch');
  assert.match(out.raise.title, /kho mã/);
  assert.equal(w.store.data.repos[0].deploy_how, null, 'not before the owner\'s press');
  assert.equal((await w.view()).offer.from, 'factory');
  await w.act({ op: 'offer_take' });
  assert.deepEqual([w.store.data.repos[0].deploy_how, w.store.data.repos[0].remote, (await w.view()).product.name], ['ci', REPO.remote, 'Cửa hàng']);
  assert.equal(await w.code(w.act({ op: 'offer_take' })), 'stale');
  assert.deepEqual((await w.tool('items_watch')).settle, ['product:waiting']);
});

test('work begun in the factory\'s chat shows here once and ends here; a bad row stops nothing', async () => {
  const w = world();
  await w.act({ op: 'repo_save', repo: REPO });
  await w.event('work', { state: 'nonsense' }, 'x'); await w.event('release', {});
  await w.event('work', { title: 'Đổi màu nút', place: 'web', kind: 'feature' }, 'factory-give-1'); await w.event('work', { title: 'Đổi màu nút' }, 'factory-give-1');
  const out = await w.tool('items_watch');
  assert.deepEqual([out.bad_events, w.store.data.items.length, w.item('P-1').state, w.item('P-1').source], [2, 1, 'sent', 'factory']);
  await w.event('work', { state: 'done', note: 'Nút xanh.' }, 'factory-give-1'); await w.tool('items_watch');
  assert.equal(w.item('P-1').state, 'landed');
  await w.event('release', { place: 'web', when: 'manual', live: { version: '1.3' }, out: [{ version: '1.3', state: 'live', at: '2026-12-31T06:00:00Z', url: 'javascript:x', changes: [{ id: 'factory-give-1', line: 'feat: green' }] }] });
  await w.tool('items_watch');
  const r = (await w.view()).repos[0].factory.releases;
  assert.deepEqual([w.item('P-1').state, w.item('P-1').release, r.length, r[0].url, r[0].items], ['live', '1.3', 1, null, ['Đổi màu nút']]);
});

test('a runtime that does not answer changes nothing; work that is gone is said', async () => {
  const w = world();
  await w.act({ op: 'add', send: true, item: item('A') });
  w.f.lose = 'all'; const out = await w.tool('items_watch');
  assert.deepEqual([out.changed, w.item('P-1').state], [[], 'sent']);
  w.f.lose = null; w.f.tasks.length = 0; await w.tool('items_watch');
  assert.equal(w.item('P-1').state, 'stopped');
});

test('a repository with open work stays; the short record for a Soot names what is missing', async () => {
  const w = world();
  await w.act({ op: 'repo_save', repo: REPO }); await w.act({ op: 'add', item: item('A', { repo: 'web' }) });
  assert.equal(await w.code(w.act({ op: 'repo_remove', place: 'web' })), 'open_items');
  await w.act({ op: 'drop', ref: 'P-1' }); await w.act({ op: 'repo_remove', place: 'web' });
  assert.deepEqual((await w.tool('product_get')).missing, ['repos', 'version']);
});

const DAY = '2026-12-31T06:00:00Z', change = id => ({ id, line: `feat: ${id}` });
/** Work `P-n` finished at the factory, by its task there. */
async function finished(w, ...titles) {
  for (const t of titles) await w.act({ op: 'add', send: true, item: item(t) });
  for (const t of w.f.tasks) w.f.set(answered('done', 'Xong.'), t.request_id);
  await w.tool('items_watch');
  return w.f.tasks.map(t => t.id);
}

test('an item says the number it waits for, then the one it went out in; a release taken back brings it back', async () => {
  const w = world(), v = (await w.act({ op: 'version_add', version: { name: 'Tết' } })).ref, [a, b] = await finished(w, 'A', 'B');
  await w.act({ op: 'move', ref: 'P-1', version: v });
  const tell = async body => { await w.event('release', { place: 'shop', when: 'manual', ...body }); return w.tool('items_watch'); };
  await tell({ live: { version: '1.0.0' }, next: { version: '1.1.0', state: 'gathering', changes: [change(a), change(b), { line: 'chore: x' }] } });
  let page = await w.view();
  assert.deepEqual([w.item('P-1').state, w.item('P-1').release, page.product.version_now, page.repos[0].factory.next.count, page.repos[0].factory.next.items], ['landed', '1.1.0', '1.0.0', 3, 2]);
  await tell({ live: { version: '1.1.0', at: DAY }, next: { version: '1.1.1', changes: [change(b)] }, out: [{ version: '1.1.0', state: 'live', at: DAY, changes: [change(a)] }] });
  assert.deepEqual([w.item('P-1').state, w.item('P-1').release, w.item('P-2').state, w.item('P-2').release], ['live', '1.1.0', 'landed', '1.1.1']);
  page = await w.view();
  assert.equal(page.versions[0].state, 'out', 'all of it is out, so it closed by itself');
  assert.deepEqual([page.versions[0].number, page.product.version_now], ['1.1.0', '1.1.0'], 'the plan has the real number, and what customers use is the factory\'s word');
  const back = { live: { version: '1.0.0' }, next: { version: '1.1.1', changes: [change(a), change(b)] }, out: [{ version: '1.1.0', state: 'rolled_back', at: DAY, changes: [change(a)] }] };
  await tell(back);
  assert.deepEqual([w.item('P-1').state, w.item('P-1').release], ['landed', '1.1.1']);
  assert.deepEqual([(await w.view()).versions[0].state, w.store.data.versions[0].number], ['active', null], 'and its version is open again');
  assert.match(w.item('P-1').note, /1\.1\.0 đã bị lùi/);
  await tell({ live: { version: '1.1.1', at: DAY }, out: [{ version: '1.1.1', state: 'live', at: DAY, changes: [change(a), change(b)] }, back.out[0]] });
  await tell({ live: { version: '1.1.1', at: DAY }, out: [{ version: '1.1.1', state: 'live', at: DAY, changes: [change(a), change(b)] }, back.out[0]] });
  assert.deepEqual([w.item('P-1').state, w.item('P-1').release, w.item('P-1').note, w.store.data.releases.length], ['live', '1.1.1', null, 2], 'told twice is the same');
});

const FLOW = { flow: 'develop', base: 'develop', production: 'main', merge: 'auto', approve: 'ask', by: 'ci', when: 'daily', version: 'semver', tag: 'v' };
const asks = w => w.store.data.brief[0].asks.map(({ id, ...a }) => a);
const place = async (w, name) => (await w.view()).repos.find(r => r.factory?.place === name).factory;

test('a release taken back loses its card too: the factory is told, until it says it heard', async () => {
  const w = world(), [a] = await finished(w, 'A'), next = { version: '1.1.0', changes: [change(a)] }, tell = async body => { await w.event('release', { place: 'shop', settings: FLOW, live: { version: '1.0.0' }, ...body }); await w.tool('items_watch'); };
  const back = async () => { await w.act({ op: 'ask_withdraw', place: 'shop', what: 'release' }); return w.store.data.brief[0].asks; };
  await tell({ next }); await w.act({ op: 'release_ask', place: 'shop' });
  assert.deepEqual((await back()).map(x => x.do), ['withdraw'], 'the factory may have read it already');
  w.now += 1000; await w.act({ op: 'release_ask', place: 'shop' });
  assert.deepEqual(asks(w), [{ place: 'shop', do: 'release' }], 'asked again, nothing is taken back');
  const { id } = w.store.data.brief[0].asks[0];
  await tell({ next: { ...next, waits: true, asked: true }, asks: [{ id, do: 'release', state: 'waits' }] });
  assert.deepEqual([asks(w), (await place(w, 'shop')).next.asked], [[], true]);
  const [told] = await back();
  await w.act({ op: 'settings_ask', place: 'shop', settings: { merge: 'ask' } }); await w.act({ op: 'ask_withdraw', place: 'shop', what: 'settings' });
  assert.deepEqual(w.store.data.brief[0].asks.map(x => x.id), [told.id], 'another wish does not lose it');
  await tell({ next, asks: [{ id: told.id, do: 'withdraw', state: 'yes' }] });
  assert.deepEqual((await place(w, 'shop')).asked, { open: [], refused: null });
});

test('the owner asks for a release: it is written for the factory once, and nothing is sent or goes out', async () => {
  const w = world(), [a] = await finished(w, 'A'), next = { version: '1.1.0', changes: [change(a)] }, tell = async body => { await w.event('release', { place: 'shop', settings: FLOW, live: { version: '1.0.0' }, ...body }); await w.tool('items_watch'); };
  assert.equal(await w.code(w.act({ op: 'release_ask', place: 'shop' })), 'not_found');
  await tell({ next: { ...next, waits: true } });
  assert.equal(await w.code(w.act({ op: 'release_ask', place: 'shop' })), 'stale', 'it waits in Cần bạn already');
  await tell({ next });
  await w.act({ op: 'release_ask', place: 'shop' }); const { id } = w.store.data.brief[0].asks[0]; w.now += 1000; await w.act({ op: 'release_ask', place: 'shop' });
  assert.deepEqual([asks(w), w.store.data.brief[0].asks[0].id, w.f.tasks.length], [[{ place: 'shop', do: 'release' }], id, 1]);
  await tell({ next: { ...next, waits: true }, asks: [{ id, do: 'release', state: 'waits' }] });
  assert.deepEqual([asks(w), (await place(w, 'shop')).asked], [[], { open: [], refused: null }], 'from here its card is the release\'s own');
  await tell({ next }); await w.act({ op: 'release_ask', place: 'shop' });
  await tell({ next, asks: [{ id: w.store.data.brief[0].asks[0].id, do: 'release', state: 'refused', why: 'release_busy' }] });
  assert.equal((await place(w, 'shop')).asked.refused.why, 'release_busy');
  assert.equal(await w.code(w.tool('product_action', { op: 'release_ask', place: 'shop' })), 'forbidden');
});

test('other settings are asked by what differs, one wish a repository, until a person answered', async () => {
  const w = world(), tell = body => w.event('release', { place: 'shop', repo: 'acme/shop', settings: FLOW, ...body });
  await tell({}); await w.tool('items_watch');
  const wish = set => w.act({ op: 'settings_ask', place: 'shop', settings: { ...FLOW, ...set } });
  assert.deepEqual([(await wish({})).asked, asks(w)], [false, []]);
  await wish({ merge: 'ask' }); w.now += 1000;
  await wish({ flow: 'trunk', base: 'main', approve: 'auto', when: 'weekly', on: 'fri', at: '09:30' });
  assert.deepEqual(asks(w), [{ place: 'shop', do: 'settings', set: { flow: 'trunk', base: 'main', approve: 'auto', when: 'weekly', on: 'fri', at: '09:30' } }]);
  const { id } = w.store.data.brief[0].asks[0];
  await tell({ asks: [{ id, do: 'settings', state: 'waits' }] });
  assert.equal((await place(w, 'shop')).asked.open[0].waits, true, 'seen before the watch took the word in');
  await tell({ settings: { ...FLOW, flow: 'trunk', base: 'main' }, asks: [{ id, do: 'settings', state: 'yes' }] });
  assert.deepEqual([(await place(w, 'shop')).settings.flow, (await place(w, 'shop')).asked.open], ['trunk', []]);
  await w.tool('items_watch');
  assert.deepEqual(asks(w), []);
  for (const bad of [{ flow: 'develop', base: 'main' }, { flow: 'gitflow' }, { production: '../x' }, { shell: 'x' }]) assert.equal(await w.code(wish(bad)), 'invalid_request', JSON.stringify(bad));
  await wish({ merge: 'ask' }); await w.act({ op: 'ask_withdraw', place: 'shop', what: 'settings' });
  assert.deepEqual(asks(w), []);
});

test('one press has the factory write the settings into RELEASE.md, once, until the file says them', async () => {
  const w = world(), tell = body => w.event('release', { place: 'shop', repo: 'acme/shop', pr: true, settings: { ...FLOW, check: 'pnpm test\ncd web && pnpm build', tag: 'shop-v', when: 'weekly', on: 'fri', at: '09:30' }, ...body });
  await tell({}); await w.tool('items_watch');
  const press = (place = 'shop') => w.act({ op: 'file_write', place }), { ref } = await press();
  assert.deepEqual([w.item(ref).state, w.item(ref).repo, w.f.tasks.length, (await press()).ref, w.f.tasks.length], ['sent', 'shop', 1, ref, 1]);
  assert.match(w.item(ref).detail, /---\ndelivery:\n  flow: develop\n  base: "develop"\n  production: "main"\n  pr: true\n  land: auto\n  check:\n    - "pnpm test"\n    - "cd web && pnpm build"\n  release:\n    by: ci\n    when: weekly\n    on: fri\n    at: "09:30"\n    tag: "shop-v"\n    version: semver\n---$/);
  w.f.set(answered('partial', 'Dở.')); await w.tool('items_watch');
  assert.deepEqual([(await press()).ref, w.item(ref).state, w.f.tasks.length], [ref, 'sent', 2], 'what stopped is tried again');
  await tell({ file: 'same' });
  assert.equal(await w.code(press()), 'stale');
  await w.event('release', { place: 'docs', repo: 'docs', folder: true });
  assert.equal(await w.code(press('docs')), 'invalid_request');
});

test('a repository without a way for its code is asked one before its releases; a folder has none', async () => {
  const w = world();
  await w.event('release', { place: 'shop', repo: 'acme/shop', settings: { base: 'main', merge: 'auto' } }); await w.event('release', { place: 'docs', repo: 'docs', folder: true });
  assert.equal(await w.code(w.act({ op: 'settings_ask', place: 'shop', settings: { approve: 'auto' } })), 'invalid_request');
  assert.equal((await w.act({ op: 'settings_ask', place: 'shop', settings: { flow: 'develop', base: 'develop', production: 'main', approve: 'auto' } })).asked, true);
  assert.equal(await w.code(w.act({ op: 'settings_ask', place: 'docs', settings: { merge: 'ask' } })), 'invalid_request');
});

test('a repository written here and one of the factory are one, by name or address; its branches are the factory\'s', async () => {
  const w = world();
  await w.act({ op: 'repo_save', repo: { ...REPO, remote: 'git@github.com:Acme/Shop.git', base: 'old', deploy_how: null } });
  await w.event('release', { place: 'shop', repo: 'acme/shop', settings: FLOW, next: { version: '1.0.0', changes: [{ line: 'feat: x' }] } }); await w.event('release', { place: 'api', repo: 'acme/api', settings: FLOW });
  await w.tool('items_watch');
  const page = await w.view(), brief = w.store.data.brief[0];
  assert.deepEqual(page.repos.map(r => [r.place, r.written, r.factory.place]), [['web', true, 'shop'], ['api', false, 'api']]);
  assert.deepEqual([brief.repos.length, brief.repos[0].base, brief.missing, page.repos[0].factory.next.lines], [1, 'develop', ['version'], ['feat: x']]);
  await w.act({ op: 'add', send: true, item: item('A', { repo: 'web' }) }); await w.act({ op: 'add', send: true, item: item('B', { repo: 'api' }) });
  assert.match(w.f.tasks[0].sent.detail, /^place: shop\n[^]*work goes to: develop/);
  assert.match(w.f.tasks[1].sent.detail, /^place: api\n/);
});

test('a watch with nothing new writes no item, makes the card the factory reads, and forgets old events', async () => {
  const w = world();
  await w.tool('items_watch');
  assert.deepEqual([w.store.data.brief.length, (await w.view()).watching], [1, true]);
  await w.act({ op: 'add', send: true, item: item('A') }); await w.event('release', {});
  await w.tool('items_watch');
  const at = w.item('P-1').updated_at;
  w.now += 31 * 86_400_000;
  assert.equal((await w.view()).watching, false);
  await w.act({ op: 'sync' });
  assert.deepEqual([w.item('P-1').updated_at, w.store.data.factory_events.length, (await w.view()).watching], [at, 0, false]);
});

test('a team with no repository gets to a release: connect, build, land, out, with the yes of a person told back each time', async () => {
  const w = world(), brief = () => w.store.data.brief[0], word = async (places, told = []) => { w.now += 1000; await w.event('factory', { places, asks: told }); };
  await w.act({ op: 'sync' });
  assert.deepEqual([(await w.view()).setup.hear, (await w.view()).setup.send], [false, true]);
  await word([]);
  assert.equal((await w.view()).setup.hear, true, 'the factory listens, seen before the watch took it in');
  for (const bad of ['', 'web', 'http://x/y', '../x']) assert.equal(await w.code(w.act({ op: 'repo_connect', source: bad })), 'invalid_request', bad);
  const { place: name } = await w.act({ op: 'repo_connect', source: 'https://github.com/Acme/Shop.Web.git' });
  await w.act({ op: 'repo_connect', source: 'https://github.com/acme/shop.web' });
  assert.deepEqual([name, asks(w), (await w.view()).repos.length], ['shop-web', [{ place: 'shop-web', do: 'connect', source: 'https://github.com/Acme/Shop.Web.git' }], 1]);
  await word([], [{ id: brief().asks[0].id, do: 'connect', state: 'waits' }]);
  assert.equal((await w.view()).repos[0].asked.open[0].waits, true);
  const id = brief().asks[0].id;
  await w.event('release', { place: 'shop-web', repo: 'acme/shop.web', state: 'cloning', settings: FLOW }); await word(['shop-web'], [{ id, do: 'connect', state: 'yes' }]);
  await w.tool('items_watch');
  const at = async () => (await w.view()).repos[0].factory;
  assert.deepEqual([asks(w), (await at()).state, (await w.act({ op: 'repo_connect', place: 'shop-web' })).asked], [[], 'cloning', false]);
  const { ref: version } = await w.act({ op: 'version_add', version: { name: '1.1' } });
  await w.act({ op: 'add', send: true, item: item('Trả tiền một chạm', { repo: 'shop-web', version }) });
  w.f.set(answered('done', 'Xong.'), 'P-1'); await w.tool('items_watch');
  const a = w.f.tasks[0].id;
  await w.event('release', { place: 'shop-web', repo: 'acme/shop.web', state: 'ready', settings: FLOW, next: { version: '1.1.0', changes: [change(a)] } }); await w.tool('items_watch');
  await w.act({ op: 'release_ask', place: 'shop-web' });
  await w.event('release', { place: 'shop-web', repo: 'acme/shop.web', state: 'ready', settings: FLOW, live: { version: '1.1.0' }, out: [{ version: '1.1.0', state: 'live', at: '2026-12-31T08:00:00Z', changes: [change(a)] }], asks: [{ id: brief().asks[0].id, do: 'release', state: 'yes' }] }); await w.tool('items_watch');
  const page = await w.view();
  assert.deepEqual([page.items[0].state, page.items[0].release, page.versions[0].state, page.versions[0].number, page.repos[0].factory.live.version, asks(w)], ['live', '1.1.0', 'out', '1.1.0', '1.1.0', []]);
});

test('a new repository, one let go, and one that cannot be: each wish ends with what the factory said', async () => {
  const w = world(), word = (places, told = []) => w.event('factory', { places, asks: told }), last = () => w.store.data.brief[0].asks.at(-1).id;
  await w.act({ op: 'repo_connect', source: 'Thiệp Đẹp', fresh: true });
  assert.deepEqual(asks(w), [{ place: 'thiep-dep', do: 'connect' }]);
  assert.equal(await w.code(w.act({ op: 'repo_connect', source: 'thiep dep', fresh: true })), 'invalid_request');
  await word([], [{ id: last(), do: 'connect', state: 'refused', why: 'taken' }]);
  assert.equal((await w.view()).repos[0].asked.refused.why, 'taken');
  await w.act({ op: 'repo_connect', place: 'thiep-dep' }); await w.event('release', { place: 'thiep-dep', repo: 'thiep-dep', settings: FLOW }); await word(['thiep-dep'], [{ id: last(), do: 'connect', state: 'yes' }]); await w.tool('items_watch');
  await w.act({ op: 'add', item: item('A', { repo: 'thiep-dep' }) });
  assert.equal(await w.code(w.act({ op: 'repo_ask', place: 'thiep-dep', what: 'remove' })), 'open_items');
  await w.act({ op: 'drop', ref: 'P-1' }); await w.act({ op: 'repo_ask', place: 'thiep-dep', what: 'pull' }); await w.act({ op: 'repo_ask', place: 'thiep-dep', what: 'remove' });
  assert.deepEqual(asks(w).map(a => a.do), ['pull', 'remove']);
  await word([], w.store.data.brief[0].asks.map(a => ({ id: a.id, do: a.do, state: 'yes' }))); await w.tool('items_watch');
  assert.deepEqual([(await w.view()).repos, asks(w)], [[], []]);
});

test('a version goes out as a whole: one press asks for each repository that has its work, and it closes when the last is out', async () => {
  const w = world(), { ref: v } = await w.act({ op: 'version_add', version: { name: 'Tết' } }), [a, b, c] = await finished(w, 'A', 'B', 'C'), done = { op: 'version_ask', id: v };
  const tell = async (place, body) => { await w.event('release', { place, settings: { ...FLOW, when: 'manual' }, ...body }); await w.tool('items_watch'); }, now = async () => (await w.view()).versions.find(x => x.id === v);
  for (const ref of ['P-1', 'P-2']) await w.act({ op: 'move', ref, version: v });
  await w.act({ op: 'add', item: item('D', { version: v }) });
  await tell('web', { settings: FLOW, next: { version: '1.1.0', changes: [change(a), change(c)] } }); await tell('api', { next: { version: '0.4.0', changes: [change(b)] } }); await tell('blog', { next: { version: '3.0.1', changes: [{ line: 'fix: x' }] } });
  assert.deepEqual([(await now()).ready, (await now()).releases.map(r => [r.place, r.state, r.others, r.by_itself])], [false, [['api', 'ask', 0, false], ['web', 'ask', 1, true]]], 'the schedule of web may take its half out');
  assert.equal(await w.code(w.act(done)), 'open_items');
  await w.act({ op: 'move', ref: 'P-4', version: null });
  assert.equal(await w.code(w.tool('product_action', done)), 'forbidden');
  assert.deepEqual([(await w.act(done)).asked, asks(w).map(x => x.place)], [['api', 'web'], ['api', 'web']], 'not blog, which has none of it');
  assert.deepEqual([(await now()).releases.map(r => r.state), await w.code(w.act(done))], [['asked', 'asked'], 'stale']);
  await tell('api', { next: { version: '0.4.0', waits: true, changes: [change(b)] }, asks: [{ id: w.store.data.brief[0].asks[0].id, state: 'waits' }] });
  assert.equal((await now()).releases[0].state, 'waits');
  await tell('api', { live: { version: '0.4.0' }, out: [{ version: '0.4.0', state: 'live', at: DAY, changes: [change(b)] }] });
  assert.notEqual((await now()).state, 'out', 'web is not out yet');
  await tell('web', { live: { version: '1.1.0' }, out: [{ version: '1.1.0', state: 'live', at: DAY, changes: [change(a), change(c)] }] });
  assert.deepEqual([(await now()).state, (await now()).number.split(', ').toSorted(), w.store.data.brief[0].version_next], ['out', ['0.4.0', '1.1.0'], null]);
  await w.act({ op: 'version_reopen', id: v });
  await tell('web', { live: { version: '1.1.0' }, out: [{ version: '1.1.0', state: 'live', at: DAY, changes: [change(a), change(c)] }] });
  assert.equal((await now()).state, 'active', 'opened again by the owner, it stays open');
  await w.act({ op: 'add', send: true, item: { kind: 'video', title: 'Video', version: v } }); w.f.set(answered('done', 'Xong.'), 'P-5'); await w.tool('items_watch');
  assert.equal((await now()).state, 'out', 'a video that is handed over ends it too');
});

test('a release that cannot be asked for is said, and the others still are', async () => {
  const w = world(), { ref: v } = await w.act({ op: 'version_add', version: { name: '2' } }), [a, b] = await finished(w, 'A', 'B');
  for (const ref of ['P-1', 'P-2']) await w.act({ op: 'move', ref, version: v });
  await w.event('release', { place: 'web', settings: FLOW, next: { version: '1.1.0', problem: 'no_workflow', changes: [change(a)] } });
  await w.event('release', { place: 'api', settings: FLOW, going: { version: '0.3.9', state: 'releasing', changes: [{ line: 'x' }] }, next: { version: '0.4.0', changes: [change(b)] } }); await w.tool('items_watch');
  const at = async () => (await w.view()).versions[0].releases.map(r => [r.place, r.state]);
  assert.deepEqual([await at(), await w.code(w.act({ op: 'version_ask', id: v }))], [[['api', 'after'], ['web', 'blocked']], 'stale']);
  await w.event('release', { place: 'api', settings: FLOW, next: { version: '0.4.0', changes: [change(b)] } }); await w.tool('items_watch');
  assert.deepEqual((await w.act({ op: 'version_ask', id: v })).asked, ['api']);
});

test('an item shows its pull request or commit, and finished work that is not merged is not ready to go out', async () => {
  const w = world(), v = (await w.act({ op: 'version_add', version: { name: 'Tết' } })).ref, [a, b] = await finished(w, 'A', 'B'), url = 'https://github.com/acme/shop/pull/7';
  for (const ref of ['P-1', 'P-2']) await w.act({ op: 'move', ref, version: v });
  const tell = async (works, more) => { await w.event('release', { place: 'shop', settings: FLOW, live: { version: '1.0.0' }, works, ...more }); await w.tool('items_watch'); }, version = async () => (await w.view()).versions[0];
  assert.equal((await version()).ready, true, 'a factory that tells no proof changes nothing');
  await tell([{ id: a, state: 'open', url }, { id: b, state: 'in', commit: '4cf3af3332' }, { id: 'other', state: 'in' }, { id: a, state: 'burnt' }]);
  const item = (await w.view()).items.find(i => i.ref === 'P-1');
  assert.deepEqual([item.state, item.proof, w.item('P-2').proof[0].commit, (await version()).ready], ['landed', [{ place: 'shop', state: 'open', url, commit: null }], '4cf3af3332', false]);
  assert.deepEqual([await w.code(w.act({ op: 'version_out', id: v })), await w.code(w.act({ op: 'live', ref: 'P-1' }))], ['open_items', 'stale']);
  assert.equal((await w.tool('product_get')).items.find(i => i.ref === 'P-1').code[0].url, url);
  await tell([{ id: a, state: 'in', url, commit: '0a1b2c3d4e' }]);
  assert.deepEqual([w.item('P-1').proof.length, w.item('P-1').proof[0].state, (await version()).ready], [1, 'in', true]);
  await tell([{ id: a, state: 'open', url: 'javascript:alert(1)' }]);
  assert.equal(w.item('P-1').proof[0].url, null);
});

test('a pull request somebody closed brings its item back; it can be given again, or goes on when it is merged after all', async () => {
  const w = world(), [a, b] = await finished(w, 'A', 'B'), url = 'https://github.com/acme/shop/pull/7';
  const tell = async (...works) => { await w.event('release', { place: 'shop', settings: FLOW, live: { version: '1.0.0' }, works }); await w.tool('items_watch'); };
  await tell({ id: a, state: 'closed', url }, { id: b, state: 'closed', url });
  assert.deepEqual([w.item('P-1').state, w.item('P-2').state], ['stopped', 'stopped']); assert.match(w.item('P-1').note, /đã bị đóng/);
  await tell({ id: b, state: 'in', url, commit: '0a1b2c3d4e' });
  assert.deepEqual([w.item('P-2').state, w.item('P-2').note], ['landed', null]);
  await w.act({ op: 'send', refs: ['P-1'] });
  assert.deepEqual([w.f.tasks.length, w.item('P-1').state, w.item('P-1').tries, w.item('P-1').proof], [3, 'sent', 2, null], 'new work, with nothing of the old pull request');
  // The pull request is closed before the work is told to be finished.
  const c = w.item('P-1').work; await tell({ id: c, state: 'closed', url }); assert.equal(w.item('P-1').state, 'sent');
  w.f.set(answered('done', 'Xong.'), w.f.tasks[2].request_id); await w.tool('items_watch');
  assert.equal(w.item('P-1').state, 'stopped');
});
