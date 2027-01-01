// The page Tài liệu: what the owner writes is in the collection at once, a question is asked once, and only the page writes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { open } from '../../small-business/tests/page-dom.mjs';
import { askPool } from '../tools/lib/documents.mjs';
import { PAGE, fakePool, plugin, world } from './world.mjs';

const doc = (id, title, content, source = '') => ({ id, title, content, source, tags: ['a'], revision: 3, updated_at: '2026-12-30T07:00:00Z', writer: { soot: 'lead' } });
const two = () => world({ pool: fakePool({ id: 'help', name: 'Trợ giúp', public: true, docs: [doc('refund', 'Hoàn tiền', 'Trong bảy ngày.'), doc('price', 'Giá', 'Gói tháng.', 'https://shop.example/gia')] }, { id: 'inside', name: 'Nội bộ', public: false, permission: 'read', docs: [doc('shift', 'Ca trực hoàn tiền', 'Thứ Bảy.')] }) });
const view = (w, input = {}) => w.tool('documents_view', input, PAGE), change = (w, input) => w.tool('documents_action', input, PAGE);
async function page(w) {
  const p = await open('../product/documents', { view: input => view(w, input), act: input => change(w, JSON.parse(JSON.stringify(input))) });
  return { ...p, type: (id, text) => { const n = p.body.all.find(x => x.id === `f-${id}`); n.value = text; for (const f of n.on.input ?? n.on.change) f({}); } };
}

test('a question customers ask becomes a document from the page, and leaves the list', async () => {
  const w = two();
  await w.tool('document_ask', { topic: 'Dùng thử bao lâu', question: 'Dùng thử mấy ngày?', pool: 'help' });
  assert.deepEqual(await w.tool('document_ask', { topic: 'dùng THỬ bao lâu?', question: 'x' }), { ref: 'D-1', state: 'open', times: 2 });
  const p = await page(w);
  assert.match(p.body.textContent, /Dùng thử bao lâu.*hỏi 2 lần/s);
  await p.press('Viết câu trả lời'); p.type('content', 'Bảy ngày.'); await p.press('Lưu');
  assert.match(p.text('state'), /Đã lưu/);
  const saved = w.pool.pools[0].docs.at(-1);
  assert.deepEqual([saved.title, saved.content, saved.revision], ['Dùng thử bao lâu', 'Bảy ngày.', 1]);
  assert.match(saved.id, /^dung-thu-bao-lau-[0-9a-f]{6}$/);
  assert.deepEqual(w.store.data.document_asks.map(a => [a.state, a.document]), [['answered', `help/${saved.id}`]]);
  assert.doesNotMatch(p.body.textContent, /chưa có câu trả lời/);
});

test('a document is found, read, edited over the revision that was read, and removed with a second press', async () => {
  const w = two(), p = await page(w);
  await p.press('Hoàn tiền'); await p.press('Sửa'); p.type('content', 'Trong mười ngày.');
  w.pool.pools[0].docs[0].revision = 4; // somebody saved meanwhile
  await p.press('Lưu');
  assert.match(p.text('state'), /vừa được người khác sửa/);
  assert.equal(p.body.all.find(n => n.id === 'f-content').value, 'Trong mười ngày.');
  w.pool.pools[0].docs[0].revision = 3;
  await p.press('Lưu');
  assert.deepEqual([w.pool.pools[0].docs[0].content, w.pool.pools[0].docs[0].tags], ['Trong mười ngày.', ['a']]);
  await p.press('Giá'); await p.press('Xóa');
  assert.equal(w.pool.pools[0].docs.length, 2);
  await p.press('Xóa hẳn tài liệu này?');
  assert.deepEqual(w.pool.pools[0].docs.map(d => d.id), ['refund']);
});

test('a search looks in every collection, the best of each in turn, and a collection one may only read has no edit', async () => {
  const w = two(), out = await view(w, { q: 'hoàn tiền' });
  assert.deepEqual(out.documents.map(d => `${d.pool}/${d.id}`), ['help/refund', 'inside/shift']);
  const p = await page(w);
  await p.press('Nội bộ (1)'); await p.press('Ca trực hoàn tiền');
  assert.deepEqual(['Sửa', 'Xóa'].map(x => !!p.find(x)), [false, false]);
});

test('with no collection the page makes the first one, open to customers', async () => {
  const w = world(), p = await page(w);
  await p.press('Tạo kho đầu tiên'); p.type('name', 'Trợ giúp'); await p.press('Tạo kho');
  assert.deepEqual(w.pool.pools.map(x => [x.name, x.public]), [['Trợ giúp', true]]);
});

test('only the page writes, a key is never kept, and a wrong address is refused', async () => {
  const w = two(), save = document => ({ op: 'save', document: { pool: 'help', title: 'T', ...document } });
  assert.equal(await w.code(w.tool('documents_action', save({ content: 'x' }))), 'not_allowed');
  assert.equal(await w.code(change(w, save({ content: 'password: hunter2hunter2' }))), 'secret');
  assert.equal(await w.code(change(w, save({ url: 'http://shop.example' }))), 'invalid_request');
  assert.equal(await w.code(change(w, save({ content: 'ế'.repeat(6000) }))), 'invalid_request');
  assert.equal(w.pool.calls.filter(([op]) => op === 'write').length, 0);
  const one = plugin.tools.find(t => t.name === 'document_ask');
  assert.equal(one.run.secret_env, undefined); // asking needs no access to the documents
});

test('a question whose answer an assistant found leaves the page, and names the document', async () => {
  const w = two();
  await w.tool('document_ask', { topic: 'Đổi tên', question: 'Đổi tên ở đâu?' });
  assert.equal(await w.code(w.tool('document_ask', { ref: 'D-1' })), 'invalid_request');
  assert.equal(await w.code(w.tool('document_ask', { ref: 'D-9', document: 'help/doi-ten' })), 'not_found');
  assert.equal(await w.code(w.tool('document_ask', { question: 'x' })), 'invalid_request');
  assert.deepEqual(await w.tool('document_ask', { ref: 'D-1', document: 'help/doi-ten' }), { ref: 'D-1', state: 'answered' });
  assert.deepEqual(w.store.data.document_asks.map(a => [a.state, a.document]), [['answered', 'help/doi-ten']]);
  assert.doesNotMatch((await page(w)).body.textContent, /chưa có câu trả lời/);
});

test('an open question is on the card of the watch, with the way to the page', async () => {
  const w = two();
  await w.tool('document_ask', { topic: 'Dùng thử', question: 'Mấy ngày?' });
  const { raise } = await w.tool('items_watch');
  assert.match(raise.title, /Khách hỏi, chưa có tài liệu: Dùng thử/);
  assert.equal(raise.link, 'soot://miniapp/documents');
  await change(w, { op: 'ask_drop', ref: 'D-1' });
  assert.equal((await w.tool('items_watch')).raise, undefined);
});

test('the pool is asked as its own tool, in the name of the same Soot, and its refusals are told plainly', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pool-')), bin = join(dir, 'soot'), env = { PATH: `${dir}:${process.env.PATH}`, DATA_POOL: '{}' };
  const fake = script => { writeFileSync(bin, `#!/bin/sh\n${script}\n`); chmodSync(bin, 0o755); };
  fake(`cat > ${dir}/in; echo "$@" > ${dir}/args; echo '{"pools":[]}'`);
  const deps = { env, ctx: { api_version: 'soot/v1', hook: 'tool.call', soot: 'lead', operation: 'product_documents_view', input: {}, ...PAGE } };
  assert.deepEqual(await askPool(deps, 'pools', { limit: 20 }), { pools: [] });
  const sent = JSON.parse(readFileSync(join(dir, 'in'), 'utf8'));
  assert.deepEqual([sent.operation, sent.soot, sent.input, sent.miniapp], ['data-pool_pools', 'lead', { limit: 20 }, undefined]);
  assert.equal(readFileSync(join(dir, 'args'), 'utf8').trim(), 'tool-forward --binding-env DATA_POOL -- pools');
  for (const [text, code] of [['Error: invalid input; no mutation submitted: revision conflict: document x', 'stale'], ['Error: tool service denied or failed the request (HTTP 403); inspect', 'no_rights'], ['Error: boom', 'refused']]) {
    fake(`cat > /dev/null; echo '${text}' >&2; exit 1`);
    await assert.rejects(askPool(deps, 'pools', {}), e => e.code === code);
  }
  fake(`cat > /dev/null; echo '{"code":"error","message":"revision conflict: document x is at revision 2, not 1"}'; exit 1`);
  await assert.rejects(askPool(deps, 'write', {}), e => e.code === 'stale');
});
