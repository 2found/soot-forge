// Cách vận hành (small-business): how the product runs, stage by stage, with what is so right now. `view` is the map a Soot
// wrote (flow_view); `now` is what the runtime knows of the team (source attention): its repeats and what waits. The page
// draws the map even when `now` cannot be read, and says so. Changing how a flow runs is asked of the team, in words.
'use strict';
(() => {
const W = words, $ = id => document.getElementById(id), el = (...a) => soot.el(...a);
const D = drawing({ make: el, faces, words, doc: document });
const NARROW = 860; // the board is a list of stages below this width (app.css)
const S = { view: null, now: null, at: {}, flow: null, all: false, narrow: document.body.clientWidth < NARROW, form: null, asked: null, busy: false, history: false, list: false };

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

function form(f) {
  if (!S.view.can_act) return null;
  if (S.form !== f.id) return el('div', { class: 'buttons after' }, button('Đổi cách làm', 'quiet', () => { S.form = f.id; draw(); $('note')?.focus(); }));
  const text = el('textarea', { id: 'note', maxlength: '1000', 'aria-label': 'Muốn đổi gì', placeholder: 'Muốn đổi gì? Ví dụ: gửi bản tổng hợp cho mình trước khi đăng.' });
  const send = () => { const note = text.value.trim(); if (note) ask(W.CHANGE(f, note), f.id); else text.focus(); };
  text.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } });
  return el('div', { class: 'reply' }, text, el('div', { class: 'buttons' }, button('Nhờ đội đổi', 'primary', send), button('Thôi', 'quiet', () => { S.form = null; draw(); })));
}

/** Nobody drew it yet: one sentence, one button, and what already runs so the page is of use at once. */
function first() {
  const rows = model.sketch(S.now?.runs);
  show('first', el('div', { class: 'first' }, el('h2', {}, 'Xem sản phẩm của bạn vận hành thế nào'),
    el('p', { class: 'muted' }, 'Đội đọc việc đang chạy rồi vẽ thành bản đồ: ai làm bước nào, khi nào, chỗ nào cần bạn, khách nhận được gì.'),
    S.view.can_act && !S.asked?.busy ? el('div', { class: 'buttons' }, button('Nhờ đội vẽ', 'primary', () => ask(W.DRAW))) : null, answer(null)),
  rows.length ? el('section', { class: 'sketch' }, el('h2', {}, 'Đang tự chạy'), el('ul', {}, ...D.sketch(rows))) : null);
}

function notes(m) {
  const rows = [];
  const row = (tone, text, ...more) => rows.push(el('li', { class: tone }, el('span', { class: 'grow' }, text), ...more));
  if (m.total) row('mine', `${m.total} việc đang chờ bạn`, button('Mở Cần bạn', '', () => soot.open('soot://needs')));
  if (m.missing.length || m.gone.length) {
    const said = [m.missing.length ? `${m.missing.length} việc lặp lại chưa có trên bản đồ` : '', m.gone.length ? `${m.gone.length} luồng có việc không còn chạy` : ''].filter(Boolean).join(', ');
    row('', said, m.missing.length ? button(S.list ? 'Ẩn' : 'Xem', 'quiet', () => { S.list = !S.list; draw(); }) : null,
      S.view.can_act && !S.asked?.busy ? button('Nhờ đội cập nhật', '', () => ask(W.REDRAW(said))) : null);
    if (S.list) rows.push(el('li', {}, el('ul', { class: 'repeats' }, ...m.missing.map(r => D.repeat({ ...r, now: model.stateOf(r) }, link => soot.open(link))))));
  }
  show('notes', rows.length ? el('ul', { class: 'rows' }, ...rows) : null, answer(null));
}

/** A flow chosen on the board opens under it; chosen again in the list of a narrow page, it closes. */
function go(id) {
  S.flow = S.narrow && S.flow === id ? null : id; draw();
  const n = S.flow && $(`flow-${S.flow}`);
  if (!n) return;
  n.querySelector('h3').focus({ preventScroll: true });
  n.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
}
const pick = (id, i) => { S.at[id] = S.at[id] === i ? null : i; draw(); };

async function restore(revision) {
  S.busy = true; draw();
  try { await soot.run('act', { op: 'restore', revision, expect_revision: S.view.revision }); say('Đã dùng lại bản này.'); S.history = false; }
  catch (e) { say(e?.code === 'stale' ? 'Bản đồ vừa đổi. Xem lại rồi bấm lại nếu vẫn muốn.' : 'Chưa đổi được bản. Thử lại.', true); }
  S.busy = false; await load(true);
}
function foot() {
  const v = S.view, by = v.by === 'person' ? 'bạn' : S.now?.runs?.members.find(m => m.id === v.by)?.name ?? 'đội';
  show('foot', el('p', { class: 'small muted' }, `Bản ${v.revision}, ${by} lưu ${W.day(v.at)}.`),
    el('div', { class: 'buttons' }, v.can_act && !S.asked?.busy ? button('Nhờ đội vẽ lại', 'quiet', () => ask(W.DRAW)) : null, v.history.length ? button(S.history ? 'Ẩn các bản trước' : 'Các bản trước', 'quiet', () => { S.history = !S.history; draw(); }) : null),
    S.history ? el('ul', { class: 'rows' }, ...v.history.map(h => el('li', {}, el('span', { class: 'grow' }, `Bản ${h.revision} · ${W.day(h.at)} · ${h.flows} luồng`), v.can_act ? button('Dùng lại bản này', '', () => restore(h.revision)) : null))) : null);
}

function draw() {
  if (!S.view) return;
  // A redraw while the owner types would take their words away.
  const typed = $('note')?.value, at = typed === undefined ? null : [$('note').selectionStart, $('note').selectionEnd], focused = document.activeElement === $('note');
  if (!S.view.exists) { for (const id of ['head', 'notes', 'board', 'stages', 'foot']) show(id); first(); return; }
  show('first');
  const m = model.build(S.view.map, S.now);
  const flows = m.stages.flatMap(x => x.flows), opts = f => ({ at: S.at[f.id] ?? null, pick, open: link => soot.open(link), more: answer(f.id) ?? form(f) });
  if (S.flow && !flows.some(f => f.id === S.flow)) S.flow = null;
  // On a wide page one flow is always open, so the board never stands alone: what is wrong first, else the first.
  if (!S.flow && !S.narrow) S.flow = (flows.find(f => f.state === 'failed' || f.waits) ?? flows[0]).id;
  const chosen = flows.find(f => f.id === S.flow);
  show('head', el('div', { class: 'head-row' }, el('h2', { class: 'title' }, m.title), button(S.all ? 'Xem toàn cảnh' : 'Xem mọi bước', '', () => { S.all = !S.all; draw(); })), m.summary ? el('p', { class: 'muted' }, m.summary) : null);
  notes(m);
  show('board', ...(S.all ? [] : D.board(m, { at: S.flow, go, under: s => (S.narrow && chosen && s.id === chosen.stage ? D.flow(chosen, m, opts(chosen)) : null) })));
  show('stages', ...(S.all ? m.stages.map((s, i) => D.stage(s, i, m, opts)) : S.narrow || !chosen ? [] : [D.flow(chosen, m, opts(chosen))]));
  foot();
  if (typed !== undefined && $('note')) { $('note').value = typed; if (focused) { $('note').focus(); $('note').setSelectionRange(...at); } }
}

async function load(keep = false) {
  const [view, now] = await Promise.allSettled([soot.view('view'), soot.view('now')]);
  if (view.status === 'rejected') { say(S.view ? 'Chưa đọc lại được bản đồ. Đang hiện lần đọc trước.' : 'Chưa đọc được bản đồ. Mở lại tab này để thử lại.', true); draw(); return; }
  S.view = view.value; if (now.status === 'fulfilled') S.now = now.value;
  if (!keep) say(now.status === 'rejected' && S.view.exists ? 'Chưa đọc được việc đang chạy. Bản đồ vẫn đúng, chỉ thiếu trạng thái.' : '');
  draw();
}
new ResizeObserver(([e]) => { const narrow = e.contentRect.width < NARROW; if (narrow !== S.narrow) { S.narrow = narrow; draw(); } }).observe(document.body);
soot.ready(() => { const last = soot.cached('view'); if (last) { S.view = last; S.now = soot.cached('now') ?? null; say(''); draw(); } });
soot.live(() => load());
})();
