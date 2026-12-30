// Kinh doanh (small-business): what waits for the owner, each product's goals against its numbers, what is being
// built, and which bets worked. The kit (_kit/miniapp.js) carries the bridge: soot.view reads overview_view,
// soot.action runs overview_action. Text is set only as text (soot.el); no inline style. Words are in words.js.
'use strict';
(() => {
const W = words;
const $ = id => document.getElementById(id);
const el = (...a) => soot.el(...a);
const SHOWN = 3;
const S = { data: null, product: null, busy: false, all: false, history: null, open: new Set(), form: null };

const say = (text, error = false) => { $('state').textContent = text; $('state').className = error ? 'error' : 'muted'; };
const show = (id, ...kids) => { const n = $(id), list = kids.flat().filter(Boolean); n.hidden = !list.length; n.replaceChildren(...list); };
const badge = ([label, tone]) => el('span', { class: `badge ${tone}` }, label);
const button = (label, cls, run) => el('button', { type: 'button', class: cls, onclick: run, ...(S.busy ? { disabled: true } : {}) }, label);
const several = () => (S.data?.products.length ?? 0) > 1;
const nameOf = id => S.data?.products.find(p => p.id === id)?.name ?? id;
const mine = x => !S.product || x.product === S.product;

/** A details element that stays open across a redraw. */
function fold(key, cls, summary, ...body) {
  const d = el('details', { class: cls }, summary, ...body);
  d.open = S.open.has(key);
  d.addEventListener('toggle', () => (d.open ? S.open.add(key) : S.open.delete(key)));
  return d;
}

// ---------- waiting for the owner ----------
const KIND = { question: 'Đội dựng hỏi', release: 'Dựng xong, chờ phát hành', goal_draft: 'Mục tiêu mới', opportunity: 'Cơ hội', stuck: 'Đang kẹt', task: 'Việc của bạn' };

function aim(w) {
  const name = w.label || '';
  if (w.kind === 'goal_draft') {
    // The title mostly carries the target already: the line under it adds only what is missing, then who and when.
    const said = W.known(w.target) && w.title.includes(W.num(w.target, w.unit));
    return [name && W.known(w.target) && !said ? `${name}: ${W.known(w.baseline) ? `${W.num(w.baseline, w.unit)} → ` : ''}${W.num(w.target, w.unit)}` : '',
      w.team ? `Đội ${W.team(w.team)}` : W.LEVEL[w.level] ?? '', w.start || w.end ? `${W.day(w.start ?? '') || '…'} – ${W.day(w.end ?? '') || '…'}` : ''].filter(Boolean).join(' · ');
  }
  if (!name || !W.known(w.expected)) return '';
  return `Kỳ vọng: ${name} ${W.signed(w.expected, w.unit)} sau ${w.check_after_days} ngày`;
}

function answerForm(w) {
  const text = el('textarea', { id: 'note', required: true, 'aria-label': 'Điều cần đổi', placeholder: 'Nói rõ điều cần đổi…' });
  // app's frame blocks a form's submit (sandbox without allow-forms): the button sends, and Ctrl/Cmd+Enter in the text.
  const send = () => { const note = text.value.trim(); if (note) act({ op: 'answer', id: w.id, action: 'redirect', note }, 'Đã gửi góp ý.'); else text.focus(); };
  text.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } });
  return el('div', { class: 'answer' }, text, el('div', { class: 'buttons' },
    button('Gửi góp ý', 'primary', send),
    button('Thôi', 'quiet', () => { S.form = null; draw(); })));
}

function buttons(w, first) {
  if (!S.data.can_act) return [];
  // One strong button on the page: the first thing waiting.
  const go = (label, cls, input, done) => button(label, cls === 'primary' && !first ? '' : cls, () => act({ id: w.id, ...input }, done));
  switch (w.kind) {
    case 'opportunity': return [
      w.can_build ? go('Làm', 'primary', { op: 'go' }, 'Đã nhận. Đội dựng bắt đầu trong vài phút.') : go('Làm', 'primary', { op: 'go' }, 'Đã nhận. Chưa có máy dựng: bấm Tôi tự làm nếu bạn tự lo việc này.'),
      go('Để sau', '', { op: 'later' }, 'Đã để sau.'), go('Bỏ', 'quiet', { op: 'drop' }, 'Đã bỏ. Mở lại được trong Đã quyết.')];
    case 'goal_draft': return [go('Duyệt', 'primary', { op: 'goal_approve', revision: w.revision }, 'Mục tiêu đã chạy.'), go('Bỏ', 'quiet', { op: 'goal_drop', revision: w.revision }, 'Đã bỏ mục tiêu nháp.')];
    case 'question': return w.in_needs ? [button('Mở Cần bạn để trả lời', first ? 'primary' : '', () => soot.open('nest://needs'))] : [go('Đồng ý', 'primary', { op: 'answer', action: 'approve' }, 'Đã đồng ý. Đội dựng làm tiếp.'),
      button('Góp ý', '', () => { S.form = w.id; draw(); $('note')?.focus(); }), go('Dừng việc này', 'quiet', { op: 'answer', action: 'drop' }, 'Đã dừng việc này.')];
    case 'release': return [go('Đã phát hành', 'primary', { op: 'shipped' }, 'Đã ghi. Kết quả được đo từ hôm nay.')];
    case 'task': return [go('Đã xong', 'primary', { op: 'task_done' }, 'Đã ghi. Kết quả được đo từ hôm nay.')];
    case 'stuck': return [go('Thử lại', 'primary', { op: 'retry_build' }, 'Đã thử lại.'), go('Tôi tự làm', '', { op: 'to_person' }, 'Việc này giờ là của bạn.')];
    default: return [];
  }
}

function ask(w, i) {
  const body = w.kind === 'question' ? w.text || (w.in_needs ? 'Đội xưởng chờ bạn trả lời trước khi làm tiếp.' : 'Đội dựng cần bạn đồng ý cách làm trước khi làm tiếp.') : w.kind === 'opportunity' || w.kind === 'task' ? w.summary : w.kind === 'goal_draft' ? w.why : w.note;
  const meta = [aim(w), w.kind === 'opportunity' ? W.EFFORT[w.effort] : '', w.goal_title ? `Góp vào: ${w.goal_title}` : ''].filter(Boolean).join(' · ');
  const extra = [w.pain ? el('p', { class: 'small' }, `Khách gặp: ${w.pain}`) : null,
    w.kind === 'question' && w.raw && w.raw !== w.text ? el('div', { class: 'raw' }, w.raw) : null].filter(Boolean);
  const words = el('div', { class: 'what' },
    el('span', { class: 'kind' }, [KIND[w.kind] ?? '', several() && !S.product ? nameOf(w.product) : ''].filter(Boolean).join(' · ')),
    el('h3', {}, W.bare(w.title, nameOf(w.product))),
    ...(body ? [el('p', {}, body)] : []),
    ...(meta ? [el('p', { class: 'small muted' }, meta)] : []),
    ...(extra.length ? [fold(`ask:${w.id}`, 'small', el('summary', {}, w.kind === 'question' ? 'Nguyên văn câu hỏi' : 'Vì sao'), ...extra)] : []));
  return S.form === w.id ? el('li', { class: 'ask' }, words, answerForm(w)) : el('li', { class: 'ask line' }, words, el('div', { class: 'buttons' }, ...buttons(w, i === 0)));
}

function waiting() {
  const list = S.data.waiting.filter(mine);
  if (!list.length) return show('waiting');
  const shown = S.all ? list : list.slice(0, SHOWN);
  show('waiting', el('h2', {}, `Chờ bạn (${list.length})`), el('ul', { class: 'rows' }, ...shown.map(ask)),
    list.length > shown.length ? button(`Xem thêm ${list.length - shown.length}`, 'quiet after', () => { S.all = true; draw(); }) : null);
}

// ---------- goals and numbers ----------
function bar(g) {
  const svg = (tag, at) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(at)) n.setAttribute(k, v); return n; };
  const root = svg('svg', { class: `bar ${W.GOAL[g.state]?.[1] ?? ''}`, viewBox: '0 0 100 6', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  root.append(svg('rect', { class: 'track', width: 100, height: 6 }), svg('rect', { class: 'fill', width: Math.round((g.progress ?? 0) * 100), height: 6 }));
  return root;
}
function left(g) {
  if (g.state === 'upcoming') return g.start ? `từ ${W.day(g.start)}` : '';
  if (g.state === 'ended') return g.end ? `từ ${W.day(g.end)}` : '';
  return W.known(g.days_left) ? (g.days_left === 0 ? 'hết hôm nay' : `còn ${g.days_left} ngày`) : '';
}
function delta(x) {
  const c = W.change(x.value, x.previous, x.good);
  return c ? el('span', { class: `small ${c.tone}` }, c.text) : null;
}

function goalRow(g, name) {
  const act2 = S.data.can_act && g.state !== 'upcoming';
  const buttons = act2 ? el('div', { class: 'row' },
    button('Xong mục tiêu này', '', () => act({ op: 'goal_done', id: g.id, revision: g.revision }, 'Đã đóng mục tiêu.')),
    button('Bỏ', 'quiet', e => sure(e.currentTarget, 'Bấm lần nữa để bỏ', () => act({ op: 'goal_drop', id: g.id, revision: g.revision }, 'Đã bỏ mục tiêu.')))) : null;
  const dates = g.start || g.end ? `${W.day(g.start ?? '') || '…'} – ${W.day(g.end ?? '') || '…'}${W.known(g.baseline) ? ` · bắt đầu từ ${W.num(g.baseline, g.unit)}` : ''}` : '';
  const rail = r => el('li', { class: r.breached ? 'down' : 'muted' },
    `${r.breached ? 'Vượt ngưỡng' : 'Giữ'}: ${r.label} ${W.known(r.limit) ? `${r.good === 'down' ? 'không quá' : 'ít nhất'} ${W.num(r.limit, r.unit)}` : '(chưa đặt ngưỡng)'}${W.known(r.value) ? `, đang ${W.num(r.value, r.unit)}` : ''}`);
  const more = el('div', { class: 'more' }, ...[
    el('p', {}, g.title),
    dates ? el('p', { class: 'small muted' }, dates) : null,
    g.guardrails.length ? el('ul', { class: 'small' }, ...g.guardrails.map(rail)) : null,
    g.teams.length ? el('ul', { class: 'small' }, ...g.teams.map(t => el('li', {}, `${W.team(t.team)}: ${W.bare(t.title, name)} (${W.GOAL[t.state]?.[0] ?? ''})`))) : null,
    buttons,
  ].filter(Boolean));
  const state = g.guardrails.some(r => r.breached) ? ['Vượt ngưỡng', 'error'] : W.known(g.value) && !W.known(g.target) ? ['Chưa đặt đích', ''] : W.GOAL[g.state] ?? ['', ''];
  return el('li', {}, fold(`goal:${g.id}`, 'goal', el('summary', {},
    el('span', { class: 'name' }, g.label || g.title),
    el('span', { class: 'value' }, el('strong', {}, W.num(g.value, g.unit)), W.known(g.target) ? ` / ${W.num(g.target, g.unit)} ` : ' ', delta(g) ?? ''),
    W.known(g.progress) ? bar(g) : el('span', { class: 'bar' }),
    el('span', { class: 'status' }, badge(state), el('span', { class: 'small muted' }, left(g)))), more));
}

/** A goal that ended: what it reached of its target. */
const endedRow = g => el('li', { class: 'line' },
  el('span', { class: 'grow' }, `${g.label || g.title}: ${W.known(g.value) ? W.num(g.value, g.unit) : 'chưa có số'}${W.known(g.target) ? ` / ${W.num(g.target, g.unit)}` : ''}`),
  el('span', { class: 'aside small muted' }, [W.known(g.score) ? (g.score >= 1 ? 'Đã đạt' : `Đạt ${Math.round(g.score * 100)}% quãng đường`) : '', `đến ${W.day(g.end)}`].filter(Boolean).join(' · ')));

/** A second tap confirms what cannot be undone here. */
function sure(btn, label, run) {
  if (btn.dataset.sure) return run();
  btn.dataset.sure = '1'; btn.textContent = label;
}

function product(p) {
  const now = p.goals.filter(g => g.state !== 'upcoming'), next = p.goals.filter(g => g.state === 'upcoming');
  const note = p.source_error ? W.SOURCE[p.source_error] ?? W.SOURCE.failed : p.stale ? `Số mới nhất là ${W.day(p.period?.to ?? '')}, đã cũ hơn một tuần.` : !p.period ? (p.has_source ? 'Bảng số chưa đọc lần nào. Lượt đọc đầu tiên chạy theo lịch tuần.' : 'Chưa nối bảng số. Nói với Lead số nào bạn đang theo dõi để nối.') : '';
  return el('div', { class: 'product' },
    ...(several() && !S.product ? [el('h2', {}, p.name)] : [el('h2', {}, 'Mục tiêu')]),
    ...(p.direction ? [el('p', { class: 'lead' }, p.direction.title)] : []),
    ...(p.period && !S.week ? [el('p', { class: 'small muted' }, W.period(p.period))] : []),
    ...(note ? [el('p', { class: 'notice small' }, note)] : []),
    ...(now.length ? [el('ul', { class: 'rows' }, ...now.map(g => goalRow(g, p.name)))] : p.numbers.length || (p.direction && p.has_source) ? [el('p', { class: 'muted small' }, 'Chưa có mục tiêu đang chạy. Nhờ Lead đề xuất một mục tiêu cho sản phẩm này.')] : []),
    ...(next.length ? [fold(`next:${p.id}`, 'small', el('summary', { class: 'muted' }, `Chu kỳ sau: ${next.length} mục tiêu`), el('ul', { class: 'rows' }, ...next.map(g => goalRow(g, p.name))))] : []),
    ...(p.ended?.length ? [fold(`ended:${p.id}`, 'small', el('summary', { class: 'muted' }, `Kỳ vừa xong: ${p.ended.length} mục tiêu`), el('ul', { class: 'rows' }, ...p.ended.map(endedRow)))] : []),
    ...(p.numbers.length ? [el('dl', { class: 'numbers' }, ...p.numbers.map(n => el('div', {}, el('dt', {}, n.label), el('dd', {}, W.num(n.value, n.unit)), delta(n) ?? '')))] : []));
}

// ---------- being done, and what came of it ----------
const stageOf = x => (x.stage !== 'measuring' || !x.check_at ? W.STAGE[x.stage] ?? '' : Date.parse(x.check_at) > Date.now() ? `Đo đến ${W.day(x.check_at)}` : 'Đến hạn chấm');

function running() {
  const list = S.data.running.filter(mine), t = S.data.topics;
  const topics = !S.product && t.queued + t.handed > 0 ? el('p', { class: 'small muted' }, `${t.queued + t.handed} chủ đề bài viết đang ở chỗ đội Marketing.`) : null;
  if (!list.length && !topics) return show('running');
  show('running', el('h2', {}, 'Đang làm'), list.length ? el('ul', { class: 'rows' }, ...list.map(x => el('li', { class: 'line' },
    el('span', { class: 'grow' }, x.title),
    el('span', { class: 'aside small muted' }, [several() && !S.product ? nameOf(x.product) : '', stageOf(x)].filter(Boolean).join(' · '))))) : null, topics);
}

function results() {
  const r = S.data.results, list = r.items.filter(mine);
  const more = button(S.history ? 'Ẩn đã quyết' : 'Xem mọi việc đã quyết', 'link after', toggleHistory);
  if (!list.length) {
    if (!S.data.running.length && !r.next_check_at) return show('results');
    return show('results', el('h2', {}, 'Kết quả'), el('p', { class: 'small muted' }, r.next_check_at ? `Chưa có việc nào đến ngày đo. Sớm nhất là ${W.day(r.next_check_at)}.` : 'Chưa có việc nào đến ngày đo.'), more);
  }
  show('results', el('h2', {}, r.measured ? `Kết quả: ${r.hits}/${r.measured} trúng` : 'Kết quả'), el('ul', { class: 'rows' }, ...list.map(x => el('li', { class: 'line' },
    el('div', { class: 'grow' }, el('div', {}, x.title), el('div', { class: 'small muted' }, x.verdict === 'unmeasured' ? x.label ?? '' : `${x.label}: mong ${W.signed(x.expected, x.unit)}, được ${W.signed(x.actual, x.unit)}`)),
    el('span', { class: 'aside' }, badge(W.VERDICT[x.verdict] ?? ['', '']))))), more);
}

function history() {
  if (!S.history) return show('history');
  const list = S.history.filter(mine);
  show('history', el('h2', {}, 'Đã quyết'), list.length ? el('ul', { class: 'rows' }, ...list.map(x => el('li', { class: 'line' },
    el('div', { class: 'grow' }, el('div', {}, x.title), el('div', { class: 'small muted' }, [W.day(x.at), W.DECISION[x.decision], x.by === 'soot' ? 'Soot tự chọn' : ''].filter(Boolean).join(' · '))),
    S.data.can_act && x.reopen ? button('Mở lại', 'quiet', () => act({ op: 'reopen', id: x.id }, 'Đã đưa về Chờ bạn.')) : null))) : el('p', { class: 'small muted' }, 'Chưa có quyết định nào.'));
}

async function toggleHistory() {
  if (S.history) { S.history = null; return draw(); }
  say('Đang đọc…');
  try { S.history = (await soot.view('view', { args: { ...input(), history: true } })).history ?? []; say(''); } catch (e) { say(`Chưa đọc được: ${e.message}`, true); }
  draw();
}

// ---------- the page ----------
function picker() {
  const host = $('switch'), list = S.data.products;
  host.hidden = !!soot.project?.id || list.length < 2;
  if (host.hidden) return;
  host.replaceChildren(...[{ id: null, name: 'Tất cả' }, ...list].map(p => el('button', { type: 'button', 'aria-pressed': String(S.product === p.id), onclick: () => { S.product = p.id; S.all = false; draw(); } }, p.name)));
}

function draw() {
  const d = S.data;
  if (!d) return;
  const products = d.products.filter(p => !S.product || p.id === S.product);
  picker();
  S.week = W.sharedPeriod(products);
  $('period').textContent = W.period(S.week);
  waiting();
  // What needs a look first: goals behind, then any goal, then numbers, a bare product last. The switch keeps its order.
  const rank = p => (p.goals.some(g => g.state === 'behind') ? 0 : p.goals.length ? 1 : p.period ? 2 : 3);
  $('products').replaceChildren(...[...products].sort((a, b) => rank(a) - rank(b)).map(product));
  if (!products.length) $('products').replaceChildren(el('p', { class: 'empty' }, 'Chưa có sản phẩm nào. Nói với Lead bạn đang bán gì để bắt đầu.'));
  running(); results(); history();
}

const input = () => ({ ...(soot.project?.id ? { project: soot.project.id } : {}), ...(soot.projects?.length ? { projects: soot.projects.map(p => ({ id: p.id, name: p.name })) } : {}) });

function take(out) {
  S.data = out;
  if (S.product && !out.products.some(p => p.id === S.product)) S.product = null;
  // Never redraw under an answer the owner is typing.
  if (S.form && $('note')?.value) return;
  draw();
}
async function load() {
  try { const out = await soot.view('view', { args: input() }); take(out); if (!S.busy && $('state').textContent === 'Đang đọc…') say(''); }
  catch (e) {
    say(`Chưa đọc được trang: ${e.message} `, true);
    $('state').append(button('Thử lại', '', () => { say('Đang đọc…'); load(); }));
  }
}

async function act(payload, done) {
  if (S.busy) return;
  S.busy = true;
  document.querySelectorAll('button').forEach(b => { b.disabled = true; });
  say('Đang lưu…');
  try {
    await soot.run('act', payload);
    S.form = null;
    if (S.history) S.history = (await soot.view('view', { args: { ...input(), history: true } })).history ?? [];
    say(done);
  } catch (e) { say(W.REFUSED[e.code] ?? `Chưa lưu được: ${e.message}`, true); }
  S.busy = false;
  await load();
  draw();
}

soot.ready(() => {
  const kept = soot.cached('view', { args: input() });
  if (kept) { take(kept); say(''); }
  soot.on('context', () => { S.product = null; load(); });
  soot.live(load);
});
})();
