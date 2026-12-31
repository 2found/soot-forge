// What the factory says of a repository, whole each time: its git and release settings, what customers use, what is going out, what
// gathers for the next one, and what went out before. The numbers are the factory's; a version of this plugin is the owner's plan
// and never sets one.
import { answered, asksOf, settingsOf, takeAnswers } from './asks.mjs';
import { eq, fail, inList, isNull, iso, setState, short, textOf, webUrl } from './base.mjs';

const PLACE = 'place:', CHANGES = 60, LINES = 8, PLANNED = ['sent', 'asking', 'stopped', 'landed'];
const BACK = 'Việc này chờ bản sau.';
const code = v => (typeof v === 'string' && /^[a-z_]{1,40}$/.test(v) ? v : null);
const when = v => (Number.isFinite(Date.parse(v)) && Date.parse(v) > 0 ? iso(Date.parse(v)) : null);
const text = (v, max) => (typeof v === 'string' && v.trim() ? short(v, max) : null);
const some = (v, max) => (Array.isArray(v) ? v : []).slice(0, max);

/** One release of the word, or null: every field is checked, for another machine wrote it. */
function releaseOf(r) {
  if (!r || typeof r !== 'object') return null;
  const changes = some(r.changes, CHANGES).map(c => ({ id: text(c?.id, 128), line: text(c?.line, 160) })).filter(c => c.id || c.line);
  return { version: text(r.version, 60), state: code(r.state), at: when(r.at), url: webUrl(r.url), waits: r.waits === true, problem: code(r.problem), due: when(r.due), more: r.more === true, changes };
}
/** The factory's word of one repository. Refused when it names none, or says nothing of it. */
export function placeOf(b) {
  const place = textOf(b.place, 64, 'place'), out = some(b.out, 10).map(releaseOf).filter(r => r?.version && r.at && ['live', 'rolled_back'].includes(r.state));
  const p = { place, repo: text(b.repo, 200), folder: b.folder === true, pr: b.pr === true, settings: settingsOf(b.settings), asks: some(b.asks, 20).map(a => ({ id: text(a?.id, 64), state: code(a?.state), why: code(a?.why) })), live: releaseOf(b.live), going: releaseOf(b.going), next: releaseOf(b.next), out };
  if (!place || !(p.repo || p.live || p.going || p.next || out.length)) fail('invalid_request', 'release');
  return p;
}

const byWork = (items, r) => items.filter(i => r.changes.some(c => c.id && (c.id === i.work || c.id === i.request)));
/** As it is kept for the page: how much is in a release and its first lines, a line of an item by the item's own title. */
function kept({ place, out, asks, ...p }, items, at) {
  const one = r => {
    if (!r) return null;
    const { changes, ...rest } = r, its = byWork(items, r), title = c => its.find(i => c.id && [i.work, i.request].includes(c.id))?.title;
    return { ...rest, count: changes.length, items: its.length, lines: changes.map(c => title(c) ?? c.line).filter(Boolean).slice(0, LINES) };
  };
  return { ...p, live: one(p.live), going: one(p.going), next: one(p.next), at };
}
const theirItems = store => store.query('items', [inList('state', [...PLANNED, 'live'])], { order: 'no', desc: true, limit: 500 });

/** Each repository the factory told of, with what is asked of it here. A word nobody took in yet counts already. */
export async function readPlaces(store) {
  const [states, waiting] = await Promise.all([store.query('state', []), store.query('factory_events', [eq('kind', 'release'), isNull('taken_at')], { limit: 100 })]);
  const places = new Map(states.filter(s => s.key.startsWith(PLACE) && s.value).map(s => [s.key.slice(PLACE.length), { ...s.value, asked: asksOf(states, s.key.slice(PLACE.length)) }]));
  const items = waiting.length ? await theirItems(store) : [];
  for (const e of waiting) {
    try { const p = placeOf(e.body ?? {}); places.set(p.place, { ...kept(p, items, e.at), asked: answered(places.get(p.place)?.asked ?? asksOf(states, p.place), p.asks, e.at) }); } catch { /* the watch says it is a bad row */ }
  }
  return [...places].map(([place, p]) => ({ place, ...p, settings: p.settings ?? {} })).sort((a, b) => a.place.localeCompare(b.place));
}
export const placeNamed = async (store, name) => (await readPlaces(store)).find(p => p.place === name) ?? fail('not_found', 'Xưởng chưa báo gì về kho này.');
/** A repository of this team, written here or told by the factory. */
export const known = async (store, name) => !!await store.one('repos', [eq('place', name)]) || (await readPlaces(store)).some(p => p.place === name);
/** The version customers use, by the factory; null while it told of none. */
export function versionReported(places) {
  const live = places.filter(p => p.live?.version);
  return live.length > 1 ? short(live.map(p => `${p.place} ${p.live.version}`).join(' · '), 120) : live[0]?.live.version ?? null;
}

export async function takeReleases(e, { store, now }) {
  const p = placeOf(e.body), { place, going, next } = p, items = await theirItems(store);
  const set = async (i, s) => { if (Object.keys(s).some(k => (i[k] ?? null) !== s[k])) { await store.update('items', i.id, s); Object.assign(i, s); } };

  for (const r of p.out.toReversed()) { // the oldest first: work that was taken back is out again with a later one
    const its = byWork(items, r), key = `${place}@${r.version}`, had = await store.one('releases', [eq('key', key)]), row = { place, version: r.version, at: r.at, url: r.url, state: r.state, items: its.length ? its.map(i => i.title) : had?.items ?? [] };
    if (!had) await store.insert('releases', { key, ...row });
    else if (['url', 'state'].some(k => (had[k] ?? null) !== row[k]) || had.items?.length !== row.items.length) await store.update('releases', had.id, row);
    for (const i of its) {
      if (r.state === 'live' && ['sent', 'landed'].includes(i.state)) await set(i, { state: 'live', release: r.version, ended_at: r.at, ...(i.note?.endsWith(BACK) ? { note: null } : {}) });
      else if (r.state === 'rolled_back' && i.state === 'live' && i.release === r.version) await set(i, { state: 'landed', release: null, note: `Bản ${r.version} đã bị lùi lại. ${BACK}` });
    }
  }
  for (const r of [next, going]) for (const i of r?.version ? byWork(items, r) : []) if (PLANNED.includes(i.state)) await set(i, { release: r.version });
  await setState(store, PLACE + place, kept(p, items, iso(now)));
  await takeAnswers(store, place, p.asks, iso(now));
}
