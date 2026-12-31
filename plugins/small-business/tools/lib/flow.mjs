// How the team's product runs, as rows that read like a sentence: when something happens, the team does this, the owner
// decides that, and this comes of it. A Soot writes the rows (flow_save); the Cách vận hành page shows them with what
// runs now. One table row per team, compare-and-set on `revision`; every save keeps the one before.
import { eq, fail, callerOf, iso, runes } from './base.mjs';
import { refusePersonal } from './business.mjs';

export const WHEN = ['clock', 'customer', 'person', 'team', 'change'];
export const WHO = ['soot', 'person', 'team', 'service', 'customer'];
// What a flow reaches that the page cannot count by itself.
export const PLACE = ['memory', 'knowledge', 'data', 'files', 'task', 'team', 'web', 'browser', 'code', 'customer', 'feedback', 'product', 'connection'];
export const HOW = ['read', 'write', 'use', 'send', 'money'];
export const LIMITS = Object.freeze({ flows: 24, by: 4, steps: 8, repeats: 16, touches: 6, more: 4, history: 20 });
const ID = /^[a-z0-9][a-z0-9-]{0,39}$/, TASK = /^[A-Za-z0-9_-]{1,64}$/, SCREEN = /^ui\/[a-z][a-z0-9-]{1,47}$/;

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
const word = (pattern, what, required = true) => (v, at) => (v === undefined && !required ? undefined : typeof v === 'string' && pattern.test(v) ? v : bad(at, what));
const id = word(ID, 'is a short id: a-z, 0-9 and -');
const oneOf = list => (v, at) => (list.includes(v) ? v : bad(at, `is one of ${list.join(', ')}`));
const list = (max, item) => (v, at) => {
  if (v === undefined || v === null) return undefined;
  if (!Array.isArray(v)) bad(at, 'must be a list');
  if (v.length > max) bad(at, `has ${v.length} items; at most ${max}`);
  return v.length ? v.map((x, i) => item(x, `${at}[${i}]`)) : undefined;
};
const object = spec => (v, at) => (v === undefined || v === null ? undefined : shape(v, at, spec));
const required = check => (v, at) => check(v, at) ?? bad(at, 'is required');

const who = (v, at) => {
  const w = shape(v, at, { kind: oneOf(WHO), id: text(80), name: text(40) });
  if (w.kind === 'soot' && !w.id) bad(`${at}.id`, 'is required for a Soot: its id draws its face');
  if (w.kind !== 'person' && !w.name) bad(`${at}.name`, 'is required');
  return w;
};
const touch = (v, at) => {
  const t = shape(v, at, { place: oneOf(PLACE), how: oneOf(HOW), name: text(40) });
  return !t.name && ['product', 'connection'].includes(t.place) ? bad(`${at}.name`, 'is required: which one') : t;
};
const FLOW = {
  id, name: text(60, true), group: text(28),
  when: required(object({ kind: oneOf(WHEN), text: text(80, true) })), does: text(120, true), you: text(90), result: text(100, true),
  by: required(list(LIMITS.by, who)), steps: list(LIMITS.steps, object({ who, do: text(90, true) })),
  repeats: list(LIMITS.repeats, word(TASK, 'is the id of a recurring task')), touches: list(LIMITS.touches, touch), gap: text(200),
  more: list(LIMITS.more, object({ label: text(24, true), text: text(140, true) })), screen: word(SCREEN, 'is a mini app of the team: ui/<id>', false),
};
const HEAD = { title: text(80, true), summary: text(240), product: object({ name: text(40, true), plugins: list(8, word(ID, 'is the id of a plugin')) }) };

/** A whole map: every row once, at least one, no more than a person reads. */
export function checkMap(map) {
  const seen = new Set();
  for (const f of map.flows) { if (seen.has(f.id)) bad('flows', `${f.id} is there twice`); seen.add(f.id); }
  if (!map.flows.length) bad('flows', 'needs at least one');
  if (map.flows.length > LIMITS.flows) bad('flows', `has ${map.flows.length}; at most ${LIMITS.flows}. Join rows that start and end the same way`);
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

/** Merge what the call names into the map that is there: the head's fields, rows by id, rows taken away, their order. */
export function merge(current, input) {
  const head = {};
  for (const [k, check] of Object.entries(HEAD)) {
    if (input[k] !== undefined) { const v = check(input[k], k); if (v !== undefined) head[k] = v; } else if (current?.[k] !== undefined) head[k] = current[k];
  }
  if (!head.title) fail('invalid_request', 'A first save needs title and flows.');
  const gone = new Set(input.remove ?? []), given = (input.flows ?? []).map((f, i) => shape(f, `flows[${i}]`, FLOW)), flows = [...(current?.flows ?? [])];
  checkMap({ flows: given.length ? given : [{}] });
  for (const f of given) { const i = flows.findIndex(x => x.id === f.id); if (i < 0) flows.push(f); else flows[i] = f; }
  for (const r of gone) if (!flows.some(f => f.id === r)) fail('not_found', `There is no flow ${r}.`);
  // Rows of one group stand together, groups in the order they first came.
  const groups = new Map(); for (const f of flows) if (!gone.has(f.id)) groups.set(f.group ?? '', [...(groups.get(f.group ?? '') ?? []), f]);
  return checkMap({ ...head, flows: [...groups.values()].flat() });
}

export async function flow_get(input, deps) { const row = await load(deps.store); return { exists: !!row, ...recordOf(row) }; }

export async function flow_save(input, deps) {
  const { by } = callerOf(deps.ctx), current = await load(deps.store);
  const map = input.restore !== undefined ? await past(deps, input.restore) : merge(structuredClone(current?.map ?? null), input);
  // Only the words are read for personal data: the id of a task may hold a long run of digits.
  refusePersonal({ map: JSON.parse(JSON.stringify(map, (k, v) => (['repeats', 'id', 'plugins'].includes(k) ? undefined : v))) });
  const row = await write(deps, map, { expect: input.expect_revision, by });
  return { saved: true, revision: row.revision, flows: map.flows.length, owner_decides: map.flows.filter(f => f.you).length, gaps: map.flows.filter(f => f.gap).length, page: 'soot://miniapp/flow' };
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
