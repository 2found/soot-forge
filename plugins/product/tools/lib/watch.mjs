// items_watch: follow the work at the factory and take in what the factory wrote (`factory_events`), with no model. One card in
// Cần bạn while something here waits for the owner; a question of the factory has its own card there already.
import { createHash } from 'node:crypto';
import { ProductError, eq, inList, insertNumbered, isNull, iso, setState, short, textOf, webUrl } from './base.mjs';
import { ENDED, KINDS, WITH_FACTORY, finishedAs, settle } from './items.mjs';
import { readWork } from './factory.mjs';
import { offer, readOffer, refreshBrief } from './brief.mjs';

const GROUP = 'product:waiting';
const TOLD = { given: 'sent', doing: 'sent', asking: 'asking', stopped: 'stopped', done: 'finished', dropped: 'dropped' };

/** What the factory says of work it began in its own chat for this team, and of a release. Its words are data: checked like any input. */
const EVENTS = {
  brief: (e, d) => offer(d, { profile: e.body, repos: e.body.repos }, 'factory'),
  async work(e, { store, now }) {
    const b = e.body, state = TOLD[b.state ?? 'given'], request = textOf(e.request_id, 128, 'request_id');
    if (!state || !request) throw new ProductError('invalid_request', 'work');
    const had = await store.one('items', [eq('request', request)]), kind = KINDS.includes(b.kind) ? b.kind : had?.kind ?? 'other';
    const repo = b.place && await store.one('repos', [eq('place', String(b.place))]) ? b.place : had?.repo ?? null;
    const set = { note: textOf(b.note, 600, 'note'), state: state === 'finished' ? finishedAs({ kind, repo }) : state, ...(['finished', 'dropped'].includes(state) ? { ended_at: iso(now) } : {}) };
    if (had) { if (!ENDED.includes(had.state)) await store.update('items', had.id, set); return; }
    const version = b.version ? await store.one('versions', [eq('name', String(b.version))]) : null;
    await insertNumbered(store, 'items', 'P', { title: textOf(b.title, 200, 'title') ?? request, kind, repo, version: version && version.state !== 'out' ? version.ref : null, source: 'factory', request, tries: 1, sent_at: iso(now), ...set });
  },
  async release(e, { store, now }) {
    const b = e.body, place = textOf(b.place, 64, 'place'), version = textOf(b.version, 60, 'version'), at = Number.isFinite(Date.parse(b.at)) ? iso(Date.parse(b.at)) : iso(now);
    if (!place || !version) throw new ProductError('invalid_request', 'release');
    if (await store.one('releases', [eq('key', `${place}@${version}`)])) return;
    const names = (Array.isArray(b.items) ? b.items : []).filter(x => typeof x === 'string').slice(0, 100), landed = await store.query('items', [eq('state', 'landed')]);
    const out = landed.filter(i => names.includes(i.ref) || names.includes(i.request) || names.some(n => n.replace(/-\d+$/, '') === i.ref && /^P-\d+-\d+$/.test(n)));
    await store.insert('releases', { key: `${place}@${version}`, place, version, at, url: webUrl(b.url), items: out.map(i => i.title) });
    for (const i of out) await store.update('items', i.id, { state: 'live', ended_at: at });
  },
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
  return { taken: rows.length - bad, bad };
}

async function followWork(deps) {
  const { store } = deps, items = (await store.query('items', [inList('state', WITH_FACTORY)], { order: 'updated_at', limit: 50 })).filter(i => i.work), changed = [];
  let status = null;
  for (const i of items) {
    const got = await readWork(deps, i.work);
    if (got.gone) { await store.update('items', i.id, { state: 'stopped', note: 'Không còn thấy việc này ở xưởng. Bấm Giao lại nếu vẫn cần.' }); changed.push(i.ref); continue; }
    if (got.why) { status = { ok: false, why: got.why, note: got.note }; break; }
    status = { ok: true };
    const s = await settle(store, i, got.task, {});
    if (s.state !== i.state || s.note !== i.note) changed.push(i.ref);
    if (['landed', 'done'].includes(s.state)) await store.update('items', i.id, { ended_at: iso(deps.now) });
  }
  // An unanswered call is passing; the page keeps the last word on rights and the factory's address.
  if (status && status.why !== 'unknown') await setState(store, 'factory', { ...status, at: iso(deps.now) });
  return changed;
}

export async function items_watch(_input, deps) {
  const { store } = deps, events = await takeEvents(deps), changed = await followWork(deps);
  if (events.taken) await refreshBrief(deps);
  const waiting = await store.query('items', [inList('state', ['idea', 'stopped'])], { order: 'no', limit: 50 }), offered = await readOffer(store);
  const said = [...(offered ? ['Có thông tin kho mã và triển khai chờ bạn xem'] : []), ...waiting.map(i => `${i.state === 'stopped' ? 'Bị dừng' : 'Đề xuất'}: ${short(i.title, 100)}`)];
  const out = { done: true, changed, ...(events.bad ? { bad_events: events.bad } : {}), notify: false, wake: false };
  if (!said.length) return { ...out, settle: [GROUP] };
  const key = createHash('sha1').update([offered?.at ?? '', ...waiting.map(i => `${i.ref}:${i.state}:${i.tries}`)].join()).digest('hex').slice(0, 10);
  return { ...out, raise: { id: `${GROUP}:${key}`, group: GROUP, title: said.length === 1 ? short(said[0], 200) : `Sản phẩm có ${said.length} việc chờ bạn quyết`,
    why: `${said.slice(0, 5).map(s => `• ${s}`).join('\n')}${said.length > 5 ? `\n… và ${said.length - 5} việc nữa` : ''}\nMở tab Sản phẩm để chọn.`, link: 'soot://miniapp/product', link_label: 'Mở Sản phẩm', options: [{ id: 'seen', label: 'Đã xem', recommended: true }], reraise_after_hours: 168 } };
}
