// The product's card for the factory: what it is, its versions, where the code is and how it goes out. One row, `brief`, made again after every
// change; a team opens it to its factory with a share, so a request typed there needs no second telling. Words of the team,
// never an order: the factory connects a repository, releases and changes settings (`asks`) only with a person's yes.
import { briefAsks } from './asks.mjs';
import { readPlaces, versionReported } from './releases.mjs';
import { eq, fail, inList, iso, setState, getState, textOf, webUrl } from './base.mjs';

export const HOW = ['factory', 'ci', 'person', 'none'];
const PLACE = /^[a-z0-9][a-z0-9._-]{0,63}$/, MAX_REPOS = 20;
export const GIT = /^(https:\/\/[^\s@]+|ssh:\/\/[^\s:@]+@[^\s]+|[\w.-]+@[\w.-]+:[^\s]+)$/;
const list = (v, max, name) => { if (v === undefined || v === null) return []; if (!Array.isArray(v) || v.length > max) fail('invalid_request', `${name} là danh sách tối đa ${max} dòng.`); return v; };

/** A repository or a folder as it is kept; refuses what the factory could not use and what must not be written down. */
export function repoOf(r) {
  if (!r || typeof r !== 'object' || !PLACE.test(r.place ?? '')) fail('invalid_request', 'Tên kho chỉ gồm chữ thường không dấu, số, dấu gạch và dấu chấm.');
  const remote = textOf(r.remote, 300, 'Địa chỉ kho'), folder = textOf(r.folder, 300, 'Thư mục'), how = r.deploy_how || null, machine = textOf(r.machine, 64, 'Máy')?.replace(/^@/, '') ?? null;
  if (remote && !GIT.test(remote)) fail('invalid_request', 'Địa chỉ kho phải có dạng https://… hoặc git@…:…');
  if (machine && !/^[a-z0-9][a-z0-9_-]{0,62}$/.test(machine)) fail('invalid_request', 'Tên máy là tên trong danh sách máy của Soot, ví dụ mac.');
  if (how && !HOW.includes(how)) fail('invalid_request', 'Cách triển khai không có trong danh sách.');
  const environments = list(r.environments, 6, 'Môi trường').map(e => {
    const url = textOf(e?.url, 300, 'Địa chỉ trang');
    if (url && !webUrl(url)) fail('invalid_request', 'Địa chỉ trang phải bắt đầu bằng https://');
    return { id: textOf(e?.id, 40, 'Tên môi trường') ?? 'production', branch: textOf(e?.branch, 100, 'Nhánh'), url };
  }).filter(e => e.branch || e.url);
  return {
    place: r.place, remote, folder, machine, about: textOf(r.about, 200, 'Có gì trong kho'), base: textOf(r.base, 100, 'Nhánh làm việc'), production: textOf(r.production, 100, 'Nhánh chạy thật'),
    checks: list(r.checks, 10, 'Lệnh kiểm tra').map(c => textOf(c, 300, 'Lệnh kiểm tra')).filter(Boolean), deploy_how: how, deploy_steps: textOf(r.deploy_steps, 2000, 'Các bước triển khai'), environments,
    rollback: textOf(r.rollback, 500, 'Cách quay lại'), needs: textOf(r.needs, 500, 'Khóa cần có'),
  };
}
export function profileOf(p) {
  return { product: textOf(p?.product, 80, 'Tên sản phẩm'), about: textOf(p?.about, 300, 'Sản phẩm là gì'), version_now: textOf(p?.version_now, 40, 'Bản đang chạy'), version_rule: textOf(p?.version_rule, 200, 'Cách đánh số') };
}

const slug = remote => /[/:]([^/:]+\/[^/:]+?)(?:\.git)?\/?$/.exec(remote ?? '')?.[1].toLowerCase() ?? null, last = path => path?.split('/').filter(Boolean).at(-1) ?? null;
/** What the factory calls each repository written here: by its name, else by its address. Each of the factory's is met once. */
export function matched(repos, places) {
  const out = new Map(), free = new Set(places), meet = same => { for (const r of repos) { const p = !out.has(r.place) && [...free].find(x => same(r, x)); if (p) { out.set(r.place, p); free.delete(p); } } };
  meet((r, p) => r.place === p.place);
  meet((r, p) => !!p.repo && (p.repo.includes('/') ? slug(r.remote) === p.repo.toLowerCase() : last(r.folder) === p.repo));
  return out;
}

const KEY = [eq('key', 'brief')];
export const readBrief = store => store.one('brief', KEY);
/** What the factory would still have to ask before it can build and release. */
export function missingOf(brief, repos, places = []) {
  const out = [], theirs = matched(repos, places);
  if (!repos.length && !places.length) out.push('repos');
  if (repos.some(r => !r.remote && !r.folder && !theirs.has(r.place))) out.push('source');
  if (repos.some(r => !r.deploy_how && !theirs.get(r.place)?.settings.flow)) out.push('deploy');
  if (!brief?.version_now) out.push('version');
  return out;
}
const served = (r, p) => ({ id: r.place, kind: r.remote ? 'git' : 'folder', remote: r.remote, folder: r.folder, machine: r.machine, about: r.about, base: p?.settings.base ?? r.base, production: p?.settings.production ?? r.production, check: r.checks ?? [],
  deploy: { how: r.deploy_how ?? 'unknown', steps: r.deploy_steps, environments: r.environments ?? [], rollback: r.rollback, needs: r.needs } });

/** Write the card again from the tables, with `set` laid over what the owner typed about the product. */
export async function refreshBrief({ store, now, env }, set = {}) {
  const had = await readBrief(store), places = await readPlaces(store), repos = await store.query('repos', [], { order: 'place' }), next = (await store.query('versions', [inList('state', ['active', 'planned'])], { order: 'no' })).sort((a, b) => (b.state === 'active') - (a.state === 'active'))[0];
  const typed = { product: had?.product ?? env.SOOT_TEAM ?? null, about: had?.about ?? null, version_now: had?.version_now ?? null, version_rule: had?.version_rule ?? null, ...set }, reported = versionReported(places), theirs = matched(repos, places);
  if (reported) typed.version_now = reported; // the factory knows; what was typed is older
  const row = { form: 1, ...typed, version_next: next?.name ?? null, version_goal: next?.goal ?? null, repos: repos.map(r => served(r, theirs.get(r.place))), missing: missingOf(typed, repos, places), asks: briefAsks(await store.query('state', [])), at: iso(now) };
  if (had) await store.update('brief', had.id, row); else await store.insert('brief', { key: 'brief', ...row });
  return row;
}

export async function saveRepo(deps, input) {
  const row = repoOf(input), { store } = deps, had = await store.one('repos', [eq('place', row.place)]);
  if (had) await store.update('repos', had.id, row);
  else { if ((await store.query('repos', [])).length >= MAX_REPOS) fail('invalid_request', `Tối đa ${MAX_REPOS} kho.`); await store.insert('repos', row); }
  await refreshBrief(deps);
}

// ---------- what somebody else filled in: the assistant, or the factory from its own chat ----------
const OFFER = 'offer';
/** Kept until the owner presses Nhận on the page; a newer one takes the place of the last. */
export async function offer({ store, now }, { profile, repos }, from) {
  const clean = { profile: Object.fromEntries(Object.entries(profileOf(profile)).filter(([, v]) => v)), repos: list(repos, MAX_REPOS, 'Kho mã').map(repoOf), from, at: iso(now) };
  if (!clean.repos.length && !Object.keys(clean.profile).length) fail('invalid_request', 'Không có thông tin nào để ghi.');
  await setState(store, OFFER, clean);
  return clean;
}
export const readOffer = store => getState(store, OFFER);
export const dropOffer = store => setState(store, OFFER, null);
/** Laid over what is there: a field nobody said is kept as it was. */
export async function takeOffer(deps) {
  const o = await readOffer(deps.store) ?? fail('stale', 'Thông tin này đã được xử lý rồi.');
  for (const r of o.repos) {
    const had = await deps.store.one('repos', [eq('place', r.place)]) ?? {}, said = Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null && !(Array.isArray(v) && !v.length)));
    await saveRepo(deps, { ...had, ...said });
  }
  await refreshBrief(deps, o.profile);
  await dropOffer(deps.store);
}
