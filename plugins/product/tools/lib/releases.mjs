// What the factory says of a repository, whole each time: its git and release settings, what customers use, what is going out, what
// gathers for the next one, and what went out before. The numbers are the factory's; a version of this plugin is the owner's plan
// and never sets one.
import { NONE, allAsks, answered, settingsOf, takeAnswers } from './asks.mjs';
import { eq, fail, inList, isNull, iso, setState, short, textOf, webUrl } from './base.mjs';

const PLACE = 'place:', CHANGES = 60, LINES = 8, PLANNED = ['sent', 'asking', 'stopped', 'landed'];
const BACK = 'Việc này chờ bản sau.';
const PROOF = ['waits', 'open', 'closed', 'in'], CLOSED = 'Pull request của việc này đã bị đóng nên mã không vào. Giao lại nếu vẫn cần, hoặc bỏ.';
const code = v => (typeof v === 'string' && /^[a-z_]{1,40}$/.test(v) ? v : null);
const when = v => (Number.isFinite(Date.parse(v)) && Date.parse(v) > 0 ? iso(Date.parse(v)) : null);
const text = (v, max) => (typeof v === 'string' && v.trim() ? short(v, max) : null);
const some = (v, max) => (Array.isArray(v) ? v : []).slice(0, max);

/** One release of the word, or null: every field is checked, for another machine wrote it. */
function releaseOf(r) {
  if (!r || typeof r !== 'object') return null;
  const changes = some(r.changes, CHANGES).map(c => ({ id: text(c?.id, 128), line: text(c?.line, 160) })).filter(c => c.id || c.line);
  return { version: text(r.version, 60), state: code(r.state), at: when(r.at), url: webUrl(r.url), waits: r.waits === true, asked: r.asked === true, problem: code(r.problem), due: when(r.due), more: r.more === true, changes };
}
/** The factory's word of one repository. Refused when it names none, or says nothing of it. */
export function placeOf(b) {
  const place = textOf(b.place, 64, 'place'), out = some(b.out, 10).map(releaseOf).filter(r => r?.version && r.at && ['live', 'rolled_back'].includes(r.state));
  const p = { place, repo: text(b.repo, 200), folder: b.folder === true, pr: b.pr === true, settings: settingsOf(b.settings), file: ['same', 'waits', 'broken'].includes(b.file) ? b.file : null, asks: asksIn(b), state: code(b.state), why: code(b.why), fetched: when(b.fetched), live: releaseOf(b.live), going: releaseOf(b.going), next: releaseOf(b.next), out };
  if (!place || !(p.repo || p.live || p.going || p.next || out.length)) fail('invalid_request', 'release');
  return p;
}

/** Where the code of each piece of work stands, by git and GitHub: its pull request, or the commit where there is none. */
const worksIn = b => some(b.works, CHANGES).map(w => ({ id: text(w?.id, 128), state: code(w?.state), url: webUrl(w?.url), commit: /^[0-9a-f]{7,40}$/.test(w?.commit) ? w.commit : null })).filter(w => w.id && PROOF.includes(w.state));
/** Finished work whose code is not in yet, and work whose pull request somebody closed. */
export const unmerged = i => !!i.proof?.some(p => ['waits', 'open'].includes(p.state));
export const closed = i => !!i.proof?.some(p => p.state === 'closed');
/** Finished work as it is kept: with its pull request closed it goes back to the owner. */
export const landing = i => (closed(i) ? { state: 'stopped', note: CLOSED } : { state: 'landed' });

const asksIn = b => some(b.asks, 20).map(a => ({ id: text(a?.id, 64), state: code(a?.state), why: code(a?.why) }));
const placesIn = b => some(b.places, 64).filter(p => typeof p === 'string');

const byWork = (items, r) => items.filter(i => r.changes.some(c => c.id && (c.id === i.work || c.id === i.request)));
/** As it is kept for the page: how much is in a release and its first lines, a line of an item by the item's own title. */
function kept({ place, out, asks, ...p }, items, at) {
  const one = r => {
    if (!r) return null;
    const { changes, ...rest } = r, its = byWork(items, r), title = c => its.find(i => c.id && [i.work, i.request].includes(c.id))?.title;
    return { ...rest, count: changes.length, items: its.length, refs: its.map(i => i.ref), lines: changes.map(c => title(c) ?? c.line).filter(Boolean).slice(0, LINES) };
  };
  return { ...p, live: one(p.live), going: one(p.going), next: one(p.next), at };
}
const theirItems = store => store.query('items', [inList('state', [...PLANNED, 'live'])], { order: 'no', desc: true, limit: 500 });

const HEARD = 'heard';
/** What the factory told: its repositories of this team, each with what is asked of it here, when it said last that it listens
 *  (`heard`), and what is asked of any other repository (`askedOf`). A word nobody took in yet counts already. */
export async function readFactory(store) {
  const [states, waiting] = await Promise.all([store.query('state', []), store.query('factory_events', [inList('kind', ['release', 'factory']), isNull('taken_at')], { order: 'at', limit: 100 })]);
  const places = new Map(states.filter(s => s.key.startsWith(PLACE) && s.value).map(s => [s.key.slice(PLACE.length), s.value])), asks = allAsks(states), items = waiting.some(e => e.kind === 'release') ? await theirItems(store) : [];
  let heard = states.find(s => s.key === HEARD)?.value ?? null;
  for (const e of waiting) {
    if (e.kind === 'factory') {
      const list = placesIn(e.body ?? {}), told = asksIn(e.body ?? {});
      heard = e.at;
      for (const name of [...places.keys()]) if (!list.includes(name)) places.delete(name);
      for (const [name, a] of asks) asks.set(name, answered(a, told, e.at));
      continue;
    }
    try { const p = placeOf(e.body ?? {}); places.set(p.place, kept(p, items, e.at)); asks.set(p.place, answered(asks.get(p.place) ?? NONE, p.asks, e.at)); } catch { /* the watch says it is a bad row */ }
  }
  const askedOf = name => asks.get(name) ?? NONE;
  return { heard, askedOf, places: [...places].map(([place, p]) => ({ place, ...p, settings: p.settings ?? {}, asked: askedOf(place) })).sort((a, b) => a.place.localeCompare(b.place)) };
}
export const readPlaces = async store => (await readFactory(store)).places;
/** The factory's word that it listens: which repositories it has now, and what became of what was asked of them. */
export async function takeFactory(e, { store, now }) {
  const list = placesIn(e.body), told = asksIn(e.body), states = await store.query('state', []);
  for (const [name, a] of allAsks(states)) {
    const gone = a.open.find(x => x.do === 'remove' && x.row && told.some(t => t.id === x.id && t.state === 'yes')), row = gone && await store.one('repos', [eq('place', gone.row)]);
    await takeAnswers(store, name, told, iso(now));
    if (row) await store.remove('repos', row.id);
  }
  for (const s of states) if (s.key.startsWith(PLACE) && s.value && !list.includes(s.key.slice(PLACE.length))) await setState(store, s.key, null);
  await setState(store, HEARD, iso(now));
}
export const placeNamed = async (store, name) => (await readPlaces(store)).find(p => p.place === name) ?? fail('not_found', 'Xưởng chưa báo gì về kho này.');
/** A repository of this team, written here or told by the factory. */
export const known = async (store, name) => !!await store.one('repos', [eq('place', name)]) || (await readPlaces(store)).some(p => p.place === name);
/** The version customers use, by the factory; null while it told of none. */
export function versionReported(places) {
  const live = places.filter(p => p.live?.version);
  return live.length > 1 ? short(live.map(p => `${p.place} ${p.live.version}`).join(' · '), 120) : live[0]?.live.version ?? null;
}

/** Where the finished work of a version waits: each release that has some of it, how much else goes out with it, and what can be done now.
 *  `state`: ask (the owner may ask for it), asked, waits (a person's yes), after (another one goes first), blocked, going. */
export function releasesOf(version, items, places) {
  const mine = items.filter(i => i.version === version && i.state === 'landed').map(i => i.ref), out = [];
  for (const p of places) for (const r of [p.going, p.next]) {
    const n = r?.refs?.filter(x => mine.includes(x)).length ?? 0;
    if (!n) continue;
    const asked = p.asked.open.some(a => a.do === 'release'), state = r === p.going ? (r.waits || r.problem ? 'waits' : 'going') : r.waits ? 'waits' : p.going ? 'after' : r.problem ? 'blocked' : asked ? 'asked' : 'ask';
    out.push({ place: p.place, version: r.version, state, problem: r.problem, others: r.count - n + (r.more ? 1 : 0), by_itself: r === p.next && !!p.settings.when && p.settings.when !== 'manual', refused: r === p.next && p.asked.refused?.do === 'release' ? p.asked.refused.why : null });
  }
  return out;
}

/** `over` and `back` gather the versions whose work got out, or was taken back. */
export async function takeReleases(e, { store, now, over, back }) {
  const p = placeOf(e.body), { place, going, next } = p, items = await theirItems(store);
  const set = async (i, s) => { if (Object.keys(s).some(k => (i[k] ?? null) !== s[k])) { await store.update('items', i.id, s); Object.assign(i, s); } };

  for (const w of worksIn(e.body)) for (const i of byWork(items, { changes: [w] })) {
    const { id, ...is } = w, had = i.proof?.find(x => x.place === place);
    if (had && Object.keys(is).every(k => (had[k] ?? null) === is[k])) continue;
    const next = { ...i, proof: [...(i.proof ?? []).filter(x => x.place !== place), { place, ...is }] };
    await set(i, { proof: next.proof, ...(i.state === 'landed' ? landing(next) : i.state === 'stopped' && i.note === CLOSED && !closed(next) ? { state: 'landed', note: null } : {}) });
  }
  for (const r of p.out.toReversed()) { // the oldest first: work that was taken back is out again with a later one
    const its = byWork(items, r), key = `${place}@${r.version}`, had = await store.one('releases', [eq('key', key)]), row = { place, version: r.version, at: r.at, url: r.url, state: r.state, items: its.length ? its.map(i => i.title) : had?.items ?? [] };
    if (!had) await store.insert('releases', { key, ...row });
    else if (['url', 'state'].some(k => (had[k] ?? null) !== row[k]) || had.items?.length !== row.items.length) await store.update('releases', had.id, row);
    for (const i of its) {
      if (r.state === 'live' && ['sent', 'landed'].includes(i.state)) { over.add(i.version); await set(i, { state: 'live', release: r.version, ended_at: r.at, ...(i.note?.endsWith(BACK) ? { note: null } : {}) }); }
      else if (r.state === 'rolled_back' && i.state === 'live' && i.release === r.version) { back.add(i.version); await set(i, { state: 'landed', release: null, note: `Bản ${r.version} đã bị lùi lại. ${BACK}` }); }
    }
  }
  for (const r of [next, going]) for (const i of r?.version ? byWork(items, r) : []) if (PLANNED.includes(i.state)) await set(i, { release: r.version });
  await setState(store, PLACE + place, kept(p, items, iso(now)));
  await takeAnswers(store, place, p.asks, iso(now));
}
