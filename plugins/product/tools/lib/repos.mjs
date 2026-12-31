// The repositories the factory works in: the owner asks here to connect one, make a new one, let one go or fetch it again. The wish
// goes into the brief like the others (asks.mjs); connecting and letting go take a person's yes in Cần bạn on the factory's machine.
import { ask, withdraw } from './asks.mjs';
import { eq, fail, inList, textOf } from './base.mjs';
import { GIT, matched, refreshBrief, repoOf, saveRepo } from './brief.mjs';
import { placeNamed, readPlaces } from './releases.mjs';

const OPEN = ['idea', 'planned', 'sent', 'asking', 'stopped', 'landed'];
const slug = s => s.split(/[/:\\]/).filter(Boolean).at(-1)?.replace(/\.git$/i, '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^[-_]+|[-_]+$/g, '').slice(0, 48) || null;
const same = (a, b) => a.replace(/(\.git)?\/?$/i, '').toLowerCase() === b.replace(/(\.git)?\/?$/i, '').toLowerCase();

/** The record of `source`, written when it is not there: an address, a folder of the factory's machine, or (`fresh`) only a name. */
async function recordOf(deps, { source, fresh }) {
  const said = textOf(source, 300, 'Kho mã') ?? fail('invalid_request', fresh ? 'Đặt tên kho trước đã.' : 'Ghi địa chỉ kho hoặc thư mục trước đã.'), rows = await deps.store.query('repos', []);
  if (!fresh && !GIT.test(said) && !/^(\/|~\/)/.test(said)) fail('invalid_request', 'Địa chỉ kho có dạng https://… hoặc git@…:…, còn thư mục bắt đầu bằng / hoặc ~/.');
  const had = !fresh && rows.find(r => [r.remote, r.folder].some(x => x && same(x, said)));
  if (had) return had;
  const name = slug(said) ?? fail('invalid_request', 'Tên kho cần có chữ hoặc số.');
  let place = name;
  if (fresh && rows.some(r => r.place === name)) fail('invalid_request', 'Đã có kho mang tên này.');
  for (let n = 2; rows.some(r => r.place === place); n++) place = `${name}-${n}`;
  const row = repoOf({ place, ...(fresh ? {} : GIT.test(said) ? { remote: said } : { folder: said }) });
  await saveRepo(deps, row);
  return row;
}
/** Have the factory work in a repository: one written here (`place`), or `source`, which is written first. */
export async function connect(deps, p) {
  const row = p.place ? await deps.store.one('repos', [eq('place', String(p.place))]) ?? fail('not_found', 'Không còn thấy kho mã này.') : await recordOf(deps, p);
  if (matched(await deps.store.query('repos', []), await readPlaces(deps.store)).has(row.place)) return { place: row.place, asked: false };
  await ask(deps, row.place, 'connect', { source: row.remote ?? row.folder ?? '' });
  return { place: row.place, asked: true };
}

async function letGo(deps, p) {
  const { store } = deps, row = [...matched(await store.query('repos', []), await readPlaces(store))].find(([, x]) => x.place === p.place)?.[0];
  if ((await store.query('items', [inList('repo', [p.place, ...(row ? [row] : [])]), inList('state', OPEN)], { limit: 1 })).length) fail('open_items', 'Còn việc chưa xong ở kho này. Bỏ hoặc chuyển việc đó trước.');
  await ask(deps, p.place, 'remove', row ? { row } : {});
}
const ASKS = { remove: letGo, pull: (deps, p) => ask(deps, p.place, 'pull') };
export const REPO_OPS = {
  async repo_connect(p, d) { const out = await connect(d, p); await refreshBrief(d); return out; },
  async repo_ask(p, d) { const run = Object.hasOwn(ASKS, p.what) ? ASKS[p.what] : fail('invalid_request', 'Không có nút này.'); await run(d, await placeNamed(d.store, p.place)); await refreshBrief(d); return {}; },
  async ask_withdraw(p, d) { if (!['release', 'settings', 'connect', 'remove', 'pull'].includes(p.what)) fail('invalid_request', 'Không có gì để rút lại.'); await withdraw(d, String(p.place ?? ''), p.what); await refreshBrief(d); return {}; },
};
