// product_view: the page as one model. product_get: the same for a Soot, short. Both only read this plugin's tables.
import { getState, inList, onPage, short } from './base.mjs';
import { ENDED, ready } from './items.mjs';
import { matched, missingOf, readBrief, readOffer } from './brief.mjs';
import { factoryTeam } from './factory.mjs';
import { readFactory, releasesOf } from './releases.mjs';
import { setupOf } from './setup.mjs';

/** The watch runs every 10 minutes; past this it is off, or was never allowed. */
const WATCH = 40 * 60_000;
const pick = (o, keys) => Object.fromEntries(keys.map(k => [k, o[k] ?? null]));
const REPO = ['place', 'remote', 'folder', 'machine', 'about', 'base', 'production', 'checks', 'deploy_how', 'deploy_steps', 'environments', 'rollback', 'needs'];

async function load(store) {
  const [open, over, versions, repos, releases, brief, offer, factory, told, watched] = await Promise.all([
    store.query('items', [inList('state', ['idea', 'planned', 'sent', 'asking', 'stopped', 'landed'])], { order: 'no', limit: 300 }), store.query('items', [inList('state', ENDED)], { order: 'no', desc: true, limit: 200 }),
    store.query('versions', [], { order: 'no', desc: true, limit: 60 }), store.query('repos', [], { order: 'place' }), store.query('releases', [], { order: 'at', desc: true, limit: 60 }), readBrief(store), readOffer(store), getState(store, 'factory'), readFactory(store), getState(store, 'watched')]);
  return { items: [...open, ...over], versions, repos, releases, brief, offer, factory, places: told.places, heard: told.heard, askedOf: told.askedOf, watched };
}

/** What the factory says of one repository, with its last releases; null: it does not know it. */
const told = (d, p) => p && { ...p, releases: d.releases.filter(x => x.place === p.place).slice(0, 8).map(x => pick(x, ['version', 'at', 'url', 'items', 'state'])) };

export async function product_view(_input, { store, env, ctx, now }) {
  const d = await load(store), theirs = matched(d.repos, d.places), watching = !!d.watched && now - Date.parse(d.watched) < WATCH, open = d.versions.filter(v => v.state !== 'out').sort((a, b) => (b.state === 'active') - (a.state === 'active') || a.no - b.no);
  return {
    can_act: onPage(ctx), team: env.SOOT_TEAM ?? null, product: { ...pick(d.brief ?? {}, ['product', 'about', 'version_now', 'version_rule']), name: d.brief?.product ?? env.SOOT_TEAM ?? 'Sản phẩm' },
    factory: { team: factoryTeam(env), ...(d.factory ?? { ok: null }) }, missing: missingOf(d.brief, d.repos, d.places), offer: d.offer, watching, setup: setupOf({ env, factory: d.factory, watching, heard: d.heard }),
    current: open[0]?.ref ?? null, versions: [...open, ...d.versions.filter(v => v.state === 'out')].map(v => ({ id: v.ref, ...pick(v, ['name', 'goal', 'state', 'target', 'out_at', 'number']), ...(v.state === 'out' ? { ready: false, releases: [] } : { ready: ready(d.items.filter(i => i.version === v.ref)), releases: releasesOf(v.ref, d.items, d.places) }) })),
    items: d.items.map(i => ({ ...pick(i, ['ref', 'kind', 'title', 'state', 'version', 'source', 'repo', 'work', 'note', 'detail', 'done_when', 'release', 'proof']) })),
    repos: [...d.repos.map(r => ({ ...pick(r, REPO), written: true, factory: told(d, theirs.get(r.place)) ?? null, asked: d.askedOf(r.place) })), ...d.places.filter(p => ![...theirs.values()].includes(p)).map(p => ({ ...pick({ place: p.place }, REPO), written: false, factory: told(d, p) }))],
  };
}

export async function product_get(_input, { store, env }) {
  const d = await load(store), name = Object.fromEntries(d.versions.map(v => [v.ref, v.name]));
  return {
    product: d.brief?.product ?? env.SOOT_TEAM ?? null, about: d.brief?.about ?? null, version_now: d.brief?.version_now ?? null, version_rule: d.brief?.version_rule ?? null,
    versions: d.versions.filter(v => v.state !== 'out').map(v => pick(v, ['ref', 'name', 'goal', 'target', 'state'])), repos: d.repos.map(r => pick(r, REPO)), missing: missingOf(d.brief, d.repos, d.places), offer_waits: !!d.offer,
    releases: d.places.map(p => ({ place: p.place, settings: p.settings, ...(p.asked.open.length ? { owner_asked: p.asked.open.map(a => pick(a, ['do', 'set'])) } : {}), live: p.live?.version ?? null, going: p.going && pick(p.going, ['version', 'state', 'waits', 'problem']), next: p.next && pick(p.next, ['version', 'count', 'waits', 'problem', 'due']) })),
    items: d.items.filter(i => !ENDED.includes(i.state)).map(i => ({ ref: i.ref, kind: i.kind, title: i.title, state: i.state, version: name[i.version] ?? null, ...(i.release ? { release: i.release } : {}), ...(i.proof ? { code: i.proof } : {}), ...(i.note ? { note: short(i.note, 200) } : {}) })),
    recent: d.items.filter(i => ['live', 'done'].includes(i.state)).slice(0, 10).map(i => i.title),
  };
}
