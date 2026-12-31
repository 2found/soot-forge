// The map of how the product runs: the stages of the business, the flows in each, and who does every step, in the
// owner's words. A Soot writes it (flow_save) from what it can read; the Cách vận hành page draws it and lays the
// team's live repeats over it. One row per team, compare-and-set on `revision`; every save keeps the one before.
import { eq, fail, callerOf, iso, runes } from './base.mjs';
import { refusePersonal } from './business.mjs';

export const START = ['clock', 'customer', 'person', 'team', 'change'];
export const WHO = ['soot', 'person', 'team', 'service', 'customer'];
export const LIMITS = Object.freeze({ stages: [2, 8], flows: 24, steps: [1, 8], where: 6, repeats: 12, history: 20 });
const ID = /^[a-z0-9][a-z0-9-]{0,39}$/, TASK = /^[A-Za-z0-9_-]{1,64}$/;

const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const bad = (at, why) => fail('invalid_request', `${at}: ${why}`);

/** Exactly the fields of `spec`, each checked; an unknown field is refused so a typo never vanishes quietly. */
function shape(value, at, spec) {
  if (!isObject(value)) bad(at, 'must be an object');
  for (const k of Object.keys(value)) if (!Object.hasOwn(spec, k)) bad(`${at}.${k}`, `unknown field; use ${Object.keys(spec).join(', ')}`);
  const out = {};
  for (const [k, check] of Object.entries(spec)) { const v = check(value[k], `${at}.${k}`); if (v !== undefined) out[k] = v; }
  return out;
}
const text = (max, required = false) => (v, at) => {
  const s = v === undefined || v === null ? '' : typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : bad(at, 'must be text');
  if (!s) return required ? bad(at, 'is required') : undefined;
  return runes(s) > max ? bad(at, `is ${runes(s)} characters, at most ${max}: say it shorter`) : s;
};
const id = (v, at) => (typeof v === 'string' && ID.test(v) ? v : bad(at, 'is a short id: a-z, 0-9 and -'));
const oneOf = list => (v, at) => (list.includes(v) ? v : bad(at, `is one of ${list.join(', ')}`));
const list = (max, item, min = 0) => (v, at) => {
  if (v === undefined || v === null) return min ? bad(at, `needs at least ${min}`) : undefined;
  if (!Array.isArray(v)) bad(at, 'must be a list');
  if (v.length > max || v.length < min) bad(at, `has ${v.length} items; ${min ? `${min} to ` : 'at most '}${max}`);
  return v.length ? v.map((x, i) => item(x, `${at}[${i}]`)) : undefined;
};
const task = (v, at) => (typeof v === 'string' && TASK.test(v) ? v : bad(at, 'is the id of a recurring task'));
const object = spec => (v, at) => shape(v, at, spec);

const stage = object({ id, name: text(28, true), about: text(90) });
const who = (v, at) => {
  const w = shape(v, at, { kind: oneOf(WHO), id: text(80), name: text(40) });
  if (w.kind === 'soot' && !w.id) bad(`${at}.id`, 'is required for a Soot: its id draws its face');
  if (w.kind !== 'person' && !w.name) bad(`${at}.name`, 'is required');
  return w;
};
const step = object({ who, do: text(90, true), uses: text(120), gives: text(120), when: text(80), repeats: list(LIMITS.repeats, task) });
const flow = object({
  id, stage: id, name: text(60, true), why: text(160),
  start: object({ kind: oneOf(START), text: text(80, true), repeats: list(LIMITS.repeats, task) }),
  steps: list(LIMITS.steps[1], step, LIMITS.steps[0]),
  end: object({ text: text(110, true), where: list(LIMITS.where, text(40, true)) }),
  money: text(120), gap: text(200), next: list(4, id),
});
const HEAD = { title: text(80, true), summary: text(240), stages: list(LIMITS.stages[1], stage, LIMITS.stages[0]), loop: text(120) };

const unique = (items, at) => { const seen = new Set(); for (const x of items) { if (seen.has(x.id)) bad(at, `${x.id} is there twice`); seen.add(x.id); } return seen; };

/** A whole map, its references included: a flow stands in a stage that exists, and leads to flows that exist. */
export function checkMap(map) {
  const stages = unique(map.stages, 'stages'), flows = unique(map.flows, 'flows');
  if (!map.flows.length) bad('flows', 'needs at least one');
  if (map.flows.length > LIMITS.flows) bad('flows', `has ${map.flows.length}; at most ${LIMITS.flows}. Join flows that start and end the same way`);
  for (const f of map.flows) {
    if (!stages.has(f.stage)) bad(`flow ${f.id}.stage`, `no stage ${f.stage}; stages are ${[...stages].join(', ')}`);
    for (const next of f.next ?? []) if (next === f.id || !flows.has(next)) bad(`flow ${f.id}.next`, `no other flow ${next}`);
  }
  return map;
}

const load = store => store.one('flow_map', []);
const recordOf = row => (row ? { revision: row.revision, at: row.at, by: row.by, map: row.map } : { revision: 0, at: null, by: null, map: null });

async function write(deps, map, { expect, by }) {
  const current = await load(deps.store), at = iso(deps.now);
  if (expect !== undefined && Number(expect) !== (current?.revision ?? 0)) fail('stale', 'The map changed since it was read; read it again with flow_get.');
  if (!current) {
    // `revision` is unique, so of two first saves at once the second is refused: a team has one map.
    try { await deps.store.insert('flow_map', { map, revision: 1, by, at }); } catch (e) { if (e.code === 'conflict') fail('stale', 'The map was just made by another call; read it again.'); throw e; }
    return { map, revision: 1, by, at };
  }
  const row = { map, revision: current.revision + 1, by, at };
  if (!await deps.store.update('flow_map', [eq('revision', current.revision)], row)) fail('stale', 'The map changed since it was read; read it again.');
  await deps.store.insert('flow_history', { revision: current.revision, map: current.map, by: current.by, at: current.at });
  const old = await deps.store.query('flow_history', [], { order: 'revision', desc: true });
  for (const h of old.slice(LIMITS.history)) await deps.store.remove('flow_history', h.id);
  return row;
}

async function past(deps, revision) {
  if (!Number.isInteger(revision) || revision < 1) fail('invalid_request', 'restore is a revision number.');
  const row = await deps.store.one('flow_history', [eq('revision', revision)]);
  return row?.map ?? fail('not_found', `There is no saved revision ${revision}.`);
}

/** Merge what the call names into the map that is there: the head's fields, flows by id, flows taken away. */
export function merge(current, input) {
  const head = {};
  for (const [k, check] of Object.entries(HEAD)) {
    if (input[k] !== undefined) { const v = check(input[k], k); if (v !== undefined) head[k] = v; } else if (current?.[k] !== undefined) head[k] = current[k];
  }
  if (!head.title || !head.stages) fail('invalid_request', 'A first save needs title, stages and flows.');
  const gone = new Set(input.remove ?? []), given = (input.flows ?? []).map((f, i) => flow(f, `flows[${i}]`)), flows = [...(current?.flows ?? [])];
  unique(given, 'flows');
  for (const f of given) { const i = flows.findIndex(x => x.id === f.id); if (i < 0) flows.push(f); else flows[i] = f; }
  for (const r of gone) if (!flows.some(f => f.id === r)) fail('not_found', `There is no flow ${r}.`);
  const kept = flows.filter(f => !gone.has(f.id)), there = new Set(kept.map(f => f.id));
  // Taking a flow away takes the arrows to it away too.
  for (const f of kept) if (f.next?.some(x => gone.has(x))) { const next = f.next.filter(x => there.has(x)); if (next.length) f.next = next; else delete f.next; }
  const order = new Map(head.stages.map((s, i) => [s.id, i]));
  kept.sort((a, b) => (order.get(a.stage) ?? 99) - (order.get(b.stage) ?? 99));
  return checkMap({ ...head, flows: kept });
}

export async function flow_get(input, deps) { const row = await load(deps.store); return { exists: !!row, ...recordOf(row) }; }

export async function flow_save(input, deps) {
  const { by } = callerOf(deps.ctx), current = await load(deps.store);
  const map = input.restore !== undefined ? await past(deps, input.restore) : merge(structuredClone(current?.map ?? null), input);
  // Only the words are read for personal data: the id of a task may hold a long run of digits.
  refusePersonal({ map: JSON.parse(JSON.stringify(map, (k, v) => (k === 'repeats' || k === 'id' ? undefined : v))) });
  const row = await write(deps, map, { expect: input.expect_revision, by });
  const people = map.flows.filter(f => f.steps.some(s => s.who.kind === 'person')).length;
  return { saved: true, revision: row.revision, stages: map.stages.length, flows: map.flows.length, flows_with_a_person: people, gaps: map.flows.filter(f => f.gap).length, page: 'soot://miniapp/flow' };
}

export async function flow_view(input, deps) {
  const row = await load(deps.store);
  const history = (await deps.store.query('flow_history', [], { order: 'revision', desc: true, limit: LIMITS.history })).map(h => ({ revision: h.revision, at: h.at, by: h.by, flows: h.map?.flows?.length ?? 0 }));
  return { exists: !!row, can_act: callerOf(deps.ctx).onPage, ...recordOf(row), history };
}

export async function flow_action(input, deps) {
  if (!callerOf(deps.ctx).onPage) fail('forbidden', 'Only the person, on the Cách vận hành page, acts here.');
  if (input.op !== 'restore') fail('invalid_request', 'op is restore.');
  const row = await write(deps, await past(deps, input.revision), { expect: input.expect_revision, by: 'person' });
  return { saved: true, ...recordOf(row) };
}
