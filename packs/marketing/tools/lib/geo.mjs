// geo_record: one GEO check, a fixed customer question asked to one AI answer engine by the researcher (through its
// browser or research tools), kept as data: was the product mentioned, which sources were cited. One row per product,
// engine, question and day, so a rerun of the same check updates that row and never adds a second one.
import { fail, eq } from './store.mjs';
import { localDay } from './time.mjs';
import { PRODUCT_ID } from './library.mjs';

const ENGINE = /^[a-z0-9][a-z0-9._-]{0,31}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };

/** The row a geo_record input describes, or a refusal that names what is wrong. */
export function geoRow(input, now) {
  if (!PRODUCT_ID.test(String(input.product))) fail('invalid_request', 'product is a product id from products.json (lowercase, digits, dashes).');
  if (!ENGINE.test(String(input.engine))) fail('invalid_request', 'engine names the answer engine, e.g. chatgpt, perplexity, gemini.');
  const question = clip(input.question, 300);
  if (!question) fail('invalid_request', 'question is the customer question that was asked.');
  if (typeof input.mentioned !== 'boolean') fail('invalid_request', 'mentioned is true or false: did the answer name the product.');
  if (input.day !== undefined && (!DAY.test(String(input.day)) || Number.isNaN(Date.parse(input.day)))) fail('invalid_request', 'day is YYYY-MM-DD.');
  const cited = Array.isArray(input.cited) ? input.cited.map(u => clip(u, 300)).filter(Boolean).slice(0, 20) : [];
  return { product: input.product, engine: input.engine, question, day: input.day ?? localDay(now), mentioned: input.mentioned, cited,
    excerpt: clip(input.excerpt, 600) || null, note: clip(input.note, 300) || null };
}

/** geo_record {product, engine, question, mentioned, cited?, excerpt?, note?, day?}. A preflight only validates. */
export async function geo_record(input, { store, now, hook }) {
  const row = geoRow(input, now);
  if (hook === 'tool.preflight') return { ok: true, preview: { product: row.product, engine: row.engine, day: row.day, mentioned: row.mentioned } };
  const keys = [eq('product', row.product), eq('engine', row.engine), eq('question', row.question), eq('day', row.day)];
  const had = await store.one('geo_checks', keys);
  if (!had) { await store.insert('geo_checks', row); return { ok: true, recorded: true, product: row.product, engine: row.engine, day: row.day, mentioned: row.mentioned }; }
  const { product: _p, engine: _e, question: _q, day: _d, ...rest } = row;
  const same = Object.keys(rest).every(k => JSON.stringify(rest[k] ?? null) === JSON.stringify(had[k] ?? null));
  if (!same) await store.update('geo_checks', keys, rest);
  return { ok: true, recorded: false, replayed: true, ...(same ? {} : { updated: true }), product: row.product, engine: row.engine, day: row.day, mentioned: row.mentioned };
}

/** Products with no GEO check yet in the month of `now` (YYYY-MM): what the monthly check still owes. */
export async function geoOwed(store, products, now) {
  const month = localDay(now).slice(0, 7);
  const rows = await store.query('geo_checks', [], { limit: 500 });
  const done = new Set(rows.filter(r => String(r.day).startsWith(month)).map(r => r.product));
  return products.filter(id => !done.has(id));
}
