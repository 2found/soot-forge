// Cách vận hành (small-business): how the product runs, a row for each flow, with how it goes right now. `view` is what a
// Soot wrote (flow_view); `now` is what the runtime knows of the team (source attention): its repeats and what waits. The
// rows stand even when `now` cannot be read, and the page says so. Changing a flow, or this page, is asked of the team.
'use strict';
(() => {
const W = words, $ = id => document.getElementById(id), el = (...a) => soot.el(...a);
const D = drawing({ make: el, faces, words, doc: document });
const PAGE = '#page'; // the form of the whole page; a flow's id never has this sign
const S = { view: null, now: null, open: null, only: 'all', form: null, asked: null, busy: false, history: false, list: false };

const say = (text, error = false) => { $('state').textContent = text; $('state').className = error ? 'error' : 'muted'; };
const show = (id, ...kids) => { const n = $(id), list = kids.flat().filter(Boolean); n.hidden = !list.length; n.replaceChildren(...list); };
const button = (label, cls, run) => el('button', { type: 'button', class: cls, onclick: run, ...(S.busy ? { disabled: true } : {}) }, label);

/** One ask at a time, in the owner's own thread with the team; its answer stays on the page, where it was asked. */
async function ask(message, flow = null) {
  if (S.asked?.busy) return;
  const mine = S.asked = { busy: true, flow }; S.form = null; draw();
  const seen = s => { if (s?.conversation_id) mine.chat = s.conversation_id; };
  try { const done = await soot.ask(message, { onState: seen }); seen(done); Object.assign(mine, { busy: false, reply: String(done?.reply?.text ?? '').trim() || W.ASKED }); }
  catch (e) { seen(e); Object.assign(mine, { busy: false, failed: e?.code === 'unsupported' ? W.ASK_OLD : W.ASK_FAILED }); }
  await load();
}
const openChat = () => soot.open(S.asked?.chat ? `soot://conversation/${S.asked.chat}` : 'soot://team');
const answer = flow => {
  const a = S.asked;
  if (!a || a.flow !== flow) return null;
  return el('div', { class: 'reply', role: 'status' }, a.busy ? el('p', { class: 'muted' }, W.ASKING) : el('p', { class: a.failed ? 'error' : 'raw' }, a.failed ?? a.reply),
    el('div', { class: 'buttons' }, button('Mở trò chuyện', '', openChat), a.busy ? null : button('Đóng', 'quiet', () => { S.asked = null; draw(); })));
};

/** Words for the team, about one flow or the page: closed it is one button. */
function form(key, { label, hint, send: says, make }) {
  if (!S.view.can_act || S.asked?.busy) return null;
  if (S.form !== key) return el('div', { class: 'buttons after' }, button(label, 'quiet', () => { S.form = key; draw(); $('note')?.focus(); }));
  const text = el('textarea', { id: 'note', maxlength: '1000', 'aria-label': label, placeholder: hint });
  const send = () => { const note = text.value.trim(); if (note) ask(make(note), key === PAGE ? null : key); else text.focus(); };
  text.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } });
  return el('div', { class: 'reply' }, text, el('div', { class: 'buttons' }, button(says, 'primary', send), button('Thôi', 'quiet', () => { S.form = null; draw(); })));
}
const change = f => form(f.id, { label: 'Đổi cách làm', send: 'Nhờ đội đổi', hint: 'Muốn đổi gì? Ví dụ: gửi bản tổng hợp cho mình trước khi đăng.', make: note => W.CHANGE(f, note) });
const adapt = () => form(PAGE, { label: 'Nhờ đội chỉnh trang này', send: 'Nhờ đội chỉnh', hint: 'Muốn thấy thêm gì? Ví dụ: thêm mục Chi phí ở mỗi luồng, hoặc một trang riêng cho luồng đặt hàng.', make: W.ADAPT });

/** Nobody drew it yet: one sentence, one button, and what already runs so the page is of use at once. */
function first() {
  const rows = model.sketch(S.now?.runs);
  show('first', el('div', { class: 'first' }, el('h2', {}, 'Xem sản phẩm của bạn vận hành thế nào'),
    el('p', { class: 'muted' }, 'Đội đọc việc đang chạy rồi viết thành từng dòng: khi nào, đội làm gì, bạn quyết gì, kết quả ra sao.'),
    S.view.can_act && !S.asked?.busy ? el('div', { class: 'buttons' }, button('Nhờ đội viết ra', 'primary', () => ask(W.DRAW(model.facts(S.now?.runs))))) : null, answer(null)),
  rows.length ? el('section', { class: 'sketch' }, el('h2', {}, 'Đang tự chạy'), el('ul', {}, ...D.sketch(rows))) : null);
}

function notes(m) {
  const rows = [];
  const row = (tone, text, ...more) => rows.push(el('li', { class: tone }, el('span', { class: 'grow' }, text), ...more));
  if (m.missing.length || m.gone.length) {
    const said = [m.missing.length ? `${m.missing.length} việc lặp lại chưa có ở đây` : '', m.gone.length ? `${m.gone.length} luồng có việc không còn chạy` : ''].filter(Boolean).join(', ');
    row('', said, m.missing.length ? button(S.list ? 'Ẩn' : 'Xem', 'quiet', () => { S.list = !S.list; draw(); }) : null,
      S.view.can_act && !S.asked?.busy ? button('Nhờ đội cập nhật', '', () => ask(W.REDRAW(said))) : null);
    if (S.list) rows.push(el('li', {}, el('ul', { class: 'repeats' }, ...m.missing.map(r => D.repeat({ ...r, now: model.stateOf(r) }, link => soot.open(link))))));
  }
  show('notes', rows.length ? el('ul', { class: 'rows' }, ...rows) : null, answer(null));
}

const press = id => { S.open = S.open === id ? null : id; draw(); $(`flow-${id}`)?.querySelector('button')?.focus(); };

async function restore(revision) {
  S.busy = true; draw();
  try { await soot.run('act', { op: 'restore', revision, expect_revision: S.view.revision }); say('Đã dùng lại bản này.'); S.history = false; }
  catch (e) { say(e?.code === 'stale' ? 'Trang vừa đổi. Xem lại rồi bấm lại nếu vẫn muốn.' : 'Chưa đổi được bản. Thử lại.', true); }
  S.busy = false; await load(true);
}
function foot() {
  const v = S.view, by = v.by === 'person' ? 'bạn' : S.now?.runs?.members.find(m => m.id === v.by)?.name ?? 'đội';
  show('foot', el('p', { class: 'small muted' }, `Bản ${v.revision}, ${by} lưu ${W.day(v.at)}.`),
    S.form === PAGE ? adapt() : el('div', { class: 'buttons' }, adapt(), v.history.length ? button(S.history ? 'Ẩn các bản trước' : 'Các bản trước', 'quiet', () => { S.history = !S.history; draw(); }) : null),
    S.history ? el('ul', { class: 'rows' }, ...v.history.map(h => el('li', {}, el('span', { class: 'grow' }, `Bản ${h.revision} · ${W.day(h.at)} · ${h.flows} luồng`), v.can_act ? button('Dùng lại bản này', '', () => restore(h.revision)) : null))) : null);
}

function draw() {
  if (!S.view) return;
  // A redraw while the owner types would take their words away.
  const typed = $('note')?.value, at = typed === undefined ? null : [$('note').selectionStart, $('note').selectionEnd], focused = document.activeElement === $('note');
  if (!S.view.exists) { for (const id of ['head', 'notes', 'flows', 'foot']) show(id); first(); return; }
  show('first');
  const m = model.build(S.view.map, S.now);
  const ONLY = { all: [`Cả ${m.flows.length} luồng`, m.flows], wrong: [`${m.wrong.length} vừa bị lỗi`, m.wrong], gaps: [`${m.gaps.length} còn hở`, m.gaps] };
  if (!ONLY[S.only][1].length) S.only = 'all';
  const kept = new Set(ONLY[S.only][1]), choices = Object.entries(ONLY).filter(([, [, l]]) => l.length);
  show('head', el('div', { class: 'head-row' }, el('h1', { class: 'title' }, m.title), m.total ? button(`${m.total} việc chờ bạn`, 'waiting', () => soot.open('soot://needs')) : null), m.summary ? el('p', { class: 'muted' }, m.summary) : null,
    choices.length > 1 ? el('div', { class: 'only', role: 'group', 'aria-label': 'Xem' }, ...choices.map(([k, [label]]) => el('button', { type: 'button', class: k, 'aria-pressed': String(S.only === k), onclick: () => { S.only = k; draw(); } }, label))) : null);
  notes(m);
  show('flows', ...D.rows(m, f => kept.has(f), f => ({ at: S.open === f.id, press, open: link => soot.open(link), more: answer(f.id) ?? change(f) })));
  foot();
  if (typed !== undefined && $('note')) { $('note').value = typed; if (focused) { $('note').focus(); $('note').setSelectionRange(...at); } }
}

async function load(keep = false) {
  const [view, now] = await Promise.allSettled([soot.view('view'), soot.view('now')]);
  if (view.status === 'rejected') { say(S.view ? 'Chưa đọc lại được. Đang hiện lần đọc trước.' : 'Chưa đọc được trang này. Mở lại tab này để thử lại.', true); draw(); return; }
  S.view = view.value; if (now.status === 'fulfilled') S.now = now.value;
  if (!keep) say(now.status === 'rejected' && S.view.exists ? 'Chưa đọc được việc đang chạy. Các dòng vẫn đúng, chỉ thiếu trạng thái.' : '');
  draw();
}
soot.ready(() => { const last = soot.cached('view'); if (last) { S.view = last; S.now = soot.cached('now') ?? null; say(''); draw(); } });
soot.live(() => load());
})();
