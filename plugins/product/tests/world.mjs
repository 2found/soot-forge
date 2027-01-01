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

export function world({ env = {} } = {}) {
  const w = { now: Date.parse('2026-12-31T07:00:00Z'), f: fakeFactory() };
  w.store = fakeStore({ clock: () => w.now, plugin, Refusal: ProductError });
  w.store.remove = async (table, id) => { const rows = w.store.data[table], i = rows.findIndex(r => r.id === id); if (i >= 0) rows.splice(i, 1); return i >= 0 ? 1 : 0; };
  w.env = { SOOT_TEAM: 'shop', SOOT_RUNTIME_URL: RUNTIME, SOOT_RUNTIME_TOKEN: TOKEN, ...env };
  w.tool = async (name, input = {}, ctx = {}) => asSoot(name, input) ?? run(name, { input, ...ctx }, { store: w.store, now: w.now, env: w.env, fetchImpl: w.f.fetch });
  w.act = input => w.tool('product_action', input, PAGE);
  w.view = () => w.tool('product_view', {}, PAGE);
  w.code = async p => { try { await p; return null; } catch (e) { if (e instanceof ProductError) return e.code; throw e; } };
  w.item = ref => w.store.data.items.find(i => i.ref === ref);
  w.event = (kind, body, request_id = null) => w.store.insert('factory_events', { kind, body, request_id, at: new Date(w.now).toISOString() });
  return w;
}
