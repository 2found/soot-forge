// What the owner asks of a repository on the page: the next release now, other git and release settings, or (repos.mjs) to work in it at all. The wish goes into the
// brief, which the factory reads by itself; there it becomes a card in Cần bạn, and only a person's yes to that card does it.
import { fail, getState, iso, setState } from './base.mjs';

const ASK = 'ask:', BRANCH = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/, TAG = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,31}$/;
const oneOf = (...of) => v => of.includes(v), named = re => v => re.test(v) && !v.includes('..') && !/(\/|\.lock)$/.test(v);
export const TWO_BRANCHES = ['develop', 'staging'];
/** The settings there are, in the words the factory uses; the factory checks them again. */
const FIELDS = {
  flow: oneOf('trunk', 'develop', 'staging', 'review'), base: named(BRANCH), production: named(BRANCH), merge: oneOf('auto', 'ask'), approve: oneOf('auto', 'review', 'ask'), by: oneOf('ci', 'local'),
  when: oneOf('each', 'daily', 'weekly', 'manual'), on: oneOf('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'), at: v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v), version: oneOf('semver', 'date'), tag: named(TAG),
  check: v => v.length <= 2000 && v.split('\n').every(l => l.length <= 300),
};
const OF_RELEASES = ['approve', 'by', 'when', 'on', 'at', 'version', 'tag'];
/** Settings as the factory told them: what is not understood is left out. */
export const settingsOf = s => Object.fromEntries(Object.entries(FIELDS).filter(([k, ok]) => typeof s?.[k] === 'string' && ok(s[k])).map(([k]) => [k, s[k]]));

/** Of one repository: what is asked (`open`, at most one of each kind) and what the factory could not do (`refused`). */
export const NONE = { open: [], refused: null };
export const asksOf = (states, place) => states.find(s => s.key === ASK + place)?.value ?? NONE;
const read = async (store, place) => await getState(store, ASK + place) ?? NONE;
const write = (store, place, value) => setState(store, ASK + place, value.open.length || value.refused ? value : null);

/** The asks as the brief carries them. */
export const briefAsks = states => states.filter(s => s.key.startsWith(ASK) && s.value).flatMap(s => s.value.open.map(({ id, do: what, set, source }) => ({ id, place: what === 'connect' ? s.key.slice(ASK.length).replaceAll('.', '-') : s.key.slice(ASK.length), do: what, ...(set ? { set } : {}), ...(source ? { source } : {}) })));
/** Every repository something is asked of, by name. */
export const allAsks = states => new Map(states.filter(s => s.key.startsWith(ASK) && s.value).map(s => [s.key.slice(ASK.length), s.value]));

/** `asks` after the factory's word: a release that has its card is followed as that release, anything else is asked until answered. */
export function answered(asks, told, at) {
  const open = [];
  let { refused } = asks;
  for (const a of asks.open) {
    const t = told.find(x => x.id === a.id);
    if (!t) open.push(a);
    else if (t.state === 'waits' && a.do !== 'release') open.push({ ...a, waits: true });
    else if (t.state === 'refused') refused = { do: a.do, why: t.why, at };
  }
  return { open, refused };
}
export async function takeAnswers(store, place, told, at) {
  const had = await read(store, place), now = answered(had, told, at);
  if (JSON.stringify(had) !== JSON.stringify(now)) await write(store, place, now);
}

/** `more`: what the wish says besides its kind (set, source), and what only this page needs of it (row). */
export async function ask({ store, now }, place, what, more = {}) {
  const had = await read(store, place);
  await write(store, place, { open: [...had.open.filter(a => a.do !== what && !(what === 'release' && a.do === 'withdraw')), { id: `${what}-${now.toString(36)}`, do: what, ...more, at: iso(now) }], refused: null });
}
/** Taken back. A release may have its card by now, and is followed as that release then: the factory is told to drop it. */
export async function withdraw({ store, now }, place, what) {
  const had = await read(store, place), mine = a => a.do === what || (what === 'release' && a.do === 'withdraw'), tell = what === 'release' ? [{ id: `withdraw-${now.toString(36)}`, do: 'withdraw', at: iso(now) }] : [];
  await write(store, place, { open: [...had.open.filter(a => !mine(a)), ...tell], refused: had.refused?.do === what ? null : had.refused });
}

const NO_NEXT = 'Chưa có gì mới để phát hành.';
/** The next release now. */
export async function askRelease(deps, p) {
  const { going, next } = p;
  if (going) fail('stale', `Bản ${going.version ?? 'trước'} đang trên đường ra. Đợi nó xong đã.`);
  if (!next?.count) fail('stale', NO_NEXT);
  if (next.waits) fail('stale', `Bản ${next.version ?? 'kế tiếp'} đang chờ bạn ở Cần bạn rồi.`);
  if (next.problem) fail('stale', 'Bản kế tiếp đang vướng nên chưa ra được. Xem ở Cần bạn trên máy có xưởng.');
  if (!(await read(deps.store, p.place)).open.some(a => a.do === 'release')) await ask(deps, p.place, 'release');
}

/** Other settings: only what differs from the ones there are is asked. False when nothing does; what was asked before is then taken back. */
export async function askSettings(deps, p, wanted) {
  if (p.folder) fail('invalid_request', 'Thư mục này không có git nên không có gì để đặt.');
  const set = {}, now = p.settings;
  for (const [k, v] of Object.entries(wanted ?? {})) {
    if (v === null || v === undefined || v === '') continue;
    if (!Object.hasOwn(FIELDS, k) || typeof v !== 'string' || !FIELDS[k](v)) fail('invalid_request', ['base', 'production'].includes(k) ? 'Tên nhánh chưa đúng.' : k === 'tag' ? 'Chữ đứng trước số bản chưa đúng.' : k === 'check' ? 'Lệnh kiểm tra dài quá.' : 'Cài đặt này không có trong danh sách.');
    if (v !== now[k]) set[k] = v;
  }
  const after = { ...now, ...set };
  if (after.when !== 'weekly') { delete set.on; delete set.at; }
  if (!after.flow && OF_RELEASES.some(k => set[k])) fail('invalid_request', 'Chọn mã đi đường nào trước đã.');
  if (TWO_BRANCHES.includes(after.flow) && after.base === after.production) fail('invalid_request', 'Nhánh làm việc và nhánh khách dùng phải khác nhau.');
  if (!Object.keys(set).length) { await withdraw(deps, p.place, 'settings'); return false; }
  await ask(deps, p.place, 'settings', { set });
  return true;
}
