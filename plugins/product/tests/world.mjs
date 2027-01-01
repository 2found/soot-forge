// This plugin over an in-memory store, with the runtime's work mail played by a fake factory.
import { readFileSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import { fakeStore } from '../../small-business/tests/fake-store.mjs';
import { fakeFactory } from '../../product-loop/tests/fake-factory.mjs';
import { RUNTIME, TOKEN } from '../../product-loop/tests/stub-soot.mjs';
import { ProductError } from '../tools/lib/base.mjs';
import { run } from '../tools/product.mjs';

export { answered } from '../../product-loop/tests/fake-factory.mjs';
export const plugin = JSON.parse(readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8'));
const ajv = new Ajv2020({ strict: false }), fits = Object.fromEntries(plugin.tools.map(t => [t.name, ajv.compile(t.parameters)]));
/** Soot refuses a call its manifest does not describe before the tool runs; so does this world. */
export function asSoot(name, input) { if (fits[name] && !fits[name](input)) throw new Error(`input does not match operation parameters: ${ajv.errorsText(fits[name].errors)}`); }
export const PAGE = { miniapp: { miniapp: 'product' }, viewer: { kind: 'operator', id: 'owner' } };

/** The shared data pool as the product tools see it: collections {id, name, public, permission, docs}. */
export function fakePool(...pools) {
  const no = text => { throw Object.assign(new Error(text), { code: 'refused' }); }, calls = [], find = id => pools.find(p => p.id === id) ?? no(`no collection ${id}`);
  const meta = ({ content: _, ...d }) => ({ ...d }), fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
  const ask = async (_, op, input) => {
    calls.push([op, input]);
    if (op === 'pools') return input.pool ? (p => ({ pool: { id: p.id, name: p.name, public: p.public }, documents: p.docs.length, permission: p.permission ?? 'write' }))(find(input.pool)) : { pools: pools.map(({ id, name }) => ({ id, name })), next: '' };
    if (op === 'manage') { if (input.action === 'pool_create') pools.push({ id: input.pool, name: input.name, public: false, docs: [] }); else find(input.pool).public = input.public; return { status: 'succeeded' }; }
    const { docs } = find(input.pool), at = docs.findIndex(d => d.id === input.id);
    if (op === 'write') {
      if ((docs[at]?.revision ?? 0) !== input.expected_revision) throw Object.assign(new Error('Tài liệu này vừa được người khác sửa.'), { code: 'stale' });
      if (input.action === 'remove') docs.splice(at, 1);
      else docs.splice(at < 0 ? docs.length : at, 1, { id: input.id, title: input.title, source: input.url ?? input.source ?? '', tags: input.tags, revision: input.expected_revision + 1, updated_at: '2026-12-31T07:00:00Z', writer: { soot: 'lead' }, content: input.content ?? `Trang ${input.url}` });
      return { status: 'succeeded' };
    }
    if (input.action === 'list') return { documents: docs.slice(0, 20).map(meta), next: '' };
    if (input.action === 'search') { const words = fold(input.query).split(/\W+/); return { hits: docs.filter(d => words.some(w => w.length > 2 && fold(`${d.title} ${d.content}`).includes(w))).map(d => ({ document: meta(d), snippet: d.content })) }; }
    return at < 0 ? no('gone') : { document: meta(docs[at]), content: docs[at].content, next_offset: docs[at].content.length, complete: true };
  };
  return { pools, calls, ask };
}

export function world({ env = {}, pool = fakePool() } = {}) {
  const w = { now: Date.parse('2026-12-31T07:00:00Z'), f: fakeFactory() };
  w.store = fakeStore({ clock: () => w.now, plugin, Refusal: ProductError });
  w.store.remove = async (table, id) => { const rows = w.store.data[table], i = rows.findIndex(r => r.id === id); if (i >= 0) rows.splice(i, 1); return i >= 0 ? 1 : 0; };
  w.env = { SOOT_TEAM: 'shop', SOOT_RUNTIME_URL: RUNTIME, SOOT_RUNTIME_TOKEN: TOKEN, ...env };
  w.tool = async (name, input = {}, ctx = {}) => asSoot(name, input) ?? run(name, { input, ...ctx }, { store: w.store, now: w.now, env: w.env, fetchImpl: w.f.fetch, askPool: pool.ask });
  w.pool = pool;
  w.act = input => w.tool('product_action', input, PAGE);
  w.view = () => w.tool('product_view', {}, PAGE);
  w.code = async p => { try { await p; return null; } catch (e) { if (e instanceof ProductError) return e.code; throw e; } };
  w.item = ref => w.store.data.items.find(i => i.ref === ref);
  w.event = (kind, body, request_id = null) => w.store.insert('factory_events', { kind, body, request_id, at: new Date(w.now).toISOString() });
  return w;
}
