// The items of a product, its versions, and what the owner does with them on the page (product_action). Sending is one press of
// the owner: a Soot may only propose (item_propose). An item names its work (`request_id`), so two presses are one work.
import { eq, fail, inList, insertNumbered, iso, onPage, short, textOf } from './base.mjs';
import { answerOf, readWork, sendWork, stateOfWork } from './factory.mjs';
import { requestText } from './request.mjs';
import { dropOffer, matched, profileOf, refreshBrief, saveRepo, takeOffer } from './brief.mjs';
import { askRelease, askSettings } from './asks.mjs';
import { closed, known, landing, placeNamed, readPlaces, releasesOf, unmerged } from './releases.mjs';
import { REPO_OPS } from './repos.mjs';
import { fileItem } from './release-file.mjs';

export const KINDS = ['feature', 'bug', 'video', 'content', 'other'], STATES = ['idea', 'planned', 'sent', 'asking', 'stopped', 'landed', 'live', 'done', 'dropped'];
export const ENDED = ['live', 'done', 'dropped'], WITH_FACTORY = ['sent', 'asking'], SEND_MAX = 20;
const EDITABLE = ['idea', 'planned', 'stopped'], DATE = /^\d{4}-\d{2}-\d{2}$/;

const itemOf = async (store, ref) => (typeof ref === 'string' && await store.one('items', [eq('ref', ref)])) || fail('not_found', 'Không còn thấy việc này. Trang đã đọc lại.');
const versionOf = async (store, ref) => (typeof ref === 'string' && await store.one('versions', [eq('ref', ref)])) || fail('not_found', 'Không còn thấy phiên bản này. Trang đã đọc lại.');
const mustBe = (item, states, why) => { if (!states.includes(item.state)) fail('stale', why); };

async function fieldsOf(store, i) {
  const title = textOf(i?.title, 140, 'Việc cần làm') ?? fail('invalid_request', 'Ghi việc cần làm trước đã.');
  if (!KINDS.includes(i.kind)) fail('invalid_request', 'Loại việc không có trong danh sách.');
  if (i.version) { const v = await versionOf(store, i.version); if (v.state === 'out') fail('stale', 'Phiên bản này đã ra rồi. Chọn phiên bản khác.'); }
  if (i.repo && !await known(store, String(i.repo))) fail('not_found', 'Không còn thấy kho mã này. Trang đã đọc lại.');
  return { title: title.replace(/\s+/g, ' '), kind: i.kind, detail: textOf(i.detail, 4000, 'Nói rõ hơn'), done_when: textOf(i.done_when, 1000, 'Xong khi'), version: i.version || null, repo: i.repo || null };
}

/** The end of finished work: code waits for its release, anything else is handed over and done. */
export const finishedAs = item => (item.repo || ['feature', 'bug'].includes(item.kind) ? landing(item) : { state: 'done' });
export const nameOf = (item, tries) => `${item.ref}${tries > 1 ? `-${tries}` : ''}`;
export async function settle(store, item, task, more = {}) {
  const s = stateOfWork(task), is = { note: s.note, ...(s.state === 'finished' ? finishedAs(item) : { state: s.state }) }, { state } = is;
  const set = { ...is, work: task.id, ...(typeof more === 'function' ? (state === item.state ? {} : more(['landed', 'done'].includes(state))) : more) };
  if (Object.keys(set).some(k => (item[k] ?? null) !== (set[k] ?? null))) await store.update('items', item.id, set);
  return { ...item, ...set };
}

/** The repository of an item as the factory calls it, with the branches the factory uses. */
async function repoAtFactory(store, name) {
  const written = await store.one('repos', [eq('place', name)]), places = await readPlaces(store), p = written ? matched([written], places).get(name) : places.find(x => x.place === name);
  return { ...written, place: p?.place ?? name, base: p?.settings.base ?? written?.base, production: p?.settings.production ?? written?.production };
}

/** Give one item to the factory. An item whose work ended unfinished gets new work that is told of the last. */
async function sendOne(deps, item) {
  const { store, now } = deps;
  let tries = item.tries || 1, before = null;
  if (item.state === 'stopped' && item.work) {
    const got = await readWork(deps, item.work);
    if (got.why) return { ref: item.ref, note: got.note, why: got.why };
    if (got.task && stateOfWork(got.task).state !== 'stopped' && !closed(item)) { const s = await settle(store, item, got.task); return { ref: item.ref, state: s.state }; } // it went on meanwhile
    before = { id: item.work, said: short(answerOf(got.task?.reply).text || item.note || 'nothing', 1500) };
    tries += 1;
  }
  const version = item.version ? await store.one('versions', [eq('ref', item.version)]) : null, repo = item.repo ? await repoAtFactory(store, item.repo) : null;
  // Only the owner gives an item, on the page that shows its words: theirs, or an assistant's they agreed to. What came
  // from customers stays unsaid, so the factory asks before anything leaves its copy.
  const out = await sendWork(deps, { request: nameOf(item, tries), title: item.title, detail: requestText(item, { version, repo, before }), ...(item.source !== 'voc' ? { guest: false } : {}) });
  if (!out.task) { await store.update('items', item.id, { note: out.note, ...(item.state === 'idea' ? { state: 'planned' } : {}) }); return { ref: item.ref, note: out.note, why: out.why }; }
  const s = await settle(store, { ...item, proof: null }, out.task, { tries, sent_at: iso(now), ended_at: null, proof: null });
  if (version?.state === 'planned') await store.update('versions', version.id, { state: 'active' });
  return { ref: item.ref, state: s.state, ...(out.kept ? { note: 'Xưởng đã nhận việc này từ trước, theo lời cũ. Muốn đổi thì nhắn ở việc đó.' } : {}) };
}
async function send(deps, refs) {
  if (!Array.isArray(refs) || !refs.length || refs.length > SEND_MAX) fail('invalid_request', `Mỗi lần giao từ 1 tới ${SEND_MAX} việc.`);
  const items = [];
  for (const ref of new Set(refs)) items.push(await itemOf(deps.store, ref));
  const sent = [], failed = [];
  for (const i of items) {
    if (!EDITABLE.includes(i.state)) { sent.push({ ref: i.ref, state: i.state, already: true }); continue; }
    const r = await sendOne(deps, i);
    (r.state ? sent : failed).push(r);
    if (['no_rights', 'no_factory', 'unknown'].includes(r.why)) break; // the next one would be told the same
  }
  await refreshBrief(deps);
  return { sent, failed };
}

async function saveVersion({ store }, v) {
  const name = textOf(v?.name, 40, 'Tên phiên bản') ?? fail('invalid_request', 'Đặt tên phiên bản trước đã.');
  if (v.target && !DATE.test(v.target)) fail('invalid_request', 'Ngày muốn ra chưa đúng.');
  return { name, goal: textOf(v.goal, 160, 'Người dùng được gì'), target: v.target || null };
}

const itemsIn = (store, ref) => store.query('items', [eq('version', ref)]), counts = items => items.filter(i => i.state !== 'dropped');
const made = i => ENDED.includes(i.state) || i.state === 'landed' && !unmerged(i);
/** All of a version is made and merged: what is not out yet only waits for its release. */
export const ready = items => { const its = counts(items); return its.length > 0 && its.every(made); };
/** It keeps the numbers it went out in. */
async function close(d, v, items) {
  await d.store.update('versions', v.id, { state: 'out', out_at: iso(d.now), number: [...new Set(counts(items).map(i => i.release).filter(Boolean))].join(', ') || null });
  await refreshBrief(d, { version_now: v.name });
}
const open = (d, v) => d.store.update('versions', v.id, { state: 'active', out_at: null, number: null });
/** After work got out (`over`) or was taken back (`back`), by version: one that is all out closes by itself, one that lost some opens again.
 *  Only then: a version the owner opened again stays open for what they add. */
export async function followVersions(d, over, back = []) {
  const of = async ref => ref && d.store.one('versions', [eq('ref', ref)]);
  for (const ref of new Set(back)) { const v = await of(ref); if (v?.state === 'out') await open(d, v); }
  for (const ref of new Set(over)) {
    const v = await of(ref), items = v && v.state !== 'out' ? await itemsIn(d.store, ref) : [];
    if (counts(items).length && counts(items).every(i => ENDED.includes(i.state))) await close(d, v, items);
  }
}

const OPS = {
  async add(p, d) { const ref = await insertNumbered(d.store, 'items', 'P', { ...await fieldsOf(d.store, p.item), state: 'planned', source: 'person', tries: 1 }); return { ref, ...(p.send ? await send(d, [ref]) : {}) }; },
  async edit(p, d) { const i = await itemOf(d.store, p.ref); mustBe(i, EDITABLE, 'Việc này đang ở xưởng nên không sửa ở đây. Mở việc ở xưởng để nhắn thêm.'); await d.store.update('items', i.id, await fieldsOf(d.store, p.item)); return p.send ? send(d, [i.ref]) : {}; },
  send: (p, d) => send(d, p.refs),
  async keep(p, d) { const i = await itemOf(d.store, p.ref); mustBe(i, ['idea'], 'Việc này đã đổi. Trang đã đọc lại.'); await d.store.update('items', i.id, { state: 'planned' }); return {}; },
  async drop(p, d) { const i = await itemOf(d.store, p.ref); mustBe(i, EDITABLE, 'Xưởng đang giữ việc này. Hủy ở việc của xưởng trước.'); await d.store.update('items', i.id, { state: 'dropped', ended_at: iso(d.now) }); return {}; },
  // Work that ended unfinished stays named, so sending it again is a new try and never the old, ended one.
  async reopen(p, d) { const i = await itemOf(d.store, p.ref); mustBe(i, ['dropped'], 'Việc này đã đổi. Trang đã đọc lại.'); await d.store.update('items', i.id, { state: i.work ? 'stopped' : 'planned', ended_at: null }); return {}; },
  async move(p, d) { const i = await itemOf(d.store, p.ref); mustBe(i, STATES.filter(s => !ENDED.includes(s)), 'Việc này đã xong.'); if (p.version) { const v = await versionOf(d.store, p.version); if (v.state === 'out') fail('stale', 'Phiên bản này đã ra rồi.'); } await d.store.update('items', i.id, { version: p.version || null }); return {}; },
  async live(p, d) { const i = await itemOf(d.store, p.ref); mustBe(i, ['landed'], 'Việc này chưa xong ở xưởng.'); if (unmerged(i)) fail('stale', 'Mã của việc này chưa gộp nên chưa thể ra.'); await d.store.update('items', i.id, { state: 'live', ended_at: iso(d.now) }); await followVersions(d, [i.version]); return {}; },
  async version_add(p, d) { const ref = await insertNumbered(d.store, 'versions', 'V', { ...await saveVersion(d, p.version), state: 'planned' }); await refreshBrief(d); return { ref }; },
  async version_edit(p, d) { const v = await versionOf(d.store, p.id); mustBe(v, ['planned', 'active'], 'Phiên bản này đã ra rồi.'); await d.store.update('versions', v.id, await saveVersion(d, p.version)); await refreshBrief(d); return {}; },
  async version_out(p, d) {
    const v = await versionOf(d.store, p.id), items = await itemsIn(d.store, v.ref);
    mustBe(v, ['planned', 'active'], 'Phiên bản này đã ra rồi.');
    const left = items.filter(i => !made(i));
    if (!ready(items)) fail('open_items', left.length ? `Còn ${left.length} việc chưa xong. Chuyển sang phiên bản khác, hoặc bỏ, rồi bấm lại.` : 'Phiên bản này chưa có việc nào xong.');
    await d.store.update('items', [eq('version', v.ref), eq('state', 'landed')], { state: 'live', ended_at: iso(d.now) });
    await close(d, v, items);
    return {};
  },
  async version_reopen(p, d) { const v = await versionOf(d.store, p.id); mustBe(v, ['out'], 'Phiên bản này đang mở rồi.'); await open(d, v); await refreshBrief(d); return {}; },
  /** The next release of every repository that has work of this version, in one press. Each still waits for its own yes in Cần bạn. */
  async version_ask(p, d) {
    const v = await versionOf(d.store, p.id), items = await itemsIn(d.store, v.ref), places = await readPlaces(d.store), can = releasesOf(v.ref, items, places).filter(r => r.state === 'ask').map(r => r.place);
    mustBe(v, ['planned', 'active'], 'Phiên bản này đã ra rồi.');
    if (!ready(items)) fail('open_items', 'Phiên bản này còn việc chưa xong. Muốn ra trước phần đã xong thì đề nghị ở tab Phát hành.');
    if (!can.length) fail('stale', 'Không còn bản nào của phiên bản này để đề nghị. Trang đã đọc lại.');
    for (const place of can) await askRelease(d, places.find(x => x.place === place));
    await refreshBrief(d);
    return { asked: can };
  },
  async release_ask(p, d) { await askRelease(d, await placeNamed(d.store, p.place)); await refreshBrief(d); return {}; },
  async settings_ask(p, d) { const asked = await askSettings(d, await placeNamed(d.store, p.place), p.settings); await refreshBrief(d); return { asked }; },
  async file_write(p, d) { const ref = await fileItem(d, await placeNamed(d.store, p.place)); return { ref, ...await send(d, [ref]) }; },
  ...REPO_OPS,
  async sync(_, d) { const { events, changed } = await d.look(d); return { news: events.taken + changed.length }; },
  async version_remove(p, d) { const v = await versionOf(d.store, p.id); mustBe(v, ['planned', 'active'], 'Phiên bản này đã ra rồi.'); if ((await d.store.query('items', [eq('version', v.ref)], { limit: 1 })).length) fail('open_items', 'Phiên bản này còn việc. Chuyển hết sang chỗ khác rồi xóa.'); await d.store.remove('versions', v.id); await refreshBrief(d); return {}; },
  async profile_save(p, d) { await refreshBrief(d, profileOf(p.profile)); return {}; },
  async repo_save(p, d) { await saveRepo(d, p.repo); return {}; },
  async repo_remove(p, d) {
    const r = await d.store.one('repos', [eq('place', String(p.place ?? ''))]) ?? fail('not_found', 'Không còn thấy kho mã này.');
    if ((await d.store.query('items', [eq('repo', r.place), inList('state', STATES.filter(s => !ENDED.includes(s)))], { limit: 1 })).length) fail('open_items', 'Còn việc chưa xong ở kho này.');
    await d.store.remove('repos', r.id); await refreshBrief(d); return {};
  },
  async offer_take(_, d) { await takeOffer(d); return {}; },
  async offer_drop(_, d) { await dropOffer(d.store); return {}; },
};
export const OP_NAMES = Object.keys(OPS);

export async function product_action(input, deps) {
  if (!onPage(deps.ctx)) fail('forbidden', 'Chỉ người chủ bấm trên trang Sản phẩm mới làm được việc này.');
  const op = Object.hasOwn(OPS, input.op) ? OPS[input.op] : fail('invalid_request', 'Không có nút này.');
  return { ok: true, ...await op(input, deps) };
}

/** A Soot puts forward an item; it waits on the page. The same words again are the item that is there. */
export async function item_propose(input, deps) {
  const { store } = deps, f = await fieldsOf(store, { ...input, version: null }), key = f.title.toLowerCase();
  const had = (await store.query('items', [], { order: 'no', desc: true })).find(i => i.title.toLowerCase() === key && !['live', 'done'].includes(i.state));
  if (had) return { ok: true, already: true, item: { ref: had.ref, state: had.state } };
  const ref = await insertNumbered(store, 'items', 'P', { ...f, note: textOf(input.why, 300, 'Vì sao'), state: 'idea', source: input.source === 'voc' ? 'voc' : 'soot', tries: 1 });
  return { ok: true, item: { ref, state: 'idea' }, says: 'It waits on the Sản phẩm page for the owner. Nothing was sent to the factory.' };
}
