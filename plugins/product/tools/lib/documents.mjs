// The documents assistants read when they answer, on the page Tài liệu (documents_view, documents_action), and the questions nobody
// wrote an answer to (document_ask). The documents stay in the shared data pool: this plugin asks it in the name of the Soot that
// serves the page, through the same program its own tools use, and keeps only the questions.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { eq, fail, insertNumbered, iso, onPage, short, textOf, webUrl } from './base.mjs';

const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/, PAGE = 20, PART = 8192, WHOLE = 131_072;
/** What one save carries, in bytes; the pool's own limit. A longer page is imported by its address. */
export const INLINE = 12_288;
const fold = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const digest = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const idOf = v => (ID.test(String(v ?? '')) ? String(v) : fail('invalid_request', 'Kho hoặc tài liệu này không đúng. Mở lại trang.'));

/** One operation of the pool. A refusal is a sentence: in {message} on stdout, or a line on stderr. */
export function askPool({ ctx, env }, op, input) {
  const call = { ...ctx, operation: `data-pool_${op}`, input };
  delete call.miniapp; delete call.page; delete call.interaction;
  if (!env.DATA_POOL) return Promise.reject(said('no_rights', 'Plugin Sản phẩm chưa được dùng kho tài liệu của máy. Cấp quyền đó cho plugin này rồi thử lại.'));
  return new Promise((done, no) => {
    const p = execFile('soot', ['tool-forward', '--binding-env', 'DATA_POOL', '--', op], { env, timeout: 25_000, maxBuffer: 2_000_000 }, (e, out, err) => {
      let answer = null;
      try { answer = JSON.parse(out); } catch { /* said below */ }
      if (!e && answer) return done(answer);
      if (e?.code === 'ENOENT') return no(said('refused', 'Plugin Sản phẩm chưa được dùng PATH của máy nên chưa gọi được kho tài liệu. Cấp lại quyền cho plugin này rồi thử lại.'));
      no(refusal(String(answer?.message || err || e?.message || '').replace(/^Error: /, '').trim()));
    });
    p.stdin.on('error', () => {});
    p.stdin.end(JSON.stringify(call));
  });
}
const said = (code, message) => Object.assign(new Error(message), { code });
function refusal(text) {
  if (/revision conflict/i.test(text)) return said('stale', 'Tài liệu này vừa được người khác sửa. Mở lại để xem bản mới rồi sửa tiếp.');
  if (/not admitted/i.test(text)) return said('no_rights', 'Trợ lý của trang này chưa được vào kho tài liệu. Bật Kho dữ liệu cho trợ lý đó trong cài đặt của nó.');
  if (/HTTP 403|access denied|permission|not allowed|read-only/i.test(text)) return said('no_rights', 'Trợ lý của trang này chỉ được đọc kho tài liệu. Cho nó quyền ghi vào kho này rồi thử lại.');
  if (/is not in collection|does not exist/i.test(text)) return said('not_found', 'Tài liệu này không còn trong kho.');
  if (!text || /unavailable|HTTP \d|Command failed|timed out|ENOENT/i.test(text)) return said('refused', 'Kho tài liệu chưa trả lời. Thử lại sau ít phút.');
  return said('refused', `Kho tài liệu không nhận: ${short(text.replace('invalid input; no mutation submitted: ', ''), 300)}`);
}
const known = e => (['stale', 'no_rights', 'not_found', 'refused'].includes(e?.code) ? fail(e.code, e.message) : Promise.reject(e));

// ---------- reading ----------
const docOf = (pool, d, snippet) => ({ pool, id: d.id, title: d.title, source: webUrl(d.source), tags: d.tags ?? [], revision: d.revision, at: d.updated_at, by: d.writer?.soot ?? null, ...(snippet ? { snippet: short(snippet, 240) } : {}) });
const poolOf = d => ({ id: d.pool.id, name: d.pool.name || d.pool.id, open: d.pool.public === true, documents: d.documents, write: ['write', 'manage'].includes(d.permission) });

async function pools(ask) {
  const found = [];
  for (let after = '', i = 0; i < 3; i++) {
    const page = await ask('pools', { limit: PAGE, ...(after ? { after } : {}) });
    found.push(...page.pools ?? []);
    if (!(after = page.next)) break;
  }
  return (await Promise.all(found.map(p => ask('pools', { pool: p.id })))).map(poolOf).sort((a, b) => b.open - a.open || a.name.localeCompare(b.name, 'vi'));
}

/** The whole text of one document; a part of a document that changed meanwhile is never joined to the other. */
async function whole(ask, pool, id) {
  let text = '', first = null;
  for (let offset = 0; ;) {
    const part = await ask('query', { action: 'read', pool, id, offset, limit: PART });
    first ??= part.document;
    if (part.document.revision !== first.revision) fail('stale', 'Tài liệu này vừa đổi. Mở lại.');
    text += part.content; offset = part.next_offset;
    if (part.complete || offset >= WHOLE) return { ...docOf(pool, first), content: text, cut: !part.complete, long: Buffer.byteLength(text) > INLINE };
  }
}

/** The best of each collection in turn: how well a document fits is comparable only inside its own. */
const inTurn = lists => Array.from({ length: Math.max(0, ...lists.map(l => l.length)) }, (_, i) => lists.flatMap(l => l.slice(i, i + 1))).flat();

const openAsks = store => store.query('document_asks', [eq('state', 'open')], { order: 'asked_at', desc: true, limit: 50 });

export async function documents_view({ pool, id, q, after }, deps) {
  const { store, ctx, env, askPool: via = askPool } = deps, ask = (op, input) => via({ ctx, env }, op, input).catch(known);
  if (id) return { document: await whole(ask, idOf(pool), idOf(id)) };
  const [all, asks] = await Promise.all([pools(ask), openAsks(store)]), query = textOf(q, 300, 'Từ cần tìm');
  const base = { can_act: onPage(ctx), pools: all, asks: asks.map(a => ({ ref: a.ref, question: a.question, topic: a.topic, pool: a.pool, checked: a.checked, times: a.times, at: a.asked_at })), pool: null, documents: [], next: null };
  if (query) {
    const lists = await Promise.all(all.map(async p => (await ask('query', { action: 'search', pool: p.id, query, limit: 10 })).hits.map(h => docOf(p.id, h.document, h.snippet))));
    return { ...base, documents: inTurn(lists).slice(0, 30) };
  }
  const at = all.find(p => p.id === pool) ?? all[0];
  if (!at) return base;
  const list = await ask('query', { action: 'list', pool: at.id, limit: PAGE, ...(after ? { after: idOf(after) } : {}) });
  return { ...base, pool: at.id, documents: list.documents.map(d => docOf(at.id, d)), next: list.next || null };
}

// ---------- the owner's changes ----------
/** A readable id for a new document. The same press twice is the same id, and the pool answers with what it saved. */
const nameDocument = (title, seed) => `${fold(title).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'tai-lieu'}-${digest(seed).slice(0, 6)}`;

const OPS = {
  async save({ document: d = {}, ref }, ask, { store, now }) {
    const pool = idOf(d.pool), title = textOf(d.title, 200, 'Tên tài liệu') ?? fail('invalid_request', 'Đặt tên cho tài liệu.');
    const url = d.url ? webUrl(d.url) ?? fail('invalid_request', 'Địa chỉ trang phải bắt đầu bằng https://.') : null, content = url ? null : textOf(d.content, INLINE, 'Nội dung') ?? fail('invalid_request', 'Viết nội dung của tài liệu.');
    if (content && Buffer.byteLength(content) > INLINE) fail('invalid_request', 'Nội dung dài quá 12 KB. Tách thành vài tài liệu, mỗi tài liệu một chủ đề.');
    const revision = Number.isInteger(d.revision) ? d.revision : 0, body = { pool, title, ...(url ? { url } : { content, ...(webUrl(d.source) ? { source: webUrl(d.source) } : {}) }), tags: (d.tags ?? []).map(String), expected_revision: revision };
    const id = d.id ? idOf(d.id) : nameDocument(title, body);
    const out = await ask('write', { action: 'upsert', ...body, id, request_id: `page-${digest({ ...body, id, ...(url ? { now: Math.floor(now / 60_000) } : {}) }).slice(0, 32)}` });
    if (out.status !== 'succeeded') fail('refused', out.reason ? `Chưa lưu được: ${short(out.reason, 300)}` : 'Chưa biết đã lưu chưa. Mở lại trang để xem.');
    if (ref) await close(store, ref, { state: 'answered', document: `${pool}/${id}`, ended_at: iso(now) });
    return { ok: true, pool, id };
  },
  async remove({ document: d = {} }, ask) {
    const pool = idOf(d.pool), id = idOf(d.id), revision = Number(d.revision);
    await ask('write', { action: 'remove', pool, id, expected_revision: revision, request_id: `page-${digest(['remove', pool, id, revision]).slice(0, 32)}` });
    return { ok: true, pool };
  },
  async pool_add({ name, open }, ask) {
    const title = textOf(name, 100, 'Tên kho') ?? fail('invalid_request', 'Đặt tên cho kho.'), pool = nameDocument(title, title), request = `page-${digest(['pool', pool]).slice(0, 32)}`;
    await ask('manage', { action: 'pool_create', pool, name: title, request_id: request });
    if (open) await ask('manage', { action: 'pool_update', pool, public: true, request_id: `${request}-open` });
    return { ok: true, pool };
  },
  async ask_drop({ ref }, _ask, { store, now }) { await close(store, ref, { state: 'dropped', ended_at: iso(now) }); return { ok: true }; },
};
async function close(store, ref, set) {
  const row = await store.one('document_asks', [eq('ref', String(ref))]);
  if (row?.state === 'open') await store.update('document_asks', row.id, set);
  return Boolean(row);
}

export async function documents_action(input, deps) {
  const { ctx, env, askPool: via = askPool } = deps;
  if (!onPage(ctx)) fail('not_allowed', 'Only the owner on the Tài liệu page changes documents here. A Soot writes with data-pool_write where it may, or asks for a document with document_ask.');
  return (OPS[input.op] ?? fail('invalid_request', 'Không có thao tác này.'))(input, (op, body) => via({ ctx, env }, op, body).catch(known), deps);
}

// ---------- what is missing ----------
/** One subject is one question: the same one again only counts. With ref and document, a question somebody found the answer to since. */
export async function document_ask({ topic, question, pool, checked, ref, document }, { store, now }) {
  if (ref || document) {
    const at = /^([^/]+)\/([^/]+)$/.exec(document ?? '') ?? fail('invalid_request', 'document is <collection>/<id>, the document that answers the question now.');
    if (!await close(store, ref, { state: 'answered', document: `${idOf(at[1])}/${idOf(at[2])}`, ended_at: iso(now) })) fail('not_found', 'No question has this ref.');
    return { ref, state: 'answered' };
  }
  const about = textOf(topic, 160, 'topic') ?? fail('invalid_request', 'topic is missing.'), key = fold(about), asked = { asked_at: iso(now), question: textOf(question, 600, 'question') ?? about, checked: textOf(checked, 600, 'checked') };
  const had = (await openAsks(store)).find(a => fold(a.topic) === key);
  if (had) { await store.update('document_asks', had.id, { times: (had.times ?? 1) + 1, asked_at: asked.asked_at }); return { ref: had.ref, state: 'open', times: (had.times ?? 1) + 1 }; }
  const given = await insertNumbered(store, 'document_asks', 'D', { topic: about, ...asked, pool: pool ? idOf(pool) : null, times: 1, state: 'open' });
  return { ref: given, state: 'open', says: 'It waits on the Tài liệu page for the owner. What they write there is in the collection at once.' };
}
