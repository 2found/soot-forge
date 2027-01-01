// Tài liệu (documents): what the assistants read when they answer, and the questions that have no document yet.
// soot.view('view') reads documents_view, soot.run('act') runs documents_action. Text is set only as text (soot.el).
'use strict';
(() => {
const $ = id => document.getElementById(id), el = (...a) => soot.el(...a);
/** `doc` is the open document, `form` what is typed: {kind: 'document' | 'pool', ...fields}; `sure` a press waiting for its second. */
const S = { data: null, q: '', pool: null, more: [], next: null, doc: null, form: null, sure: '', busy: false, shown: '' };
const day = s => { const d = new Date(s); return Number.isNaN(+d) ? '' : `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`; };
const host = u => String(u).replace(/^https:\/\/(www\.)?/, '').split('/')[0];
const poolOf = id => S.data.pools.find(p => p.id === id), writable = () => S.data.pools.filter(p => p.write);
const say = (text, error = false) => { $('state').textContent = text; $('state').className = error ? 'error' : 'muted'; };
const button = (label, cls, run, more = {}) => el('button', { type: 'button', class: cls, onclick: run, ...(S.busy ? { disabled: true } : {}), ...more }, label);
const sure = (label, again, run) => button(S.sure === label ? again : label, S.sure === label ? 'danger' : 'quiet', () => { if (S.sure === label) { S.sure = ''; run(); } else { S.sure = label; draw(); } });
const may = (...kids) => (S.data.can_act ? kids : []);
const plain = e => String(e?.message ?? '').replace(/\s*\([a-z0-9_]+\)\s*$/, '');

// ---------- reading ----------
const args = () => (S.q ? { q: S.q } : S.pool ? { pool: S.pool } : {});
async function load(live = false) {
  try {
    const asked = JSON.stringify(args()), data = await soot.view('view', { args: args() }), now = JSON.stringify(data);
    if (asked !== JSON.stringify(args()) || (live && (now === S.shown || S.busy))) return;
    Object.assign(S, { data, next: data.next, more: [], shown: now });
    if (!S.q) S.pool = data.pool;
    if ($('state').textContent === 'Đang đọc…' || $('state').textContent === 'Đang tìm…') say('');
    if (!(live && (S.form || S.doc))) draw();
  } catch (e) {
    if (!S.data && /credential|binding/.test(`${e?.code} ${e?.message}`)) return none();
    say(`Chưa đọc được tài liệu: ${plain(e)}`, true);
  }
}
function none() {
  say('');
  $('body').replaceChildren(el('div', { class: 'empty' }, el('h2', {}, 'Trang này chưa nối với kho tài liệu'), el('p', { class: 'muted' }, 'Máy cần có Kho dữ liệu chung, và plugin Sản phẩm cần được phép dùng kho đó.'), button('Mở cài đặt plugin', 'primary', () => soot.open('soot://settings/plugins/product/perms'))));
}
async function open(pool, id) {
  say('Đang mở…');
  try { S.doc = (await soot.view('view', { args: { pool, id } })).document; S.sure = ''; say(''); draw(); $('state').focus(); } catch (e) { say(plain(e), true); }
}
async function more() {
  try { const d = await soot.view('view', { args: { pool: S.pool, after: S.next } }); S.more.push(...d.documents); S.next = d.next; draw(); } catch (e) { say(plain(e), true); }
}
const back = () => { Object.assign(S, { doc: null, form: null, sure: '' }); say(''); draw(); };
function search(q) { S.q = q.trim(); if (S.q) say('Đang tìm…'); else S.data.documents = []; load(); }

// ---------- changing ----------
async function act(input, done) {
  if (S.busy) return;
  S.busy = true; draw(); say(input.document?.url ? 'Đang lấy trang về…' : 'Đang lưu…');
  let out = null;
  try { out = (await soot.run('act', input))?.output ?? {}; } catch (e) { say(e?.code === 'held' ? 'Đang chờ bạn đồng ý ở Cần bạn.' : plain(e), true); }
  S.busy = false;
  if (!out) return draw();
  Object.assign(S, { doc: null, form: null, q: '', sure: '', pool: out.pool ?? S.pool });
  await load();
  say(done);
}
const write = (from = {}) => { const p = writable(); S.form = { kind: 'document', by: 'text', title: '', content: '', url: '', ...from, pool: p.find(x => x.id === (from.pool ?? S.pool))?.id ?? p[0]?.id }; S.sure = ''; say(''); draw(); $('f-title')?.focus(); };
function save() {
  const f = S.form, web = f.by === 'url';
  act({ op: 'save', ...(f.ref ? { ref: f.ref } : {}), document: { pool: f.pool, title: f.title || (web ? host(f.url) : ''), ...(web ? { url: f.url } : { content: f.content, ...(f.source ? { source: f.source } : {}) }), ...(f.id ? { id: f.id, revision: f.revision, tags: f.tags } : {}) } },
    poolOf(f.pool).open ? 'Đã lưu. Trợ lý trả lời khách đọc được ngay.' : 'Đã lưu. Kho này chỉ trợ lý nội bộ đọc được.');
}

// ---------- drawing ----------
const field = (key, label, tag = 'input', props = {}) => { const n = el(tag, { id: `f-${key}`, ...(tag === 'input' ? { type: 'text' } : {}), ...props }); n.value = S.form[key] ?? ''; n.addEventListener('input', () => { S.form[key] = n.value; }); return el('label', {}, label, n); };
const choice = (key, options) => el('div', { class: 'chips', role: 'group' }, ...options.map(([v, t]) => button(t, '', () => { S.form[key] = v; draw(); }, { 'aria-pressed': String(S.form[key] === v) })));
function drawForm() {
  const f = S.form;
  if (f.kind === 'pool') {
    const n = el('input', { id: 'f-open', type: 'checkbox' }); n.checked = f.open; n.addEventListener('change', () => { f.open = n.checked; });
    return [el('section', { class: 'form' }, el('h2', {}, 'Kho mới'), field('name', 'Tên kho', 'input', { maxlength: 100 }), el('label', { class: 'check' }, n, 'Trợ lý trả lời khách cũng đọc được'), el('div', { class: 'buttons' }, button('Tạo kho', 'primary', () => act({ op: 'pool_add', name: f.name, open: f.open }, 'Đã tạo kho.')), button('Thôi', 'quiet', back)))];
  }
  const into = el('select', { id: 'f-pool' }, ...writable().map(p => el('option', { value: p.id }, `${p.name} (${p.open ? 'khách nghe được' : 'chỉ nội bộ'})`))); into.value = f.pool; into.addEventListener('change', () => { f.pool = into.value; draw(); });
  return [el('section', { class: 'form' }, el('h2', {}, f.id ? 'Sửa tài liệu' : f.ref ? 'Viết câu trả lời' : 'Thêm tài liệu'), f.question ? el('p', {}, `Khách hỏi: ${f.question}`) : null,
    f.id ? null : choice('by', [['text', 'Tự viết'], ['url', 'Lấy từ trang web']]), field('title', f.by === 'url' ? 'Tên tài liệu (để trống thì lấy tên trang)' : 'Tên tài liệu', 'input', { maxlength: 200 }),
    f.by === 'url' ? field('url', 'Địa chỉ trang', 'input', { inputmode: 'url', placeholder: 'https://', maxlength: 2000 }) : field('content', 'Nội dung: mỗi tài liệu một chủ đề, viết đúng điều khách được biết', 'textarea', { maxlength: 12288 }),
    f.id ? null : el('label', {}, 'Cất ở kho', into), poolOf(f.pool)?.open ? el('p', { class: 'small muted' }, 'Kho này khách nghe được. Đừng ghi tên, liên hệ hay thông tin đơn hàng của ai.') : null,
    el('div', { class: 'buttons' }, button('Lưu', 'primary', save), button('Thôi', 'quiet', () => { S.form = null; say(''); draw(); })))];
}
function drawDoc() {
  const d = S.doc, p = poolOf(d.pool);
  return [el('section', {}, el('div', { class: 'top' }, button('‹ Danh sách', 'quiet', back)), el('h2', {}, d.title), el('p', { class: 'small muted' }, [p?.name, p?.open ? 'khách nghe được' : 'chỉ nội bộ', `cập nhật ${day(d.at)}`].filter(Boolean).join(' · ')),
    el('div', { class: 'buttons' }, ...may(...(p?.write ? [d.long ? null : button('Sửa', 'primary', () => write({ ...d, by: 'text' })), d.source ? button('Lấy lại từ trang gốc', '', () => act({ op: 'save', document: { pool: d.pool, id: d.id, revision: d.revision, title: d.title, tags: d.tags, url: d.source } }, 'Đã lấy lại bản mới.')) : null] : [])), d.source ? button('Mở trang gốc', 'quiet', () => soot.open(d.source)) : null,
      ...may(p?.write ? sure('Xóa', 'Xóa hẳn tài liệu này?', () => act({ op: 'remove', document: { pool: d.pool, id: d.id, revision: d.revision } }, 'Đã xóa.')) : null)),
    el('div', { class: 'text' }, d.content), d.cut ? el('p', { class: 'small muted' }, 'Tài liệu còn dài, ở đây chỉ hiện phần đầu.') : null)];
}
function drawAsks() {
  const { asks } = S.data;
  return asks.length ? el('section', { 'aria-label': 'Khách hỏi, chưa có câu trả lời' }, el('h2', {}, `Khách hỏi, chưa có câu trả lời (${asks.length})`), el('ul', { class: 'rows' }, ...asks.map(a => el('li', {}, el('div', { class: 'grow' }, el('b', {}, a.topic), a.question !== a.topic ? el('span', {}, a.question) : null, el('span', { class: 'small muted' }, [a.times > 1 ? `hỏi ${a.times} lần` : '', `gần nhất ${day(a.at)}`, a.checked].filter(Boolean).join(' · '))),
    el('div', { class: 'buttons' }, ...may(writable().length ? button('Viết câu trả lời', '', () => write({ ref: a.ref, question: a.question, title: a.topic, pool: a.pool }), { 'aria-label': `Viết câu trả lời: ${a.topic}` }) : null, button('Bỏ qua', 'quiet', () => act({ op: 'ask_drop', ref: a.ref }, 'Đã bỏ qua.'), { 'aria-label': `Bỏ qua: ${a.topic}` }))))))) : null;
}
function drawList() {
  const { pools, documents } = S.data, list = [...documents, ...S.more];
  if (!pools.length) return el('div', { class: 'empty' }, el('h2', {}, 'Chưa có kho tài liệu nào'), el('p', { class: 'muted' }, 'Tạo một kho rồi viết những điều khách hay hỏi: giá, cách dùng, chính sách.'), ...may(button('Tạo kho đầu tiên', 'primary', () => { S.form = { kind: 'pool', name: '', open: true }; draw(); })));
  const chips = S.q ? null : el('div', { class: 'chips', role: 'group', 'aria-label': 'Kho' }, ...pools.map(p => button(`${p.name} (${p.documents})`, '', () => { S.pool = p.id; load(); }, { 'aria-pressed': String(p.id === S.pool) })), ...may(button('Kho mới', 'quiet', () => { S.form = { kind: 'pool', name: '', open: true }; draw(); })));
  const at = poolOf(S.pool);
  return el('section', { 'aria-label': 'Tài liệu' }, chips, S.q ? el('p', { class: 'small muted' }, list.length ? `Khớp nhất với “${S.q}”, xếp theo cách trợ lý tìm.` : '') : el('p', { class: 'small muted' }, `${at.open ? 'Trợ lý trả lời khách đọc được kho này.' : 'Chỉ trợ lý nội bộ đọc được kho này, khách không nghe thấy.'}${at.write ? '' : ' Trang này chỉ được xem.'}`),
    list.length ? el('ul', { class: 'rows' }, ...list.map(d => el('li', {}, el('div', { class: 'grow' }, button(d.title, 'open', () => open(d.pool, d.id)), d.snippet ? el('span', { class: 'small' }, d.snippet) : null, el('span', { class: 'small muted' }, [S.q ? poolOf(d.pool)?.name : '', `cập nhật ${day(d.at)}`, d.source ? host(d.source) : ''].filter(Boolean).join(' · '))))))
      : el('div', { class: 'empty' }, el('p', { class: 'muted' }, S.q ? 'Không tài liệu nào nói về điều này. Khách hỏi thì trợ lý cũng chưa trả lời được.' : 'Kho này chưa có tài liệu.'), ...may(writable().length ? button('Viết tài liệu này', 'primary', () => write({ title: S.q })) : null)),
    S.next && !S.q ? button('Xem thêm', 'quiet', more) : null);
}
function drawHead() {
  const q = el('input', { type: 'search', id: 'q', 'aria-label': 'Tìm trong tài liệu', placeholder: 'Hỏi như khách hỏi để xem trợ lý tìm thấy gì', maxlength: 300 }); q.value = S.q;
  q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) search(q.value); });
  $('head').replaceChildren(el('div', { class: 'top' }, el('div', { class: 'grow' }, el('h1', {}, 'Tài liệu'), el('p', { class: 'small muted' }, 'Trợ lý đọc ở đây khi trả lời khách.')), ...may(writable().length && !S.form ? button('Thêm tài liệu', 'primary', () => write()) : null)),
    ...(S.form || S.doc || !S.data.pools.length ? [] : [el('div', { class: 'find' }, q, button('Tìm', '', () => search(q.value)), S.q ? button('Xóa tìm', 'quiet', () => search('')) : null)]));
}
function draw() {
  if (!S.data) return;
  const at = document.activeElement?.id;
  drawHead();
  $('body').replaceChildren(...(S.form ? drawForm() : S.doc ? drawDoc() : [drawAsks(), drawList()]).filter(Boolean));
  if (at && at !== 'state') $(at)?.focus();
}
soot.ready(() => { const kept = soot.cached('view'); if (kept?.pools && !kept.document) { S.data = kept; S.pool = kept.pool; draw(); } soot.live(() => load(true)); });
})();
