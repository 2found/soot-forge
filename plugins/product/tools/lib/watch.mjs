// items_watch: follow the work at the factory and take in what the factory wrote (`factory_events`), with no model. One card in
// Cần bạn while something here waits for the owner; a question of the factory has its own card there already.
import { createHash } from 'node:crypto';
import { ProductError, eq, inList, insertNumbered, isNull, iso, lte, setState, short, textOf } from './base.mjs';
import { ENDED, KINDS, WITH_FACTORY, finishedAs, followVersions, settle } from './items.mjs';
import { readWork, stateOfWork } from './factory.mjs';
import { offer, readBrief, readOffer, refreshBrief } from './brief.mjs';
import { known, takeFactory, takeReleases } from './releases.mjs';

const GROUP = 'product:waiting', KEEP_EVENTS = 30 * 86_400_000;
const OUT = ['live', 'done'];
const TOLD = { given: 'sent', doing: 'sent', asking: 'asking', stopped: 'stopped', done: 'finished', dropped: 'dropped' };

/** What the factory says of work it began in its own chat for this team, and of releases. Its words are data: checked like any input. */
const EVENTS = {
  brief: (e, d) => offer(d, { profile: e.body, repos: e.body.repos }, 'factory'),
  async work(e, { store, now, over }) {
    const b = e.body, state = TOLD[b.state ?? 'given'], request = textOf(e.request_id, 128, 'request_id');
    if (!state || !request) throw new ProductError('invalid_request', 'work');
    const had = await store.one('items', [eq('request', request)]), kind = KINDS.includes(b.kind) ? b.kind : had?.kind ?? 'other';
    const repo = b.place && await known(store, String(b.place)) ? String(b.place) : had?.repo ?? null;
    const set = { note: textOf(b.note, 600, 'note'), ...(state === 'finished' ? finishedAs({ ...had, kind, repo }) : { state }), ...(['finished', 'dropped'].includes(state) ? { ended_at: iso(now) } : {}) };
    if (had) { if (!ENDED.includes(had.state)) { await store.update('items', had.id, set); if (OUT.includes(set.state)) over.add(had.version); } return; }
    const version = b.version ? await store.one('versions', [eq('name', String(b.version))]) : null;
    await insertNumbered(store, 'items', 'P', { title: textOf(b.title, 200, 'title') ?? request, kind, repo, version: version && version.state !== 'out' ? version.ref : null, source: 'factory', request, tries: 1, sent_at: iso(now), ...set });
  },
  release: takeReleases, factory: takeFactory,
};

async function takeEvents(deps) {
  const { store, now } = deps, rows = await store.query('factory_events', [isNull('taken_at')], { limit: 100 });
  let bad = 0;
  for (const e of rows) {
    let result = 'ok';
    try { await EVENTS[e.kind]({ ...e, body: e.body && typeof e.body === 'object' ? e.body : {} }, deps); }
    catch (err) { if (!(err instanceof ProductError) || err.code === 'storage_failed') throw err; result = err.code; bad++; } // one bad row never stops the rest
    await store.update('factory_events', e.id, { taken_at: iso(now), result });
  }
  // Taken rows are kept for a month to look back at. The host deletes by id, so a few at a time.
  for (const old of await store.query('factory_events', [lte('taken_at', iso(now - KEEP_EVENTS))], { limit: 50 })) await store.remove('factory_events', old.id);
  return { taken: rows.length - bad, bad };
}

async function followWork(deps) {
  const { store } = deps, items = (await store.query('items', [inList('state', [...WITH_FACTORY, 'stopped'])], { order: 'no', desc: true, limit: 200 })).filter(i => i.work), changed = [];
  let status = null;
  for (const i of items) {
    const got = await readWork(deps, i.work), ended = i.state === 'stopped'; // stopped work may have gone on there: somebody answered it, or gave it another turn
    if (ended && (got.gone || got.task && stateOfWork(got.task).state === 'stopped')) { status = { ok: true }; continue; }
    if (got.gone) { await store.update('items', i.id, { state: 'stopped', note: 'Không còn thấy việc này ở xưởng. Bấm Giao lại nếu vẫn cần.' }); changed.push(i.ref); continue; }
    if (got.why) { status = { ok: false, why: got.why, note: got.note }; break; }
    status = { ok: true };
    const s = await settle(store, i, got.task, ended => ({ ended_at: ended ? iso(deps.now) : null }));
    if (s.state !== i.state || s.note !== i.note) changed.push(i.ref);
    if (OUT.includes(s.state)) deps.over.add(i.version);
  }
  if (!items.length) { const got = await readWork(deps, 'none'); status = got.gone ? { ok: true } : got.why ? { ok: false, why: got.why, note: got.note } : null; } // may this page read at all?
  // An unanswered call is passing; the page keeps the last word on rights and the factory's address.
  if (status && status.why !== 'unknown') await setState(store, 'factory', { ...status, at: iso(deps.now) });
  return changed;
}

/** One look at the factory: what it wrote, and where the work given to it stands. */
export async function look(given) {
  const deps = { ...given, over: new Set(), back: new Set() };
  const events = await takeEvents(deps), changed = await followWork(deps);
  await followVersions(deps, deps.over, deps.back);
  // The factory reads the card: with none it tells people to install this plugin.
  if (events.taken || !await readBrief(deps.store)) await refreshBrief(deps);
  return { events, changed };
}

export async function items_watch(_input, deps) {
  const { store } = deps, { events, changed } = await look(deps);
  await setState(store, 'watched', iso(deps.now));
  const waiting = await store.query('items', [inList('state', ['idea', 'stopped'])], { order: 'no', limit: 50 }), offered = await readOffer(store), asks = await store.query('document_asks', [eq('state', 'open')], { order: 'no', limit: 50 });
  const said = [...(offered ? ['Có thông tin kho mã và triển khai chờ bạn xem'] : []), ...waiting.map(i => `${i.state === 'stopped' ? 'Bị dừng' : 'Đề xuất'}: ${short(i.title, 100)}`), ...asks.map(a => `Khách hỏi, chưa có tài liệu: ${short(a.topic, 100)}`)];
  const out = { done: true, changed, ...(events.bad ? { bad_events: events.bad } : {}), notify: false, wake: false };
  if (!said.length) return { ...out, settle: [GROUP] };
  const key = createHash('sha1').update([offered?.at ?? '', ...waiting.map(i => `${i.ref}:${i.state}:${i.tries}`), ...asks.map(a => a.ref)].join()).digest('hex').slice(0, 10);
  return { ...out, raise: { id: `${GROUP}:${key}`, group: GROUP, title: said.length === 1 ? short(said[0], 200) : `Sản phẩm có ${said.length} việc chờ bạn quyết`,
    why: `${said.slice(0, 5).map(s => `• ${s}`).join('\n')}${said.length > 5 ? `\n… và ${said.length - 5} việc nữa` : ''}\nMở tab Sản phẩm để chọn.`, ...(asks.length === said.length ? { link: 'soot://miniapp/documents', link_label: 'Mở Tài liệu' } : { link: 'soot://miniapp/product', link_label: 'Mở Sản phẩm' }), options: [{ id: 'seen', label: 'Đã xem', recommended: true }], reraise_after_hours: 168 } };
}
