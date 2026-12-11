// Công ty (company-loop). Plain DOM, no network: every read and write is a `call` posted to Nest
// (soot-pages bridge v2), which runs this pack's page_view / page_action tool. Text is set with
// textContent only; sizes are set through CSSOM (no style attributes). The view model carries codes and
// numbers; the words are here. Nest's chosen project ({id, name, teams} or null for every project) and the
// projects the viewer can see arrive in `init` and again in a `context` message on every change; the
// standalone shell sends `project: null` and no list.
'use strict';
(() => {
const BRIDGE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const PRODUCT = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const rid = (prefix, bytes = 12) => prefix + '-' + Array.from(crypto.getRandomValues(new Uint8Array(bytes)), b => b.toString(16).padStart(2, '0')).join('');
const isTokens = t => !!t && typeof t === 'object' && !Array.isArray(t) && Object.entries(t).every(([k, v]) => /^--[A-Za-z0-9-]{1,64}$/.test(k) && typeof v === 'string' && v.length <= 512);

const waiting = new Map();
// project: Nest's chosen project (undefined before init; null = every project).
// projects: the projects Nest lists ([] when the host sends none). The page has no product switch of its
// own (audit 2026-11-14 N10): it shows Nest's project, and the title bar's Sản phẩm is where it changes.
const S = { edit: null, draft: null, data: null, error: '', busy: false, notice: '', pending: null, locale: 'vi', project: undefined, projects: [], started: false, seq: 0, oppProduct: null };
const embedded = window.parent !== window;

const str = (v, max) => typeof v === 'string' && v.length <= max;
// A host message may carry keys this page does not know (Nest 0.18.0 added `level` to `init`): the page
// checks the fields it reads and ignores the rest, so a later host never leaves it waiting for `init`.
const has = (m, keys) => keys.every(k => k in m);
const isProject = p => p === null || (!!p && typeof p === 'object' && str(p.id, 64) && p.id !== '' && str(p.name, 128) &&
  Array.isArray(p.teams) && p.teams.length <= 64 && p.teams.every(t => str(t, 64)));
// `projects` is optional: an older host and the standalone shell send none.
const isProjects = l => l === undefined || (Array.isArray(l) && l.length <= 64 && l.every(p => p !== null && isProject(p)));
function parse(m) {
  if (!m || typeof m !== 'object' || m.v !== 2) return null;
  if (m.type === 'init') return has(m, ['locale', 'viewer', 'project']) && ['light', 'dark'].includes(m.theme) && isTokens(m.tokens) && isProject(m.project) && isProjects(m.projects) ? m : null;
  if (m.type === 'theme') return ['light', 'dark'].includes(m.theme) && isTokens(m.tokens) ? m : null;
  if (m.type === 'context') return has(m, ['project']) && isProject(m.project) && isProjects(m.projects) ? m : null;
  if (m.type === 'result' && typeof m.id === 'string' && BRIDGE_ID.test(m.id)) return m;
  return null;
}
function applyTheme(m) { for (const [k, v] of Object.entries(m.tokens)) document.documentElement.style.setProperty(k, v); document.documentElement.dataset.theme = m.theme; }
// projects: the list as sent; undefined keeps the last one (init starts from none).
function follow(project, projects) {
  const before = JSON.stringify([S.project, S.projects]);
  S.project = project;
  // Only projects that are product ids can narrow the page.
  if (projects !== undefined) S.projects = projects.filter(p => PRODUCT.test(p.id));
  if (JSON.stringify([S.project, S.projects]) !== before && S.started) reload();
}
window.addEventListener('message', e => {
  if (embedded && e.source !== window.parent) return;
  const m = parse(e.data);
  if (!m) return;
  if (m.type === 'init') { applyTheme(m); S.locale = m.locale; follow(m.project, m.projects ?? []); start(); }
  else if (m.type === 'theme') applyTheme(m);
  else if (m.type === 'context') follow(m.project, m.projects);
  else { const w = waiting.get(m.id); if (w) { waiting.delete(m.id); clearTimeout(w.timer); w.resolve(m.ok ? { ok: true, output: m.output } : { ok: false, error: m.error }); } }
});
function call(mode, input, requestID) {
  const id = rid('c', 8);
  return new Promise(resolve => {
    const timer = setTimeout(() => { waiting.delete(id); resolve({ ok: false, error: { code: 'no_response', message: 'no result from the host' } }); }, 90000);
    waiting.set(id, { resolve, timer });
    window.parent.postMessage({ v: 2, type: 'call', id, mode, input, ...(requestID ? { request_id: requestID } : {}) }, '*');
  });
}
const open = link => { if (/^(https|nest):\/\//.test(link) && link.length <= 2048) window.parent.postMessage({ v: 2, type: 'open', link }, '*'); };
function output(r) {
  if (!r.ok) throw r.error;
  if (r.output?.error) throw r.output.error;
  return r.output;
}

// ---------- scope ----------
// Nest's project is the product of the same id: its name and teams narrow the page.
const nestProduct = () => (S.project && PRODUCT.test(S.project.id) ? S.project.id : null);
const chosen = nestProduct;
const asProduct = p => ({ id: p.id, name: p.name, teams: p.teams.slice(0, 64) });
function viewInput() {
  const product = chosen();
  // Nest's projects as products (bridge v2's context.projects); a host with no list gives only the chosen one.
  const list = S.projects.length ? S.projects : nestProduct() ? [S.project] : [];
  const products = list.map(asProduct);
  if (nestProduct() && !products.some(p => p.id === S.project.id) && products.length < 64) products.push(asProduct(S.project));
  return { page: 'company', ...(product ? { product } : {}), ...(products.length ? { products } : {}) };
}
/** Where the product changes: Nest's own switch, named the way the title bar shows it. */
const SWITCH_HINT = 'Đổi sản phẩm ở ô Sản phẩm trên thanh trên cùng của Nest.';

// ---------- words ----------
const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const MONEY = { vnd: '₫', usd: 'US$', eur: '€' };
function fmt(v, unit) {
  if (v === null || v === undefined) return 'Chưa có';
  const u = String(unit || '').toLowerCase();
  if (u === 'vnd') return Math.abs(v) >= 1e6 ? `${nf.format(v / 1e6)} tr ₫` : `${nf.format(v)} ₫`;
  if (MONEY[u]) return `${nf.format(v)} ${MONEY[u]}`;
  if (u === 'percent' || u === '%') return `${nf.format(v)}%`;
  if (!u || u === 'count') return nf.format(v);
  return `${nf.format(v)} ${u.slice(0, 12)}`;
}
const two = n => String(n).padStart(2, '0');
const at = iso => { const d = iso ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso) : null; return d && !isNaN(d) ? d : null; };
/** "10/11": a calendar day (a period's YYYY-MM-DD is that day, not UTC midnight). */
const dm = iso => { const d = at(iso); return d ? `${two(d.getDate())}/${two(d.getMonth() + 1)}` : ''; };
/** "06:30 10/11": a snapshot says when it was taken, so a morning figure is not read as now. */
const when = iso => { const d = at(iso); return d ? `${two(d.getHours())}:${two(d.getMinutes())} ${dm(iso)}` : ''; };
const signed = v => `${v > 0 ? '+' : ''}${nf.format(v)}`;
const KIND = { content: 'Nội dung', product: 'Sản phẩm' };
const EFFORT = { S: 'nhỏ', M: 'vừa', L: 'lớn', XL: 'rất lớn' };
const VALUE = { low: 'thấp', medium: 'vừa', high: 'cao' };
const REF = { metric: 'Số', source: 'Nguồn', reason: 'Lý do', gap: 'Thiếu bài', feedback: 'Phản hồi' };
const DECISION = { go: 'Go', later: 'Để sau', drop: 'Bỏ' };
const metric = k => S.data?.metric_labels?.[k] ?? k;
const evidenceRef = r => { const at = r.indexOf(':'), kind = at > 0 ? r.slice(0, at) : ''; return REF[kind] ? `${REF[kind]}: ${kind === 'metric' ? metric(r.slice(at + 1)) : r.slice(at + 1)}` : r; };
const productName = id => S.data?.scope?.products?.find(p => p.id === id)?.name ?? id;
const scopeName = d => d.scope.product?.name ?? 'Mọi sản phẩm';
const many = d => !d.scope.product && (d.scope.products?.length ?? 0) >= 2;
const SETTINGS = key => `nest://settings/setup?key=${encodeURIComponent(key)}`;
const draft = text => `nest://new?text=${encodeURIComponent(text.slice(0, 1500))}`;
const RHYTHM = [
  ['company-scoreboard', 'Đọc bảng số', 'Mỗi sáng 06:15'],
  ['company-digest', 'Bản tin cơ hội', 'Thứ Hai 08:30'],
  ['company-review', 'Chấm kết quả quyết định', 'Thứ Hai 08:00'],
  ['company-watch', 'Theo dõi phiên dựng', '30 phút một lần'],
];
const HAND = {
  spawned: ['Phiên dựng đã mở', 1, 'Phiên autopilot đang đọc yêu cầu. Soot kiểm tra mỗi 30 phút; việc đầu tiên nó cần là bạn xác nhận đặc tả.'],
  starting: ['Đang đọc yêu cầu', 1, 'Phiên dựng đang đọc yêu cầu: chưa có việc cần bạn.'],
  queued: ['Chờ tới lượt', 0, 'Kho mã đang có một thay đổi khác chưa phát hành. Soot tự bắt đầu việc này khi thay đổi kia đã phát hành.'],
  asking: ['Chờ bạn trả lời', 1, 'Phiên dựng đang chờ câu trả lời của bạn.'],
  answered: ['Đã trả lời', 1, 'Phiên dựng nhận câu trả lời trong vài phút.'],
  building: ['Đang dựng', 1, 'Soot kiểm tra mỗi 30 phút, bạn chưa phải làm gì.'],
  blocked: ['Dừng giữa chừng', 1, 'Phiên dựng đã dừng và chưa xong. Xem terminal của nó trong Orca, hoặc bấm Chạy lại.'],
  delivered: ['Chờ bạn phát hành', 2, 'Đã dựng, review và QA xong; thay đổi nằm chưa commit trong kho mã. Bạn xem, commit và phát hành.'],
  released: ['Đã phát hành', 3, 'Soot đo kết quả từ ngày phát hành.'],
  dropped: ['Đã dừng', 0, 'Bạn đã dừng việc này.'],
  draft_ready: ['Bản nháp sẵn', 0, 'Soot đã viết yêu cầu nhưng chưa mở được phiên dựng.'],
  no_repo: ['Chưa có kho mã', 0, 'Soot chưa tìm được kho mã của sản phẩm này trên máy. Sửa “Kho mã theo sản phẩm” trong Thiết lập rồi bấm Chạy lại, hoặc giao việc cho người.'],
  task: ['Chờ người làm', 0, 'Đã ghi quyết định và một việc cho người làm.'],
};
// The 5 parts of a product business, the 3 reader awareness levels and the 7 moats, in the founder's words.
const PART = { value: 'Tạo giá trị', marketing: 'Marketing', sales: 'Bán hàng', delivery: 'Giao giá trị', finance: 'Tài chính' };
const AWARE = { unaware: 'Nấc 1 · chưa biết vấn đề', problem: 'Nấc 2 · biết vấn đề, chưa biết cách giải', choosing: 'Nấc 3 · đang chọn mua' };
const AWARE_SHORT = { unaware: 'Nấc 1', problem: 'Nấc 2', choosing: 'Nấc 3' };
const MOAT = { scale: 'Quy mô', network: 'Mạng lưới', counter: 'Định vị ngược', switching: 'Chi phí chuyển đổi', brand: 'Thương hiệu', cornered: 'Nguồn lực độc quyền', process: 'Quy trình' };
const STATUS = { ok: ['Ổn', 'ok', 'ok'], hong: ['Hỏng', 'bad', 'bad'], chua_do: ['Chưa đo', '', 'idle'] };
/** Small tags of an opportunity or a decision: part, awareness (content), moat. A row from before these tags has none: nothing is shown, never guessed. */
const tags = x => [x.part && PART[x.part] ? `Bộ phận: ${PART[x.part]}` : null, x.awareness && AWARE_SHORT[x.awareness] ? AWARE_SHORT[x.awareness] : null, MOAT[x.moat] ? `Hào: ${MOAT[x.moat]}` : null].filter(Boolean);
const tagRow = x => (tags(x).length ? h('div', { class: 'chips' }, tags(x).map(t => h('span', { class: 'chip' }, t))) : null);
const TOPIC = { queued: ['Chờ Writer', ''], handed: ['Đã giao Writer', 'warn'], written: ['Đã viết', 'ok'] };

// ---------- dom ----------
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false && kid !== '') el.append(typeof kid === 'string' ? document.createTextNode(kid) : kid);
  return el;
}
const btn = (text, fn, cls = '', attrs = {}) => h('button', { class: `btn ${cls}`.trim(), type: 'button', disabled: S.busy, onclick: fn, ...attrs }, text);
const linkBtn = (text, link, cls = 'link', attrs = {}) => btn(text, () => open(link), cls, attrs);
const badge = (text, tone = '') => h('span', { class: `badge ${tone}`.trim() }, text);
const lamp = tone => h('span', { class: `lamp ${tone}`.trim(), 'aria-hidden': 'true' });
const small = (text, cls = 'small muted') => h('p', { class: cls }, text);
const jump = id => () => { const el = document.getElementById(id); if (el) { el.scrollIntoView({ block: 'start' }); el.querySelector('button, summary')?.focus({ preventScroll: true }); } };
const sizeTo = (el, prop, pct) => { el.style[prop] = `${Math.max(0, Math.min(100, pct))}%`; return el; };
const sec = (id, title, aside, ...body) => h('section', { id, 'aria-label': title }, h('div', { class: 'sec-h' }, h('h2', {}, title), aside ? h('span', { class: 'small muted' }, aside) : null), ...body);
const empty = (...lines) => h('div', { class: 'empty' }, ...lines);

async function load() {
  // Only the newest view counts: a slow answer for a scope the founder has left is dropped.
  const seq = ++S.seq;
  let data = null, error = '';
  try { data = output(await call('view', viewInput())); }
  catch (e) {
    // The host's transport failures (server off, a gateway error, no answer) read as one plain line.
    const down = ['no_response', 'unavailable', 'busy'].includes(e?.code) || /^http_5\d\d$/.test(e?.code ?? '');
    error = down ? (e.code === 'busy' ? 'Máy chủ đang bận. Đợi một lát rồi bấm Tải lại.' : 'Chưa nhận được trả lời từ máy chủ. Trang giữ nguyên; bấm Tải lại khi máy chủ chạy lại.') : `Máy chủ báo: ${e?.message || e?.code || 'lỗi không rõ'}`;
  }
  if (seq !== S.seq) return false;
  S.error = error;
  if (data) S.data = data;
  return true;
}
async function reload() { if (await load()) render(); }
async function act(op, rest = {}) {
  if (S.busy) return;
  const key = JSON.stringify([op, rest]);
  S.pending = S.pending?.key === key ? S.pending : { key, id: rid('cl', 12) };
  S.busy = true; render();
  try {
    const r = await call('action', { op, request_id: S.pending.id, ...rest }, S.pending.id);
    if (!r.ok && r.error.code === 'no_response') S.notice = 'Chưa chắc việc đã xong: bấm Tải lại để xem.';
    else {
      S.pending = null;
      if (op === 'part_set') { S.edit = null; S.draft = null; }
      try { const o = output(r); S.notice = op === 'sync' ? (o.ok === false ? 'Chưa đọc được số mới.' : 'Đã đọc số mới.') : o.handoff?.note || 'Xong.'; } catch (e) { S.notice = e?.message || 'Không làm được.'; }
      await load();
    }
  } finally { S.busy = false; render(); }
}

// ---------- the one next step ----------
function nextOf(d) {
  const n = d.next, name = scopeName(d), sb = d.scoreboard;
  const task = d.handoffs.find(x => x.opportunity === n.ref) ?? d.handoffs.find(x => x.state === 'task');
  switch (n.code) {
    case 'setup': return n.missing === 'key'
      ? ['warn', 'Chưa có khoá đọc bảng số', 'Đã có địa chỉ bảng số nhưng chưa có “Khoá admin sản phẩm”. Nhập khoá rồi bấm Đọc số ngay.', ['Nhập khoá trong Thiết lập', () => open(SETTINGS('PRODUCT_ADMIN_KEY')), 'primary']]
      : ['warn', `Chưa có bảng số cho ${name}`, 'Nối địa chỉ bảng số của sản phẩm, hoặc để một Soot ghi số mỗi tuần vào bảng của trang này (công cụ Ghi số liệu).', ['Mở Thiết lập', () => open(SETTINGS('SCOREBOARD_URL')), 'primary']];
    case 'key_refused': return ['bad', `Chưa đọc được số mới${d.sync?.since ? ` từ ${dm(d.sync.since)}` : ''}`, `Máy chủ sản phẩm từ chối khoá quản trị. Nhập khoá mới có quyền đọc bảng số; ${sb ? `số bên dưới là của ${dm(sb.from)}–${dm(sb.to)}` : 'chưa có số cũ để hiện'}.`, ['Đổi khoá trong Thiết lập', () => open(SETTINGS('PRODUCT_ADMIN_KEY')), 'primary']];
    case 'no_data': return ['idle', `${name} chưa có số liệu hay cơ hội nào`, `Nối bảng số cho sản phẩm này (mục “Bảng số theo sản phẩm” trong Thiết lập) hoặc để Soot ghi số, rồi bản tin thứ Hai sẽ đưa cơ hội vào đây. Các mục của sản phẩm khác đang được ẩn. ${SWITCH_HINT}`, ['Mở Thiết lập', () => open(SETTINGS('SCOREBOARD_URLS')), 'strong']];
    case 'choose': return ['warn', `${n.n} cơ hội chờ bạn chọn`, 'Chọn Go, Để sau hoặc Bỏ ở từng cơ hội. Soot chỉ bắt đầu dựng sau khi bạn bấm Go.', [`Xem ${n.n} cơ hội`, jump('needs'), 'primary']];
    case 'answer': return ['warn', 'Phiên dựng đang chờ bạn trả lời', 'Nó hỏi một lần trước khi làm (thường là xác nhận đặc tả) và không tự quyết thay bạn.', ['Xem câu hỏi', jump('needs'), 'primary']];
    case 'draft_ready': return ['warn', 'Yêu cầu đã viết, phiên dựng chưa mở', 'Soot chưa mở được phiên autopilot. Xem lý do ở mục Cần bạn rồi bấm Chạy lại.', ['Chạy lại', () => act('retry_handoff', { id: n.ref }), 'primary']];
    case 'no_repo': return ['bad', 'Chưa có kho mã để ghi yêu cầu', 'Soot chưa tìm được kho mã của sản phẩm này trên máy. Sửa “Kho mã theo sản phẩm” trong Thiết lập rồi bấm Chạy lại, hoặc giao việc cho người ở mục Cần bạn.', ['Mở Thiết lập', () => open(SETTINGS('PRODUCT_REPOS')), 'primary']];
    case 'task': return ['warn', `${n.n} việc đã ghi chờ người làm`, 'Máy này không có kho mã, nên sau Go Soot ghi quyết định và yêu cầu. Máy dựng của sản phẩm sẽ tự nhận; chưa có máy dựng thì giao việc cho người trong nhóm, xong thì đánh dấu để Soot đo kết quả từ ngày đó.', ['Giao việc', () => open(taskDraft(task)), 'primary']];
    case 'release_go': return ['warn', 'Bản dựng xong, chờ bạn commit và phát hành', 'Thay đổi đã qua review và QA, nằm chưa commit trong kho mã. Soot không commit hay phát hành thay bạn.', ['Xem bản dựng', jump('needs'), 'primary']];
    case 'building': return ['ok', 'Đang dựng, bạn chưa phải làm gì', 'Soot kiểm tra tiến độ mỗi 30 phút và báo khi phiên dựng hỏi bạn hoặc đã xong.', ['Xem tiến độ', jump('pipeline'), 'strong']];
    case 'sync_failed': return ['bad', 'Chưa đọc được số mới', 'Bảng số không trả lời ở lần đọc gần nhất. Soot thử lại mỗi sáng; bấm Đọc số ngay để thử lại bây giờ.', ['Đọc số ngay', () => act('sync'), 'primary']];
    case 'part_hong': {
      const x = d.parts?.items.find(i => i.part === n.part);
      const move = x && x.pct !== null && x.pct !== undefined ? `${x.label} ${x.pct > 0 ? 'tăng' : 'giảm'} ${nf.format(Math.abs(x.pct))}%` : x ? `${x.label} chưa đạt mục tiêu` : '';
      return ['warn', `Bộ phận ${PART[n.part] ?? n.part} đang hỏng${move ? `: ${move}` : ''}`, 'Không có việc nào khác cần bạn. Xem “Khám 5 bộ phận”: giao người phụ trách, rồi chọn việc sửa đúng bộ phận này.', ['Xem 5 bộ phận', jump('parts'), 'primary']];
    }
    case 'topic_handed': return ['ok', `${n.n} chủ đề đã giao Writer, chưa viết`, 'Bài lên ở lượt viết kế tiếp; bạn không phải làm gì.', ['Xem chủ đề', jump('pipeline'), 'strong']];
    case 'topics': return ['ok', `${n.n} chủ đề đang chờ Writer`, 'Bài sẽ tự lên lịch; bạn không phải làm gì.', ['Xem chủ đề', jump('pipeline'), 'strong']];
    default: return ['ok', 'Không có việc nào cần bạn', 'Soot đang tự chạy. Bản tin cơ hội kế tiếp: thứ Hai 08:30.', ['Xem lịch chạy', () => open(`nest://schedules/${encodeURIComponent(d.soot || 'company-digest')}`), 'strong']];
  }
}
function taskDraft(x) {
  if (!x) return 'nest://new';
  return draft(`Việc cần làm (đã Go trên trang Công ty): ${x.title}.${x.summary ? ` ${x.summary}` : ''} Làm xong thì báo để mình đánh dấu đã xong.`);
}
function nextBar(d) {
  const [tone, title, why, a] = nextOf(d);
  return h('div', { class: `next ${tone === 'warn' || tone === 'bad' ? tone : ''}`.trim(), role: 'status' },
    lamp(tone), h('div', { class: 'body' }, h('span', { class: 'title' }, title), h('span', { class: 'muted' }, why)),
    a ? h('span', { class: 'act' }, btn(a[0], a[1], a[2])) : null);
}

// ---------- header and scope ----------
// The page shows Nest's project (N10): the subtitle names it, and Nest's title bar changes it.
function header(d) {
  const sub = [`Số lúc ${when(d.at)}`, scopeName(d)].join(' · ');
  return h('div', { class: 'head' },
    h('div', {}, h('h1', {}, 'Công ty'), h('p', { class: 'sub muted small' }, sub)),
    h('div', { class: 'row' }, btn('Đọc số ngay', () => act('sync'), 'text'), btn('Tải lại', reload, 'text')));
}
function scopeLine(d) {
  const out = [];
  const lo = d.scope.left_out ?? {};
  const parts = [['cơ hội', lo.opportunities], ['bàn giao', lo.handoffs], ['quyết định', lo.decisions], ['chủ đề', lo.topics]].filter(([, n]) => n).map(([w, n]) => `${n} ${w}`);
  if (d.scope.product && (parts.length || d.scope.unlabeled)) {
    const old = d.scope.unlabeled ? ` ${d.scope.unlabeled} mục cũ chưa gắn sản phẩm chỉ hiện ở Mọi sản phẩm.` : '';
    out.push(h('div', { class: 'notice' }, h('span', {}, `Đang xem ${scopeName(d)}.${parts.length ? ` Không tính ${parts.join(', ')} của sản phẩm khác.` : ''}${old} ${SWITCH_HINT}`)));
  }
  return out;
}

// ---------- Cần bạn ----------
// Most valuable first: value high → low, then the smaller effort, then confidence and signals. A word the digest
// wrote outside the usual scale sits in the middle, never first.
const VALUE_RANK = { high: 3, medium: 2, low: 1 }, EFFORT_RANK = { S: 1, M: 2, L: 3, XL: 4 };
const rankOf = o => [-(VALUE_RANK[String(o.est_value ?? '').trim().toLowerCase()] ?? 1.5), EFFORT_RANK[String(o.est_effort ?? '').trim().toUpperCase()] ?? 2.5, -(Number.isFinite(o.confidence) ? o.confidence : 0), -(Number.isFinite(o.signal_count) ? o.signal_count : 0)];
const byValue = (a, b) => { const x = rankOf(a), y = rankOf(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
/** One opportunity, one line: title, product, value and effort, and Go / Để sau / Bỏ; the why and the measure fold under Chi tiết. */
function oppItem(o, d) {
  const measure = `Đo bằng ${metric(o.target_outcome)}: kỳ vọng ${signed(o.expected_delta)} so với tuần trước, xem lại sau ${o.check_after_days} ngày`;
  const hint = [many(d) && o.product ? productName(o.product) : null, KIND[o.kind] ?? o.kind, o.est_value && `giá trị ${VALUE[o.est_value] ?? o.est_value}`, o.est_effort && `công ${EFFORT[o.est_effort] ?? o.est_effort}`].filter(Boolean).join(' · ');
  const later = o.state === 'later';
  const [go, ...otherGo] = goButtons(o, d);
  return h('div', { class: 'item opp' },
    h('div', { class: 'opp-row' },
      h('div', { class: 'opp-main' }, h('span', { class: 't', title: o.title }, o.title), h('span', { class: 'small muted' }, hint)),
      h('div', { class: 'row opp-acts' }, go,
        later ? null : btn('Để sau', () => act('later', { id: o.ref }), '', { 'aria-label': `Để sau: ${o.title}` }),
        btn('Bỏ', () => act('drop', { id: o.ref }), 'text', { 'aria-label': `Bỏ: ${o.title}` }))),
    h('details', { class: 'opp-more' }, h('summary', {}, 'Chi tiết'),
      h('div', { class: 'stack tight' }, tagRow(o),
        o.pain ? small(`Ai khổ vì gì: ${o.pain}`) : null,
        o.summary ? h('p', {}, o.summary) : null,
        o.kind === 'content' && o.query ? small(`Chủ đề tìm kiếm: ${o.query}`) : null,
        small([measure, Number.isFinite(o.signal_count) && `${o.signal_count} tín hiệu`].filter(Boolean).join(' · ')),
        otherGo.length ? h('div', { class: 'row' }, otherGo) : null,
        (o.evidence_refs ?? []).length ? h('div', { class: 'chips' }, o.evidence_refs.map(r => h('span', { class: 'chip' }, evidenceRef(r)))) : null)));
}
// A product with a project gets both ways to Go; a large one (L, XL) leads with the person, since one unattended team rarely lands it.
function goButtons(o, d) {
  const named = label => ({ 'aria-label': `${label}: ${o.title}` });
  if (o.kind !== 'product') return [btn('Go', () => act('go', { id: o.ref }), 'strong', named('Go'))];
  if (!o.build) { const label = d.setup.build ? 'Go: bắt đầu dựng' : 'Go: ghi thành việc'; return [btn(label, () => act('go', { id: o.ref }), 'strong', named(label))]; }
  const person = strong => btn('Go: giao người làm', () => act('go', { id: o.ref, build: 'person' }), strong ? 'strong' : '', named('Go: giao người làm'));
  const big = ['L', 'XL'].includes(String(o.est_effort ?? '').trim().toUpperCase());
  const soot = btn('Go: Soot dựng', () => act('go', { id: o.ref }), big ? '' : 'strong', named('Go: Soot dựng'));
  return big ? [person(true), soot] : [soot, person(false)];
}
const NEEDS = ['asking', 'delivered', 'task', 'draft_ready', 'no_repo'];
function handoffNeed(x, d) {
  const prod = many(d) && x.product ? badge(productName(x.product)) : null;
  if (x.state === 'asking') {
    const note = () => document.getElementById(`a-${x.opportunity}`)?.value.trim() ?? '';
    return h('div', { class: 'item' },
      h('div', { class: 'item-h' }, lamp('warn'), h('span', { class: 't' }, `Phiên dựng hỏi về “${x.title}”`), prod, badge(HAND.asking[0], 'warn')),
      h('p', {}, x.detail || HAND.asking[2]),
      x.ticket ? small(`Đặc tả và kế hoạch nằm trong ticket ${x.ticket} (bbs dashboard mở được cả hai).`, 'muted') : null,
      h('input', { class: 'input', id: `a-${x.opportunity}`, maxlength: '300', placeholder: 'Góp ý hoặc câu trả lời (bắt buộc khi bấm Góp ý)', 'aria-label': 'Góp ý cho phiên dựng' }),
      h('div', { class: 'row' }, btn('Đồng ý', () => act('answer', { id: x.opportunity, action: 'approve', ...(note() ? { note: note() } : {}) }), 'strong'),
        btn('Góp ý', () => { if (note()) act('answer', { id: x.opportunity, action: 'redirect', note: note() }); else document.getElementById(`a-${x.opportunity}`)?.focus(); }),
        btn('Dừng việc này', () => act('answer', { id: x.opportunity, action: 'drop', ...(note() ? { note: note() } : {}) }), 'text')));
  }
  if (x.state === 'delivered') return h('div', { class: 'item' },
    h('div', { class: 'item-h' }, lamp('warn'), h('span', { class: 't' }, `“${x.title}” đã dựng xong, chờ bạn commit và phát hành`), prod, badge('Việc của bạn', 'warn')),
    small(x.detail || HAND.delivered[2], 'muted'),
    x.repo || x.ticket ? small([x.repo && `Kho mã: ${x.repo}`, x.ticket && `ticket ${x.ticket}`].filter(Boolean).join(' · '), 'muted') : null,
    x.released_at ? small('Bạn đã đánh dấu đã phát hành; Soot ghi nhận ở lượt theo dõi kế tiếp.') : h('div', { class: 'row' }, btn('Đã phát hành', () => act('shipped', { id: x.opportunity }), 'strong')));
  if (x.state === 'task') return h('div', { class: 'item' },
    h('div', { class: 'item-h' }, lamp('warn'), h('span', { class: 't' }, x.title), prod, badge('Việc đã ghi', 'warn')),
    x.summary ? h('p', {}, x.summary) : null,
    small('Đã Go: quyết định đã vào nhật ký. Yêu cầu chờ máy dựng nhận (hoặc người làm); xong thì Soot đo kết quả từ ngày đó.'),
    x.person && x.note ? small(x.note, 'muted') : null,
    h('div', { class: 'row' }, btn('Giao việc', () => open(taskDraft(x)), 'strong'), btn('Đánh dấu đã xong', () => act('task_done', { id: x.opportunity })),
      x.person ? btn('Để Soot dựng', () => act('retry_handoff', { id: x.opportunity }), 'text') : null));
  // draft_ready, no_repo
  return h('div', { class: 'item' },
    h('div', { class: 'item-h' }, lamp(x.state === 'no_repo' ? 'bad' : 'warn'), h('span', { class: 't' }, x.title), prod, badge(HAND[x.state][0], x.state === 'no_repo' ? 'bad' : 'warn')),
    small(x.detail || HAND[x.state][2], 'muted'),
    x.command ? h('code', { class: 'cmd' }, x.command) : null,
    h('div', { class: 'row' }, btn('Chạy lại', () => act('retry_handoff', { id: x.opportunity }), 'strong'), btn('Giao người làm', () => act('to_person', { id: x.opportunity })),
      x.state === 'no_repo' ? linkBtn('Đặt kho mã trong Thiết lập', SETTINGS('PRODUCT_REPOS')) : null));
}
function setupNeed(d) {
  const n = d.next, name = scopeName(d);
  if (n.code === 'setup') return h('div', { class: 'item' },
    h('div', { class: 'item-h' }, lamp('warn'), h('span', { class: 't' }, 'Nối bảng số')),
    small('Hai cách: (1) điền địa chỉ bảng số và khoá admin của sản phẩm trong Thiết lập (nhiều sản phẩm thì mỗi sản phẩm một dòng), hoặc (2) để một Soot ghi số mỗi tuần bằng công cụ “Ghi số liệu”.', 'muted'),
    h('div', { class: 'row' }, btn('Mở Thiết lập', () => open(SETTINGS(n.missing === 'key' ? 'PRODUCT_ADMIN_KEY' : 'SCOREBOARD_URL')), 'strong'),
      linkBtn('Nhờ Đầu mối ghi số', draft(`Mỗi thứ Hai, đọc số tuần trước của ${name} (doanh thu, đăng ký mới, khách trả tiền lần đầu…) rồi ghi vào trang Công ty bằng công cụ company-loop_metrics_record.`), 'text')));
  if (n.code === 'key_refused') return h('div', { class: 'item' },
    h('div', { class: 'item-h' }, lamp('bad'), h('span', { class: 't' }, `Khoá bảng số bị từ chối${d.sync?.since ? ` từ ${dm(d.sync.since)}` : ''}`)),
    small('Soot thử lại mỗi sáng. Đổi khoá xong bấm Đọc số ngay.', 'muted'),
    h('div', { class: 'row' }, btn('Đổi khoá trong Thiết lập', () => open(SETTINGS('PRODUCT_ADMIN_KEY')), 'strong'), btn('Đọc số ngay', () => act('sync'))),
    d.sync?.code ? h('details', {}, h('summary', {}, 'Chi tiết kỹ thuật'), h('p', {}, `${d.sync.code}: ${d.sync.message ?? ''}`)) : null);
  return null;
}
/** With proposals of two or more products: one press narrows the list to a product. */
function oppFilter(proposed) {
  const ids = [...new Set(proposed.map(o => o.product).filter(Boolean))];
  if (ids.length < 2) return null;
  const chip = (id, label, n) => h('button', { class: 'btn text filter', type: 'button', 'aria-pressed': String(S.oppProduct === id), onclick: () => { S.oppProduct = id; render(); } }, `${label} · ${n}`);
  return h('div', { class: 'row filters', role: 'group', 'aria-label': 'Lọc cơ hội theo sản phẩm' },
    chip(null, 'Tất cả', proposed.length), ids.map(id => chip(id, productName(id), proposed.filter(o => o.product === id).length)));
}
function needsSection(d) {
  const all = d.opportunities.filter(o => o.state === 'proposed').sort(byValue);
  if (S.oppProduct && !all.some(o => o.product === S.oppProduct)) S.oppProduct = null;
  const proposed = S.oppProduct ? all.filter(o => o.product === S.oppProduct) : all;
  const later = d.opportunities.filter(o => o.state === 'later').sort(byValue);
  const hand = d.handoffs.filter(x => NEEDS.includes(x.state));
  const items = [setupNeed(d), ...hand.filter(x => x.state !== 'delivered').map(x => handoffNeed(x, d)), ...proposed.map(o => oppItem(o, d)), ...hand.filter(x => x.state === 'delivered').map(x => handoffNeed(x, d))].filter(Boolean);
  const total = items.length + all.length - proposed.length;
  return sec('needs', `Cần bạn${total ? ` · ${total}` : ''}`, all.length ? 'Cơ hội giá trị cao ở trên · Go, Để sau hoặc Bỏ ngay trên dòng' : 'Mỗi mục nói việc gì và làm ở đâu',
    oppFilter(all),
    h('div', { class: 'list' }, items.length ? items : empty(h('span', {}, 'Không có việc nào cần bạn lúc này.'), h('span', { class: 'small' }, 'Bản tin thứ Hai 08:30 sẽ đưa cơ hội mới vào đây.'))),
    later.length ? h('details', { class: 'later' }, h('summary', {}, `Để sau · ${later.length}`), h('div', { class: 'list' }, later.map(o => oppItem(o, d)))) : null);
}

// ---------- scorecard ----------
function delta(t) {
  if (t.pct === null || t.pct === undefined) return h('span', { class: 'was' }, t.previous === null || t.previous === undefined ? 'Chưa có kỳ trước' : `Kỳ trước ${fmt(t.previous, t.unit)}`);
  const up = t.pct > 0 ? 1 : t.pct < 0 ? -1 : 0;
  const tone = !up ? 'flat' : (up > 0) === (t.good !== 'down') ? 'ok' : 'bad';
  return h('span', { class: 'stack tight' }, h('span', { class: `delta ${tone}` }, `${up > 0 ? '▲ tăng' : up < 0 ? '▼ giảm' : '= bằng'} ${nf.format(Math.abs(t.pct))}%${tone === 'bad' ? ' · chưa tốt' : ''}`), h('span', { class: 'was' }, `Kỳ trước ${fmt(t.previous, t.unit)}`));
}
function targetBar(t) {
  if (!Number.isFinite(t.target) || !Number.isFinite(t.value) || t.target === 0) return null;
  const met = t.good === 'down' ? t.value <= t.target : t.value >= t.target;
  const fill = sizeTo(h('span'), 'width', t.good === 'down' ? (t.value > 0 ? (t.target / t.value) * 100 : 100) : (t.value / t.target) * 100);
  return h('div', { class: 'stack tight' }, h('div', { class: `target ${met ? 'met' : ''}`.trim(), role: 'img', 'aria-label': `Mục tiêu ${fmt(t.target, t.unit)}` }, fill),
    h('span', { class: 'small muted' }, `Mục tiêu ${fmt(t.target, t.unit)} · ${met ? 'đã đạt' : `còn ${fmt(Math.abs(t.target - t.value), t.unit)}`}`));
}
function spark(vals) {
  const mn = Math.min(...vals), mx = Math.max(...vals), r = mx - mn || 1;
  return h('div', { class: 'spark', role: 'img', 'aria-label': `Xu hướng ${vals.length} tuần, gần nhất ${nf.format(vals[vals.length - 1])}` },
    vals.map((v, i) => sizeTo(h('span', { class: i === vals.length - 1 ? 'now' : '' }), 'height', 12 + ((v - mn) / r) * 88)));
}
const SOURCE = b => (b.source === 'table' ? `do Soot ghi${b.recorded_source ? ` · ${b.recorded_source}` : ''}` : b.source === 'both' ? 'bảng số sản phẩm và số Soot ghi' : 'bảng số sản phẩm');
const period = b => `${dm(b.from)}–${dm(b.to)}`;
function scorecard(d) {
  if (d.boards) {
    const counted = d.boards.filter(x => !x.none && (x.north || x.tiles?.length)), blank = d.boards.filter(x => !counted.includes(x));
    return sec('scoreboard', 'Bảng số theo sản phẩm', counted.length ? '7 ngày, so với 7 ngày trước' : null,
    counted.length ? h('div', { class: 'list boards' }, counted.map(x => h('div', { class: 'board' },
      h('div', { class: 'stack tight' }, h('span', { class: 'strong' }, x.name), h('span', { class: 'small muted' }, x.none ? 'Chưa có số' : `${period(x)} · ${SOURCE(x)}`)),
      h('div', { class: 'mini' }, [x.north, ...x.tiles].filter(Boolean).map((t, i) => h('div', {}, h('span', { class: 'small muted' }, t.label), h('span', { class: i ? 'strong' : 'strong big' }, fmt(t.value, t.unit)), delta(t))))))) : null,
    blank.length ? h('div', { class: 'card' }, small(`${counted.length ? 'Chưa có số' : 'Chưa sản phẩm nào có số'}: ${blank.map(x => x.name).join(', ')}.`, 'small muted')) : null,
    small(SWITCH_HINT, 'muted'));
  }
  const b = d.scoreboard;
  const head = (aside, ...body) => sec('scoreboard', 'Bảng số', aside, ...body);
  if (!b) {
    // The setup fault is said once, in the next step and its Cần bạn item; here only what will show.
    if (d.next.code === 'setup') return head(null, h('div', { class: 'card empty' }, h('strong', {}, 'Chưa có bảng số'), h('span', {}, 'Số sẽ hiện ở đây khi Soot đọc được kỳ đầu tiên. Nhãn và đơn vị lấy từ chính dữ liệu.')));
    return head(null, h('div', { class: 'card empty' }, h('strong', {}, `${scopeName(d)} chưa có bảng số`),
      h('span', {}, d.scope.product ? `Thêm một dòng “${d.scope.product.id}=<địa chỉ bảng số>” vào “Bảng số theo sản phẩm” trong Thiết lập, hoặc để Soot của sản phẩm này ghi số bằng “Ghi số liệu”.` : 'Soot đọc bảng số mỗi sáng 06:15. Bấm Đọc số ngay để đọc bây giờ.'),
      d.scope.product ? linkBtn('Mở Thiết lập', SETTINGS('SCOREBOARD_URLS'), 'strong') : btn('Đọc số ngay', () => act('sync'), 'strong')));
  }
  const stale = d.sync && d.sync.ok === false;
  const n = b.north;
  const rest = b.tiles.filter(t => t.key !== n?.key);
  return head(`${period(b)}, so với 7 ngày trước · ${SOURCE(b)}`,
    stale ? h('div', { class: 'notice' }, lamp('bad'), h('div', { class: 'stack tight' }, h('span', {}, `Chưa cập nhật từ ${dm(d.sync.since || d.sync.at)}. Số dưới đây là của ${period(b)}.`),
      d.sync.code ? h('details', {}, h('summary', {}, 'Chi tiết kỹ thuật'), h('p', {}, `${d.sync.code}: ${d.sync.message ?? ''}`)) : null)) : null,
    n ? h('div', { class: 'card north' }, h('div', { class: 'stack tight' }, h('span', { class: 'small muted' }, `Chỉ số chính · ${n.label}`), h('span', { class: 'v' }, fmt(n.value, n.unit)), delta(n), targetBar(n)), n.trend ? spark(n.trend) : null) : null,
    rest.length ? h('div', { class: 'tiles' }, rest.map(t => h('div', { class: 'card tile' }, h('span', { class: 'small muted' }, t.label), h('span', { class: 'v' }, fmt(t.value, t.unit)), delta(t), targetBar(t)))) : null,
    b.source !== 'table' && (!b.cohorts || !b.plans) ? h('details', {}, h('summary', {}, `${!b.cohorts && !b.plans ? 'Nhóm người dùng và gói' : !b.cohorts ? 'Nhóm người dùng' : 'Gói'}: chưa có`), h('p', {}, 'Bảng số chưa trả số theo tuần đăng ký (cohorts) hoặc theo gói (plans); bản tin dùng những gì đang có.')) : null);
}

// ---------- 5 parts ----------
function partRow(x, d) {
  const [word, tone, lampTone] = STATUS[x.status] ?? STATUS.chua_do;
  const editing = S.edit === x.part;
  const owner = x.team_name || x.team;
  const view = h('div', { class: 'item' },
    h('div', { class: 'item-h' }, lamp(lampTone), h('span', { class: 't' }, x.name), badge(word, tone), x.chua_giao ? badge('Chưa giao', 'warn') : null),
    small(`Phụ trách: ${owner || 'chưa giao'}`),
    x.metric ? h('div', { class: 'row part-metric' }, h('span', { class: 'small muted' }, x.label), h('span', { class: 'strong' }, fmt(x.value, x.unit)), x.value === null ? null : delta(x)) : small('Chưa chọn số liệu để đo bộ phận này.'),
    x.promise ? small(`Lời hứa: ${x.promise}`, 'small') : null,
    editing ? null : h('div', { class: 'row' }, btn('Đổi', () => { S.edit = x.part; S.draft = null; render(); }, 'text')));
  if (editing) view.append(partForm(x, d));
  return view;
}
function partForm(x, d) {
  const p = d.parts, dr = S.draft ?? {};
  const id = k => `p-${x.part}-${k}`;
  const opt = (value, label, on) => h('option', { value, selected: on }, label);
  const teams = p.teams ?? [];
  const owner = teams.length
    ? h('select', { class: 'input', id: id('team'), 'aria-label': 'Đội phụ trách' }, opt('', 'Chưa giao', !(dr.team ?? x.team)), teams.map(t => opt(t.id, t.name, (dr.team ?? x.team) === t.id)))
    : h('input', { class: 'input', id: id('team'), maxlength: '60', placeholder: 'Tên người hoặc đội phụ trách', 'aria-label': 'Người hoặc đội phụ trách', value: dr.team_name ?? x.team_name ?? '' });
  const metrics = h('select', { class: 'input', id: id('metric'), 'aria-label': 'Số liệu đo' }, opt('', 'Mặc định', !(dr.metric ?? (x.custom ? x.metric : ''))), p.metrics.map(m => opt(m.key, m.label, (dr.metric ?? (x.custom ? x.metric : '')) === m.key)));
  const promise = h('input', { class: 'input', id: id('promise'), maxlength: '120', placeholder: 'Lời hứa ngắn, giữ mỗi ngày (ví dụ: chương mới trước 8 giờ)', 'aria-label': 'Lời hứa', value: dr.promise ?? x.promise ?? '' });
  const save = () => {
    const v = k => document.getElementById(id(k))?.value ?? '';
    const team = v('team'), metric = v('metric');
    // team_name is capped at 60 characters by the tool; a long stage label is cut, not refused.
    const name = (teams.length ? (teams.find(t => t.id === team)?.name ?? '') : team.trim()).slice(0, 60);
    S.draft = { team: teams.length ? team : undefined, team_name: teams.length ? undefined : name, metric, promise: v('promise') };
    const good = p.metrics.find(m => m.key === metric)?.good;
    // The id is the team, the name is what the page shows; an empty string clears the field.
    act('part_set', { product: p.product, part: x.part, ...(teams.length ? { team, team_name: name } : { team: '', team_name: name }), metric, ...(good ? { good } : { good: '' }), promise: v('promise').trim() });
  };
  return h('div', { class: 'part-form stack' },
    h('label', { class: 'small muted' }, 'Ai phụ trách'), owner,
    h('label', { class: 'small muted' }, 'Đo bằng số liệu nào'), metrics,
    h('label', { class: 'small muted' }, 'Lời hứa (tuỳ chọn)'), promise,
    h('div', { class: 'row' }, btn('Lưu', save, 'strong'), btn('Huỷ', () => { S.edit = null; S.draft = null; render(); }, 'text')));
}
function partsSection(d) {
  const p = d.parts;
  if (!p) return null;
  const bad = p.items.filter(x => x.status === 'hong').length, loose = p.items.filter(x => x.chua_giao).length;
  const aside = [bad ? `${bad} bộ phận hỏng` : null, loose ? `${loose} chưa giao` : null].filter(Boolean).join(' · ') || 'Mỗi bộ phận có người phụ trách và một số liệu';
  return sec('parts', 'Khám 5 bộ phận', aside, h('div', { class: 'list' }, p.items.map(x => partRow(x, d))));
}

// ---------- after Go ----------
function steps(x) {
  if (x.state === 'task') return h('div', { class: 'steps' }, h('span', { class: 'done' }, 'Đã Go'), h('span', { class: 'now' }, 'Chờ người làm'), h('span', {}, 'Xong'));
  const at = HAND[x.state]?.[1] ?? 0;
  return h('div', { class: 'steps' }, ['Đã Go', 'Đang dựng', 'Chờ bạn phát hành', 'Đã phát hành'].map((s, i) => h('span', { class: i < at ? 'done' : i === at ? 'now' : '' }, s)));
}
function pipeItem(x, d) {
  // A handoff opened for bbs:team before autopilot took over: Soot no longer reads it, the founder closes it.
  const old = !!x.team_id && x.state !== 'released';
  const tech = [x.ticket && `Ticket ${x.ticket}`, x.repo && `Kho mã ${x.repo}`, x.requirement_path && `Yêu cầu ${x.requirement_path}`, old && `Đội bbs:team ${x.team_id}`].filter(Boolean);
  const live = ['spawned', 'starting', 'building', 'answered', 'blocked', 'queued'].includes(x.state) && !x.released_at;
  const stopped = x.state === 'blocked' && !old;
  return h('div', { class: 'item' },
    h('div', { class: 'item-h' }, h('span', { class: 't' }, x.title), many(d) && x.product ? badge(productName(x.product)) : null, ['blocked', 'queued', 'dropped'].includes(x.state) ? badge(HAND[x.state][0], x.state === 'blocked' ? 'bad' : '') : null),
    steps(x),
    small(x.state === 'released' && x.released_at ? `Xong ngày ${dm(x.released_at)}. Soot đo kết quả từ ngày đó.` : x.released_at ? 'Bạn đã đánh dấu đã phát hành; Soot ghi nhận ở lượt theo dõi kế tiếp.' : old ? 'Việc này giao cho bbs:team trước đây; Soot không còn theo dõi đội đó. Phát hành xong thì bấm Đã phát hành.' : x.detail || HAND[x.state]?.[2] || ''),
    live ? h('div', { class: 'row' }, stopped ? btn('Chạy lại', () => act('retry_handoff', { id: x.opportunity }), 'strong') : null,
      (stopped || x.state === 'queued') ? btn('Giao người làm', () => act('to_person', { id: x.opportunity })) : null,
      old || x.state === 'blocked' ? btn('Đã phát hành', () => act('shipped', { id: x.opportunity })) : null) : null,
    tech.length || live ? h('details', {}, h('summary', {}, 'Chi tiết kỹ thuật'), tech.map(t => h('p', {}, t)),
      x.command ? h('code', { class: 'cmd' }, x.command) : null,
      live && d.setup.build ? h('div', { class: 'row' }, h('input', { class: 'input', id: `t-${x.opportunity}`, placeholder: x.ticket ? `Ticket: ${x.ticket}` : 'Mã ticket bbs (nếu Soot chưa có)', 'aria-label': 'Mã ticket bbs' }),
        btn('Gắn', () => { const v = document.getElementById(`t-${x.opportunity}`)?.value.trim(); if (v) act('link_ticket', { id: x.opportunity, ticket: v }); }, 'text')) : null) : null);
}
function pipeline(d) {
  const build = d.setup.build;
  const rows = d.handoffs.filter(x => !NEEDS.includes(x.state) || !build);
  const topics = (d.topics ?? []).filter(t => t.state !== 'written').slice(0, 8);
  // Nothing after Go yet: no section (the decision log below says there is none).
  if (!rows.length && !topics.length) return null;
  return sec('pipeline', build ? 'Đang dựng' : 'Việc sau Go', build ? null : 'Chưa nối đội dựng · Go ghi quyết định và một việc',
    rows.length ? h('div', { class: 'list' }, rows.map(x => pipeItem(x, d))) : null,
    topics.length ? h('div', { class: 'list' }, topics.map(t => h('div', { class: 'item' }, h('div', { class: 'item-h' }, h('span', { class: 't' }, `Chủ đề: ${t.query}`), badge(TOPIC[t.state]?.[0] ?? t.state, TOPIC[t.state]?.[1] ?? '')),
      t.state === 'handed' && t.until ? small(`Chưa có bài; quá ${dm(t.until)} vẫn chưa viết thì chủ đề quay lại hàng chờ.`) : null))) : null);
}

// ---------- decisions ----------
const TOPIC_WAIT = { queued: 'chủ đề chờ Writer', handed: 'đã giao Writer, chưa có bài', written: 'đã có bài, chưa lên kênh' };
/** Whole days from one ISO time to another (the snapshot's), or null. */
const daysBetween = (from, to) => { const a = at(from), b = at(to); return a && b ? Math.max(0, Math.floor((b - a) / 86400000)) : null; };
function verdict(x, d) {
  if (x.verdict === 'hit' || x.verdict === 'miss') return badge(`${x.verdict === 'hit' ? 'Trúng' : 'Trượt'} · ${signed(x.actual_delta)}`, x.verdict === 'hit' ? 'ok' : 'bad');
  if (x.verdict === 'unmeasured') return badge('Không đo được');
  if (x.verdict !== 'waiting') return '';
  if (x.check_at) return badge(`Chờ đo đến ${dm(x.check_at)}`);
  const task = x.handoff === 'task' || d.handoffs.some(y => y.opportunity === x.ref && y.state === 'task');
  // Before it can be measured a Go waits on its post (content) or its release (product): how long, and at which step.
  const days = daysBetween(x.at, d.at);
  const where = 'topic' in x ? (TOPIC_WAIT[x.topic] ?? 'chưa có chủ đề') : 'handoff' in x ? (HAND[x.handoff]?.[0]?.toLowerCase() ?? 'chưa bàn giao') : null;
  const place = x.topic === 'queued' || x.topic === 'handed' ? 'pipeline' : x.handoff ? (NEEDS.includes(x.handoff) ? 'needs' : 'pipeline') : null;
  return h('div', { class: 'stack tight' },
    badge(task ? 'Chờ làm xong' : x.from === 'release' ? 'Chờ phát hành' : 'Chờ đăng bài', days !== null && days >= 7 ? 'warn' : ''),
    days !== null || where ? h('span', { class: 'small muted' }, [days !== null ? (days ? `đã ${days} ngày` : 'từ hôm nay') : null, where].filter(Boolean).join(' · ')) : null,
    place ? btn('Xem chỗ đang chờ', jump(place), 'link', { 'aria-label': `Xem chỗ “${x.title}” đang chờ` }) : null);
}
function decisions(d) {
  const r = d.hit_rate ?? {};
  const moats = Object.entries(d.moats ?? {}).filter(([k]) => MOAT[k]).map(([k, n]) => `${MOAT[k]} ${n}`);
  return sec('decisions', 'Quyết định và kết quả', r.measured ? `Trúng ${r.hits}/${r.measured} (${Math.round(r.rate * 100)}%) · trúng là đạt ít nhất nửa mức kỳ vọng` : 'Chưa đo được quyết định nào',
    moats.length ? small(`Hào đang xây: ${moats.join(' · ')}`) : null,
    d.decisions.length ? h('div', { class: 'list scroll' }, h('table', { class: 'rows' },
      h('thead', {}, h('tr', {}, ['Ngày', 'Quyết định', 'Cơ hội', ...(many(d) ? ['Sản phẩm'] : []), 'Kỳ vọng', 'Kết quả'].map(t => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, d.decisions.map(x => h('tr', {}, h('td', {}, dm(x.at)), h('td', {}, `${DECISION[x.decision] ?? x.decision} · ${x.by === 'soot' ? 'Soot' : 'bạn'}`), h('td', {}, x.title, tagRow(x)),
        ...(many(d) ? [h('td', {}, x.product ? productName(x.product) : 'Chưa gắn')] : []),
        h('td', {}, x.target_outcome ? `${metric(x.target_outcome)} ${signed(x.expected_delta ?? 0)}` : ''), h('td', {}, verdict(x, d)))))))
      : h('div', { class: 'list' }, empty(h('span', {}, 'Chưa có quyết định nào. Bản tin đầu tiên chạy thứ Hai 08:30.'))));
}

// ---------- side ----------
function side(d) {
  const hl = d.health;
  const teams = hl?.runtime?.via === 'teams';
  const stage = st => {
    const state = st.unused ? 'idle' : st.external ? 'idle' : st.starving?.length ? 'warn' : st.last_run?.status === 'failed' ? 'bad' : 'ok';
    const word = st.unused ? 'chưa dùng' : st.external ? 'máy chủ riêng' : st.starving?.length ? `${st.starving.length} nguồn thiếu` : st.last_run?.status === 'failed' ? 'lần chạy lỗi' : 'đủ nguồn';
    const last = st.external ? 'Chạy trên máy chủ riêng của nhóm; lần chạy và mức dùng AI nằm ở đó.' : st.unused ? 'Chưa nối kho mã của sản phẩm nên bước này không chạy.' : st.last_run ? `${st.last_run.name} · ${when(st.last_run.at)}` : 'Chưa có lần chạy nào.';
    const ai = !st.external && !st.unused && Number.isFinite(st.tokens_7d) ? ` · Mức dùng AI 7 ngày: ${nf.format(st.tokens_7d)} token` : '';
    return h('div', { class: 'item' },
      h('div', { class: 'item-h' }, lamp(state), h('span', { class: 't' }, st.label), badge(word, state === 'warn' || state === 'bad' ? state : '')),
      small(last + ai), (st.starving ?? []).map(i => h('p', { class: 'small' }, `${i.label}: ${i.detail || 'chưa có'}`)),
      !st.external && !st.unused && (teams || st.last_run?.schedule) ? h('div', { class: 'row' }, teams ? linkBtn('Xem đội', `nest://team/${encodeURIComponent(st.key)}`, 'link', { 'aria-label': `Xem đội ${st.label}` }) : null, st.last_run?.schedule ? linkBtn('Lịch chạy', `nest://schedules/${encodeURIComponent(st.last_run.schedule)}`, 'link', { 'aria-label': `Lịch chạy của ${st.label}` }) : null) : null);
  };
  const e = hl?.effort ?? {};
  return h('div', { class: 'stack gap' },
    sec('rhythm', 'Nhịp tuần', null, h('div', { class: 'card' }, h('ul', { class: 'rhythm' }, RHYTHM.map(([id, what, at]) => h('li', {}, h('span', { class: 'stack tight' }, h('span', { class: 'strong' }, what), h('span', { class: 'small muted' }, at)), linkBtn('Lịch chạy', `nest://schedules/${id}`, 'link', { 'aria-label': `Lịch chạy: ${what}` })))))),
    sec('loop', 'Vòng lặp', hl ? `Số lúc ${when(hl.at)}${hl.age_h > 30 ? ' · đã cũ' : ''}` : null,
      !hl ? h('div', { class: 'list' }, empty(h('span', {}, 'Chưa có số về vòng lặp.'), h('span', { class: 'small' }, 'Soot cập nhật mỗi sáng; chưa có nghĩa là các bước chưa chạy lần nào.'))) : [
        d.scope.product && hl.split === 'shared' ? small('Vòng lặp chung cho mọi sản phẩm của máy chủ: chưa tách được theo sản phẩm.') : null,
        hl.split === 'product' && hl.left_out ? small(`Không tính ${hl.left_out} đội của sản phẩm khác.`) : null,
        h('div', { class: 'list' }, hl.stages.length ? hl.stages.map(stage) : empty(h('span', {}, 'Không có đội nào của sản phẩm này.')))]),
    hl ? sec('effort', 'Công sức của bạn · 7 ngày', null, h('div', { class: 'card stack' },
      h('p', {}, [`${e.decisions_tapped_7d ?? 0} quyết định`, e.chat_instructions_7d != null ? `${e.chat_instructions_7d} lần nhắn Soot` : null, e.cards_open != null ? `${e.cards_open} thẻ Cần bạn đang mở` : null].filter(Boolean).join(' · ')),
      e.median_answer_s != null ? small(`Chờ trả lời trung vị ${Math.round(e.median_answer_s)} giây.`) : null, e.note ? small(e.note) : null,
      linkBtn('Mở Hộp thư', 'nest://inbox'))) : null);
}

// ---------- page ----------
function render() {
  const root = document.getElementById('app');
  root.replaceChildren();
  if (S.error) {
    root.append(h('div', { class: 'head' }, h('h1', {}, 'Công ty')),
      h('div', { class: 'next bad', role: 'alert' }, lamp('bad'), h('div', { class: 'body' }, h('span', { class: 'title' }, 'Chưa tải được trang Công ty'), h('span', { class: 'muted' }, S.error)), h('span', { class: 'act' }, btn('Tải lại', reload, 'primary'))),
      S.data ? small(`Số cũ lúc ${when(S.data.at)} vẫn còn: bấm Tải lại để xem tiếp.`) : '');
    return;
  }
  const d = S.data;
  if (!d) { root.append(h('p', { class: 'muted' }, 'Đang tải…')); return; }
  // "N cơ hội chờ bạn chọn" is the Cần bạn heading right below: no banner repeats it.
  root.append(header(d), ...scopeLine(d), d.next.code === 'choose' ? '' : nextBar(d),
    S.notice ? h('p', { class: 'small muted', role: 'status' }, S.notice) : '',
    h('div', { class: 'grid' }, h('div', { class: 'stack gap' }, needsSection(d), scorecard(d), partsSection(d), pipeline(d), decisions(d)), side(d)));
}

async function start() {
  if (S.started) return;
  S.started = true;
  await reload();
}
window.parent.postMessage({ v: 2, type: 'ready' }, '*');
render();
})();
