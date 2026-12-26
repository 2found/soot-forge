// The one plugin storage client: its copies are the source, no plugin writes its own, and what it does for a caller.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COPIES, SOURCE, drift } from './sync-plugin-storage.mjs';
import { storageClient, eq, inList, getState, setState } from './support/plugin_storage.mjs';

const root = join(import.meta.dirname, '..');
const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };

test('every plugin that keeps tables carries the one client, unchanged', () => {
  assert.deepEqual(drift(), [], 'run node scripts/sync-plugin-storage.mjs');
  const own = globSync(['plugins/**/*.mjs', 'examples/**/*.mjs'], { cwd: root, exclude: f => /(^|\/)(node_modules|tests?)$/.test(f) })
    .filter(f => !COPIES.includes(f) && readFileSync(join(root, f), 'utf8').includes('SOOT_STORAGE_TOKEN'));
  assert.deepEqual(own, [], `a second storage client: use ${SOURCE}`);
});

test('a refused call throws the plugin error with the host code; 409 without one is a conflict; no storage says so', async () => {
  const answer = (status, body) => async () => new Response(JSON.stringify(body), { status });
  const env = { SOOT_STORAGE_URL: 'http://127.0.0.1:1/s/', SOOT_STORAGE_TOKEN: 't' };
  const { storage } = storageClient({ fail });
  await assert.rejects(storage(env, answer(409, {})).insert('a', {}), { code: 'conflict' });
  await assert.rejects(storage(env, answer(400, { code: 'invalid', error: 'bad' })).insert('a', {}), { code: 'invalid', message: 'bad' });
  await assert.rejects(storage(env, answer(500, {})).insert('a', {}), { code: 'storage_failed' });
  await assert.rejects(storage({}, answer(200, {})).insert('a', {}), { code: 'storage_unavailable' });
  let asked;
  await storage(env, async (url, init) => { asked = { url, auth: init.headers.Authorization }; return new Response('{"rows":[]}'); }).query('a');
  assert.deepEqual(asked, { url: 'http://127.0.0.1:1/s/a/query', auth: 'Bearer t' });
});

test('an `in` list of any length works: none asks nothing, over 100 is asked in slices, then ordered and cut', async () => {
  const calls = [];
  const { wrap } = storageClient({ fail, order: 'n', desc: true });
  const store = wrap(async (table, op, body) => { calls.push({ op, body }); return { rows: body.where.at(-1).values?.map(n => ({ n })) ?? [], affected: 9 }; });
  assert.deepEqual(await store.query('a', [inList('n', [])]), []);
  assert.deepEqual(await store.search('a', 'x', [inList('n', [])]), []);
  assert.equal(await store.one('a', [inList('n', [])]), null);
  assert.equal(await store.update('a', [inList('n', [])], { x: 1 }), 0);
  assert.equal(await store.remove('a', [inList('n', [])]), 0);
  assert.equal(calls.length, 0);
  const rows = await store.query('a', [eq('x', 1), inList('n', Array.from({ length: 250 }, (_, i) => i))], { limit: 3 });
  assert.deepEqual(rows.map(r => r.n), [249, 248, 247]);
  assert.deepEqual(calls.map(c => c.body.where[1].values.length), [100, 100, 50]);
  assert.deepEqual(calls.map(c => [c.body.order, c.body.desc]), Array(3).fill(['n', true]));
});

test('a state row is updated, inserted when new, and updated when another call inserted it first', async () => {
  const rows = new Map(); let race = false;
  const { wrap } = storageClient({ fail });
  const store = wrap(async (table, op, body) => {
    if (op === 'query') { const value = rows.get(body.where[0].value); return { rows: value === undefined ? [] : [{ value }] }; }
    if (op === 'update') { const k = body.where[0].value; if (!rows.has(k)) return { affected: 0 }; rows.set(k, body.set.value); return { affected: 1 }; }
    if (race || rows.has(body.row.key)) { rows.set(body.row.key, 'theirs'); fail('conflict', 'taken'); }
    rows.set(body.row.key, body.row.value); return { id: '1' };
  });
  assert.equal(await getState(store, 'k'), null);
  await setState(store, 'k', 1); assert.equal(await getState(store, 'k'), 1);
  await setState(store, 'k', 2); assert.equal(await getState(store, 'k'), 2);
  race = true; await setState(store, 'other', 3); assert.equal(await getState(store, 'other'), 3);
});
