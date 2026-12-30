// geo_record: one GEO check, a fixed customer question asked to one AI answer engine by the researcher (through its
// browser or research tools), kept as data: was the team's product mentioned, which sources were cited. One row per
// engine, question and day, so a rerun of the same check updates that row and never adds a second one.
import { fail, eq } from './store.mjs';
import { localDay } from './time.mjs';

const ENGINE = /^[a-z0-9][a-z0-9._-]{0,31}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };

/** The row a geo_record input describes, or a refusal that names what is wrong. */
export function geoRow(input, now) {
  if (!ENGINE.test(String(input.engine))) fail('invalid_request', 'engine names the answer engine, e.g. chatgpt, perplexity, gemini.');
  const question = clip(input.question, 300);
  if (!question) fail('invalid_request', 'question is the customer question that was asked.');
  if (typeof input.mentioned !== 'boolean') fail('invalid_request', 'mentioned is true or false: did the answer name the product.');
  if (input.day !== undefined && (!DAY.test(String(input.day)) || Number.isNaN(Date.parse(input.day)))) fail('invalid_request', 'day is YYYY-MM-DD.');
  const cited = Array.isArray(input.cited) ? input.cited.map(u => clip(u, 300)).filter(Boolean).slice(0, 20) : [];
  return { engine: input.engine, question, day: input.day ?? localDay(now), mentioned: input.mentioned, cited,
    excerpt: clip(input.excerpt, 600) || null, note: clip(input.note, 300) || null };
}

/** geo_record {engine, question, mentioned, cited?, excerpt?, note?, day?}. A preflight only validates. */
export async function geo_record(input, { store, now, hook }) {
  const row = geoRow(input, now);
  if (hook === 'tool.preflight') return { ok: true, preview: { engine: row.engine, day: row.day, mentioned: row.mentioned } };
  const keys = [eq('engine', row.engine), eq('question', row.question), eq('day', row.day)];
  const had = await store.one('geo_checks', keys);
  if (!had) { await store.insert('geo_checks', row); return { ok: true, recorded: true, engine: row.engine, day: row.day, mentioned: row.mentioned }; }
  const { engine: _e, question: _q, day: _d, ...rest } = row;
  const same = Object.keys(rest).every(k => JSON.stringify(rest[k] ?? null) === JSON.stringify(had[k] ?? null));
  if (!same) await store.update('geo_checks', keys, rest);
  return { ok: true, recorded: false, replayed: true, ...(same ? {} : { updated: true }), engine: row.engine, day: row.day, mentioned: row.mentioned };
}

/** Whether no GEO check is recorded yet in the month of `now`: what the monthly check still owes. */
export async function geoOwed(store, now) {
  const month = localDay(now).slice(0, 7);
  const rows = await store.query('geo_checks', [], { limit: 500 });
  return !rows.some(r => String(r.day).startsWith(month));
}
