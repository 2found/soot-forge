// Kinh doanh (small-business): what waits for the owner, the goals against their numbers, what is being
// built, and which bets worked. The kit (_kit/miniapp.js) carries the bridge: soot.view reads overview_view,
// soot.action runs overview_action. Text is set only as text (soot.el); no inline style. Words are in words.js.
'use strict';
(() => {
const W = words;
const $ = id => document.getElementById(id);
const el = (...a) => soot.el(...a);
const SHOWN = 3;
const S = { data: null, asked: null, busy: false, all: false, history: null, open: new Set(), form: null };

const say = (text, error = false) => { $('state').textContent = text; $('state').className = error ? 'error' : 'muted'; };
const show = (id, ...kids) => { const n = $(id), list = kids.flat().filter(Boolean); n.hidden = !list.length; n.replaceChildren(...list); };
const badge = ([label, tone]) => el('span', { class: `badge ${tone}` }, label);
const button = (label, cls, run) => el('button', { type: 'button', class: cls, onclick: run, ...(S.busy ? { disabled: true } : {}) }, label);

/** A details element that stays open across a redraw. */
function fold(key, cls, summary, ...body) {
  const d = el('details', { class: cls }, summary, ...body);
  d.open = S.open.has(key);
  d.addEventListener('toggle', () => (d.open ? S.open.add(key) : S.open.delete(key)));
  return d;
}

// ---------- waiting for the owner ----------
const KIND = { question: 'Đội dựng hỏi', release: 'Dựng xong, chờ phát hành', goal_draft: 'Mục tiêu mới', opportunity: 'Cơ hội', stuck: 'Đang kẹt', task: 'Việc của bạn' };

/** The word after a number: " đơn". Money and percent carry theirs already. */
const counted = unit => (unit && !['count', 'vnd', 'percent', '%', 'đồng/tuần'].includes(unit) ? ` ${unit}` : '');
function aim(w) {
  const name = w.label || '';
  if (w.kind === 'goal_draft') {
    // Approving a goal is approving its numbers: from where, to where, by when. A target the title says alone is not said again.
    const said = W.known(w.target) && w.title.includes(W.num(w.target, w.unit)), from = W.known(w.baseline);
    return [W.known(w.target) && (from || name && !said) ? `${name ? `${name}: ` : ''}${from ? `Hiện nay ${W.num(w.baseline, w.unit)}, đích ` : 'Đích '}${W.num(w.target, w.unit)}${counted(w.unit)}` : '',
      w.level === 'direction' ? W.LEVEL.direction : '', w.start || w.end ? `${W.day(w.start ?? '') || '…'} – ${W.day(w.end ?? '') || '…'}` : ''].filter(Boolean).join(' · ');
  }
  if (!name || !W.known(w.expected)) return '';
  return `Kỳ vọng: ${name} ${W.signed(w.expected, w.unit)} sau ${w.check_after_days} ngày`;
}

/** A safety limit in one line: what must hold while the goal runs. */
const rail = r => el('li', { class: r.breached ? 'down' : 'muted' },
  `${r.breached ? 'Vượt ngưỡng' : 'Giới hạn'}: ${r.label} ${W.known(r.limit) ? `${r.good === 'down' ? 'không quá' : 'ít nhất'} ${W.num(r.limit, r.unit)}` : '(chưa đặt ngưỡng)'}${W.known(r.value) ? `, đang ${W.num(r.value, r.unit)}` : ''}`);

function answerForm(w) {
  // The note rides twice in the ask (the words and the instruction), which holds 8 KiB: the field stops well before.
  const text = el('textarea', { id: 'note', required: true, maxlength: '1000', 'aria-label': 'Điều cần đổi', placeholder: 'Nói rõ điều cần đổi…' });
  // app's frame blocks a form's submit (sandbox without allow-forms): the button sends, and Ctrl/Cmd+Enter in the text.
  const send = () => { const note = text.value.trim(); if (note && w.kind === 'goal_draft') reviseGoal(w, note); else if (note) act({ op: 'answer', id: w.id, action: 'redirect', note }, 'Đã gửi góp ý.'); else text.focus(); };
  text.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } });
  return el('div', { class: 'answer' }, text, el('div', { class: 'buttons' },
    button(w.kind === 'goal_draft' ? 'Nhờ đội sửa' : 'Gửi góp ý', 'primary', send),
    button('Thôi', 'quiet', () => { S.form = null; draw(); })));
}

/** The owner says what to change in their own words; the team rewrites the draft, which comes back here to be decided. */
function reviseGoal(w, note) {
  if (S.revising?.busy) return;
  const mine = S.revising = { id: w.id, revision: w.revision, note, busy: true };
  S.form = null; draw(); say('Đã nhờ đội sửa. Bản mới hiện ở đây để bạn duyệt.');
  const seen = s => { if (s?.conversation_id) mine.chat = s.conversation_id; };
  const over = async said => {
    if (S.revising !== mine) return;
    await load();
    const now = S.data.waiting.find(x => x.id === w.id), same = now?.revision === mine.revision;
    // Unchanged: the card keeps what was asked and shows the team's own answer, so the next step is on it.
    if (same) Object.assign(mine, { busy: false, said }); else S.revising = null;
    draw(); say(!same && now ? 'Đội đã sửa. Xem lại rồi duyệt.' : '');
  };
  soot.ask(W.REVISE(w.title, w.id, note), { onState: seen }).then(done => { seen(done); return over(String(done?.reply?.text ?? '').trim() || W.ASKED); }, e => { seen(e); return over(e?.code === 'unsupported' ? W.ASK_OLD : W.ASK_FAILED); });
}
/** The change the owner asked for in this draft; null once a newer draft is here. */
const revising = w => (S.revising?.id === w.id && S.revising.revision === w.revision ? S.revising : null);
/** What was asked and, once the team is done without a new draft, what it answered. */
const revision = r => [el('p', { class: 'small', role: 'status' }, `${r.busy ? 'Đội đang sửa theo ý bạn' : 'Bạn nhờ sửa'}: ${r.note}`),
  ...(r.busy ? [] : [el('p', { class: 'small' }, `Mục tiêu chưa đổi. Đội trả lời: ${r.said}`)])];
const reword = w => () => { S.form = w.id; draw(); const n = $('note'); if (n) { n.value = revising(w)?.note ?? ''; n.focus(); } };

function buttons(w, first) {
  if (!S.data.can_act) return [];
  // One strong button on the page: the first thing waiting.
  const go = (label, cls, input, done) => button(label, cls === 'primary' && !first ? '' : cls, () => act({ id: w.id, ...input }, done));
  // Chosen before, not wanted any more: it leaves without being called shipped or done.
  const stop = go('Thôi không làm', 'quiet', { op: 'drop' }, 'Đã thôi việc này. Mở lại được trong Đã quyết.');
  switch (w.kind) {
    case 'opportunity': return [
      w.can_build ? go('Làm', 'primary', { op: 'go' }, 'Đã nhận. Đội dựng bắt đầu trong vài phút.') : go('Làm', 'primary', { op: 'go' }, 'Đã nhận. Chưa có máy dựng: bấm Tôi tự làm nếu bạn tự lo việc này.'),
      go('Để sau', '', { op: 'later' }, 'Đã để sau.'), go('Bỏ', 'quiet', { op: 'drop' }, 'Đã bỏ. Mở lại được trong Đã quyết.')];
    // The old numbers are not offered for approval while the team changes them, and never as the first choice after.
    case 'goal_draft': return revising(w)?.busy ? [button('Không chờ nữa', '', () => { S.revising = null; say(''); draw(); })]
      : revising(w) ? [button('Mở trò chuyện', first ? 'primary' : '', () => soot.open(revising(w)?.chat ? `soot://conversation/${revising(w).chat}` : 'soot://team')), button('Nhờ sửa lại', '', reword(w)), go('Duyệt bản này', 'quiet', { op: 'goal_approve', revision: w.revision }, 'Mục tiêu đã chạy.')]
      : [go('Duyệt', 'primary', { op: 'goal_approve', revision: w.revision }, 'Mục tiêu đã chạy.'), button('Sửa', '', reword(w)), go('Bỏ', 'quiet', { op: 'goal_drop', revision: w.revision }, 'Đã bỏ mục tiêu nháp.')];
    case 'question': return w.in_needs ? [button('Mở Cần bạn để trả lời', first ? 'primary' : '', () => soot.open('soot://needs'))] : [go('Đồng ý', 'primary', { op: 'answer', action: 'approve' }, 'Đã đồng ý. Đội dựng làm tiếp.'),
      button('Góp ý', '', () => { S.form = w.id; draw(); $('note')?.focus(); }), go('Dừng việc này', 'quiet', { op: 'answer', action: 'drop' }, 'Đã dừng việc này.')];
    case 'release': return [go('Đã phát hành', 'primary', { op: 'shipped' }, 'Đã ghi. Kết quả được đo từ hôm nay.'), /^https:\/\//.test(w.url ?? '') ? button('Xem bản dựng', '', () => soot.open(w.url)) : null, stop].filter(Boolean);
    case 'task': return [go('Đã xong', 'primary', { op: 'task_done' }, 'Đã ghi. Kết quả được đo từ hôm nay.'), stop];
    case 'stuck': return [go('Thử lại', 'primary', { op: 'retry_build' }, 'Đã thử lại.'), go('Tôi tự làm', '', { op: 'to_person' }, 'Việc này giờ là của bạn.'), stop];
    default: return [];
  }
}

function ask(w, i) {
  const body = w.kind === 'question' ? w.text || (w.in_needs ? 'Đội xưởng chờ bạn trả lời trước khi làm tiếp.' : 'Đội dựng cần bạn đồng ý cách làm trước khi làm tiếp.') : w.kind === 'opportunity' || w.kind === 'task' ? w.summary : w.kind === 'goal_draft' ? w.why : w.note;
  const meta = [aim(w), w.kind === 'opportunity' ? W.EFFORT[w.effort] : '', w.goal_title ? `Góp vào: ${w.goal_title}` : ''].filter(Boolean).join(' · ');
  const extra = [w.pain ? el('p', { class: 'small' }, `Khách gặp: ${w.pain}`) : null,
    w.kind === 'question' && w.raw && w.raw !== w.text ? el('div', { class: 'raw' }, w.raw) : null].filter(Boolean);
  const words = el('div', { class: 'what' },
    el('span', { class: 'kind' }, KIND[w.kind] ?? ''),
    el('h3', {}, w.title),
    ...(body ? [el('p', {}, body)] : []),
    ...(meta ? [el('p', { class: 'small muted' }, meta)] : []),
    ...(w.guardrails?.length ? [el('ul', { class: 'small plain' }, ...w.guardrails.map(rail))] : []),
    ...(revising(w) ? revision(revising(w)) : []),
    ...(extra.length ? [fold(`ask:${w.id}`, 'small', el('summary', {}, w.kind === 'question' ? 'Nguyên văn câu hỏi' : 'Vì sao'), ...extra)] : []));
  return S.form === w.id ? el('li', { class: 'ask' }, words, answerForm(w)) : el('li', { class: 'ask line' }, words, el('div', { class: 'buttons' }, ...buttons(w, i === 0)));
}

function waiting() {
  const list = S.data.waiting;
  if (!list.length) return show('waiting');
  const shown = S.all ? list : list.slice(0, SHOWN);
  show('waiting', el('h2', {}, `Chờ bạn (${list.length})`), el('ul', { class: 'rows' }, ...shown.map(ask)),
    list.length > shown.length ? button(`Xem thêm ${list.length - shown.length}`, 'quiet after', () => { S.all = true; draw(); }) : null);
}

// ---------- the first open ----------
/** Nothing is followed, waiting or being built yet: the page says what to do first, never only what is missing. */
const fresh = () => { const p = S.data; return !p.source_error && !p.has_source && !p.period && !p.direction && ![p.waiting, p.goals, p.ended, p.numbers, p.running, p.results.items].some(x => x.length) && p.topics.queued + p.topics.handed === 0; };

/** Asks the team in the owner's own thread with it, and keeps the answer on the page. */
async function askTeam(kind) {
  if (S.asked?.busy) return;
  S.asked = { busy: true }; draw();
  const seen = s => { if (s?.conversation_id) S.asked.chat = s.conversation_id; };
  try { const done = await soot.ask(W.ASK[kind], { onState: seen }); seen(done); S.asked = { ...S.asked, busy: false, reply: String(done?.reply?.text ?? '').trim() }; await load(); }
  catch (e) { seen(e); S.asked = { ...S.asked, busy: false, failed: e?.code === 'unsupported' ? W.ASK_OLD : W.ASK_FAILED }; }
  draw();
}
const openChat = () => soot.open(S.asked?.chat ? `soot://conversation/${S.asked.chat}` : 'soot://team');

function start() {
  if (!fresh()) return show('start');
  const a = S.asked, can = S.data.can_act;
  const said = !a ? null : a.busy ? el('p', { class: 'muted', role: 'status' }, W.ASKING)
    : el('div', { class: 'reply', role: 'status' }, a.failed ? el('p', { class: 'down' }, a.failed) : el('p', { class: 'raw' }, a.reply || W.ASKED), button('Mở trò chuyện', '', openChat));
  show('start', el('div', { class: 'first' },
    el('h2', {}, 'Bắt đầu bằng một mục tiêu'),
    el('p', { class: 'muted' }, 'Đội đề xuất, bạn duyệt. Mỗi tuần đội đo số và chọn vài việc đáng làm để tới đích.'),
    can ? el('div', { class: 'buttons' }, button('Nhờ đội đề xuất mục tiêu', 'primary', () => askTeam('goal')), button('Nối số đang theo dõi', '', () => askTeam('numbers'))) : null,
    said));
  if (a?.busy) $('start').querySelectorAll('.buttons button').forEach(b => { b.disabled = true; });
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

/** Closing or dropping an approved goal. One that has not begun can only be dropped: it already takes a place among the goals allowed at once. */
const closing = (g, done, what) => (S.data.can_act ? el('div', { class: 'row' },
  g.state === 'upcoming' ? '' : button(done, '', () => act({ op: 'goal_done', id: g.id, revision: g.revision }, `Đã đóng ${what}.`)),
  button('Bỏ', 'quiet', e => sure(e.currentTarget, 'Bấm lần nữa để bỏ', () => act({ op: 'goal_drop', id: g.id, revision: g.revision }, `Đã bỏ ${what}.`)))) : null);

function goalRow(g) {
  const buttons = closing(g, 'Xong mục tiêu này', 'mục tiêu');
  const dates = g.start || g.end ? `${W.day(g.start ?? '') || '…'} – ${W.day(g.end ?? '') || '…'}${W.known(g.baseline) ? ` · bắt đầu từ ${W.num(g.baseline, g.unit)}` : ''}` : '';
  const more = el('div', { class: 'more' }, ...[
    el('p', {}, g.title),
    dates ? el('p', { class: 'small muted' }, dates) : null,
    g.guardrails.length ? el('ul', { class: 'small' }, ...g.guardrails.map(rail)) : null,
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

function goals() {
  if (fresh()) return show('goals');
  const p = S.data, now = p.goals.filter(g => g.state !== 'upcoming'), next = p.goals.filter(g => g.state === 'upcoming');
  const note = p.source_error ? W.SOURCE[p.source_error] ?? W.SOURCE.failed : p.stale ? `Số mới nhất là ${W.day(p.period?.to ?? '')}, đã cũ hơn một tuần.` : !p.period ? (p.has_source ? 'Bảng số chưa đọc lần nào. Lượt đọc đầu tiên chạy theo lịch tuần.' : 'Chưa nối số nào, nên đội chưa đo được tiến độ.') : '';
  // Nothing linked yet: what links it stands beside the line that says so.
  const link = p.can_act && !p.source_error && !p.period && !p.has_source ? button(S.asked?.busy ? W.ASKING : 'Nối số', '', () => askTeam('numbers')) : null;
  if (link && S.asked?.busy) link.disabled = true;
  const said = S.asked && !S.asked.busy ? el('div', { class: 'notice reply', role: 'status' }, el('p', { class: S.asked.failed ? 'down' : 'raw' }, S.asked.failed || S.asked.reply || W.ASKED), button('Mở trò chuyện', '', openChat)) : null;
  // A goal still waiting for its answer is above: no empty heading under it.
  if (link && !p.goals.length && !p.numbers.length && !p.direction && !p.ended.length && p.waiting.length) return show('goals');
  show('goals', el('h2', {}, 'Mục tiêu'),
    p.direction ? el('p', { class: 'lead' }, p.direction.title) : null,
    p.direction && p.can_act ? fold('direction', 'small', el('summary', { class: 'muted' }, 'Đổi hướng đi'), closing(p.direction, 'Xong hướng đi này', 'hướng đi')) : null,
    note ? el('div', { class: 'notice small line' }, el('span', { class: 'grow' }, note), link) : null, said,
    now.length ? el('ul', { class: 'rows' }, ...now.map(goalRow)) : p.numbers.length || (p.direction && p.has_source) ? el('p', { class: 'muted small' }, 'Chưa có mục tiêu đang chạy. Nhờ Lead đề xuất một mục tiêu.') : null,
    next.length ? fold('next', 'small', el('summary', { class: 'muted' }, `Chu kỳ sau: ${next.length} mục tiêu`), el('ul', { class: 'rows' }, ...next.map(goalRow))) : null,
    p.ended.length ? fold('ended', 'small', el('summary', { class: 'muted' }, `Kỳ vừa xong: ${p.ended.length} mục tiêu`), el('ul', { class: 'rows' }, ...p.ended.map(endedRow))) : null,
    p.numbers.length ? el('dl', { class: 'numbers' }, ...p.numbers.map(n => el('div', {}, el('dt', {}, n.label), el('dd', {}, W.num(n.value, n.unit)), delta(n) ?? ''))) : null);
}

// ---------- being done, and what came of it ----------
const stageOf = x => (x.stage !== 'measuring' || !x.check_at ? W.STAGE[x.stage] ?? '' : Date.parse(x.check_at) > Date.now() ? `Đo đến ${W.day(x.check_at)}` : 'Đến hạn chấm');

function running() {
  const list = S.data.running, t = S.data.topics;
  const topics = t.queued + t.handed > 0 ? el('p', { class: 'small muted' }, `${t.queued + t.handed} chủ đề bài viết đang ở chỗ đội Marketing.`) : null;
  if (!list.length && !topics) return show('running');
  show('running', el('h2', {}, 'Đang làm'), list.length ? el('ul', { class: 'rows' }, ...list.map(x => el('li', { class: 'line' },
    el('span', { class: 'grow' }, x.title),
    el('span', { class: 'aside small muted' }, stageOf(x))))) : null, topics);
}

function results() {
  const r = S.data.results, list = r.items;
  const more = button(S.history ? 'Ẩn đã quyết' : 'Xem mọi việc đã quyết', 'link after', toggleHistory);
  if (!list.length) {
    if (!S.data.running.length && !r.next_check_at && !S.data.decided) return show('results');
    return show('results', el('h2', {}, 'Kết quả'), el('p', { class: 'small muted' }, r.next_check_at ? `Chưa có việc nào đến ngày đo. Sớm nhất là ${W.day(r.next_check_at)}.` : 'Chưa có việc nào đến ngày đo.'), more);
  }
  show('results', el('h2', {}, r.measured ? `Kết quả: ${r.hits}/${r.measured} trúng` : 'Kết quả'), el('ul', { class: 'rows' }, ...list.map(x => el('li', { class: 'line' },
    el('div', { class: 'grow' }, el('div', {}, x.title), el('div', { class: 'small muted' }, x.verdict === 'unmeasured' ? x.label ?? '' : `${x.label}: mong ${W.signed(x.expected, x.unit)}, được ${W.signed(x.actual, x.unit)}`)),
    el('span', { class: 'aside' }, badge(W.VERDICT[x.verdict] ?? ['', '']))))), more);
}

function history() {
  if (!S.history) return show('history');
  const list = S.history;
  show('history', el('h2', {}, 'Đã quyết'), list.length ? el('ul', { class: 'rows' }, ...list.map(x => el('li', { class: 'line' },
    el('div', { class: 'grow' }, el('div', {}, x.title), el('div', { class: 'small muted' }, [W.day(x.at), W.DECISION[x.decision], x.by === 'soot' ? 'Soot tự chọn' : ''].filter(Boolean).join(' · '))),
    S.data.can_act && x.reopen ? button('Mở lại', 'quiet', () => act({ op: 'reopen', id: x.id }, 'Đã đưa về Chờ bạn.')) : null))) : el('p', { class: 'small muted' }, 'Chưa có quyết định nào.'));
}

async function toggleHistory() {
  if (S.history) { S.history = null; return draw(); }
  say('Đang đọc…');
  try { S.history = (await soot.view('view', { args: { history: true } })).history ?? []; say(''); } catch (e) { say(`Chưa đọc được: ${e.message}`, true); }
  draw();
}

// ---------- the page ----------
function draw() {
  if (!S.data) return;
  $('period').textContent = W.period(S.data.period);
  $('head').classList.toggle('sr', !S.data.period);
  start(); waiting(); goals(); running(); results(); history();
}

function take(out) {
  S.data = out;
  // Never redraw under an answer the owner is typing.
  if (S.form && $('note')?.value) return;
  draw();
}
async function load() {
  try { const out = await soot.view('view'); take(out); if (!S.busy && $('state').textContent === 'Đang đọc…') say(''); }
  catch (e) {
    say(`Chưa đọc được trang: ${e.message} `, true);
    $('state').append(button('Thử lại', '', () => { say('Đang đọc…'); load(); }));
  }
}

/** The plugin's own code of a refusal: `e.code` when it is one we have words for, else the "(code)" an older app leaves at
 * the end of the message. */
const codeOf = (e, words) => (Object.hasOwn(words, e?.code) ? e.code : /\(([a-z0-9_]+)\)\s*$/.exec(e?.message ?? '')?.[1]);
/** What a refusal says to a person: our words for its code, else its own message without the code. */
const refusal = (e, words) => { const code = codeOf(e, words); return Object.hasOwn(words, code) ? words[code] : `Chưa lưu được: ${String(e?.message ?? '').replace(/\s*\([a-z0-9]+(?:_[a-z0-9]+)+\)\s*$/, '')}`; };

async function act(payload, done) {
  if (S.busy) return;
  S.busy = true;
  document.querySelectorAll('button').forEach(b => { b.disabled = true; });
  say('Đang lưu…');
  try {
    await soot.run('act', payload);
    S.form = null; S.asked = null;
    say(done);
    // Saved already: a list that cannot be read again is closed, never told as a failed save.
    if (S.history) S.history = await soot.view('view', { args: { history: true } }).then(v => v.history ?? [], () => null);
  } catch (e) { say(refusal(e, W.REFUSED), true); }
  S.busy = false;
  await load();
  draw();
}

soot.ready(() => {
  const kept = soot.cached('view');
  if (kept) { take(kept); say(''); }
  soot.live(load);
});
})();
