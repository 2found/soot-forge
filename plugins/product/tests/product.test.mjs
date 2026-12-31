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
  for (const [, name] of code.matchAll(/\benv\.([A-Z_]+)\b/g)) assert.ok(plugin.needs.env.includes(name) || name.startsWith('SOOT_'), name);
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
  await w.event('release', { place: 'web', version: '1.3', items: ['factory-give-1'], url: 'javascript:x' }); await w.event('release', { place: 'web', version: '1.3', items: [] });
  await w.tool('items_watch');
  const r = (await w.view()).repos[0].releases;
  assert.deepEqual([w.item('P-1').state, r.length, r[0].url, r[0].items], ['live', 1, null, ['Đổi màu nút']]);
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
