// Mục tiêu (small-business). The kit (_kit/piece.js) carries the bridge: soot.view reads goal_page_view,
// soot.action runs goal_page_action. Text is set only as text (soot.el); no inline style. The view model
// carries codes and numbers; the words are here.
'use strict';
(() => {
const $ = id => document.getElementById(id);
const el = (...a) => soot.el(...a);
const LEVEL = { direction: 'Hướng đi', cycle: 'Mục tiêu chu kỳ', team: 'Mục tiêu đội' };
const STATUS = { draft: ['Nháp', 'warning'], active: ['Đang chạy', 'success'], done: ['Xong', ''], dropped: ['Đã bỏ', ''] };
const S = { closed: false, busy: false, data: null };

const num = v => (typeof v === 'number' && Number.isFinite(v) ? String(Math.round(v * 100) / 100) : '');
const say = (text, cls = 'muted') => { $('state').textContent = text; $('state').className = cls; };
const dates = g => (g.start || g.end ? `${g.start || '…'} → ${g.end || '…'}` : '');

function metricLine(g) {
  if (!g.metric) return 'Chưa có chỉ số';
  const m = g.metric, unit = m.unit ? ` ${m.unit}` : '';
  const from = num(m.baseline), to = num(m.target);
  return `${m.ref}: ${from || '?'} → ${to || '?'}${unit}${m.good === 'down' ? ' (càng thấp càng tốt)' : ''}`;
}
function lastLine(g) {
  if (!g.last) return g.status === 'active' ? 'Chưa báo tiến độ' : '';
  const v = num(g.last.value);
  return `Lần báo ${String(g.last.at).slice(0, 10)}: ${v ? `${v}, ` : ''}tự tin ${g.last.confidence}/10${g.last.note ? ` · ${g.last.note}` : ''}`;
}

function actions(g) {
  if (!S.data?.can_act) return [];
  const out = [];
  const btn = (label, op, cls = '') => el('button', { type: 'button', class: cls, onclick: e => act(e.currentTarget, g, op) }, label);
  if (g.status === 'draft') out.push(btn('Duyệt', 'approve', 'primary'), btn('Bỏ', 'dropped', 'quiet'));
  if (g.status === 'active') out.push(btn('Xong', 'done'), btn('Bỏ', 'dropped', 'quiet'));
  return out;
}

function goalCard(g) {
  const [label, tone] = STATUS[g.status] ?? [g.status, ''];
  const rails = (g.guardrails ?? []).map(r => `${r.ref} ${r.good === 'down' ? '≤' : '≥'} ${num(r.limit)}${r.unit ? ` ${r.unit}` : ''}`);
  return el('li', { class: 'card goal stack tight' },
    el('div', { class: 'row between' },
      el('strong', { class: 'grow' }, g.title),
      el('span', { class: `badge ${tone}` }, label)),
    el('p', { class: 'small' }, [g.level === 'team' && g.team ? `Đội ${g.team}` : '', g.project ? `Dự án ${g.project}` : '', dates(g)].filter(Boolean).join(' · ')),
    el('p', {}, metricLine(g)),
    ...(rails.length ? [el('p', { class: 'small muted' }, `Ngưỡng an toàn: ${rails.join('; ')}`)] : []),
    ...(lastLine(g) ? [el('p', { class: 'small muted' }, lastLine(g))] : []),
    ...(g.why ? [el('p', { class: 'small muted why' }, g.why)] : []),
    ...(actions(g).length ? [el('div', { class: 'row' }, ...actions(g))] : []));
}

function draw(out) {
  S.data = out;
  $('scope').textContent = out.project ? `Dự án ${out.project} · chu kỳ ${out.rules.cycle_weeks} tuần` : `Mọi dự án · chu kỳ ${out.rules.cycle_weeks} tuần`;
  const next = $('next');
  if (!S.closed && out.drafts > 0) {
    next.hidden = false;
    next.replaceChildren(el('strong', {}, `${out.drafts} mục tiêu nháp chờ duyệt`),
      el('span', { class: 'muted' }, out.can_act ? 'Duyệt hoặc bỏ từng cái bên dưới. Mục tiêu chỉ chạy khi đã duyệt.' : 'Người chủ duyệt trong Cần bạn hoặc trên trang này.'));
  } else next.hidden = true;
  const sections = [];
  for (const level of ['direction', 'cycle', 'team']) {
    const list = out.goals.filter(g => g.level === level);
    if (!list.length) continue;
    sections.push(el('section', { class: 'stack tight' }, el('h2', {}, `${LEVEL[level]} (${list.length})`), el('ul', { class: 'list stack' }, ...list.map(goalCard))));
  }
  if (!sections.length) sections.push(el('p', { class: 'empty' }, S.closed ? 'Chưa có mục tiêu nào đã đóng.' : 'Chưa có mục tiêu. Nhờ Lead đề xuất mục tiêu từ điều bạn muốn đạt được.'));
  $('levels').replaceChildren(...sections);
}

async function load() {
  const project = soot.project?.id;
  const input = { ...(project ? { project } : {}), ...(S.closed ? { closed: true } : {}) };
  try { draw(await soot.view(input)); if (!S.busy) say(''); }
  catch (err) { say(`Chưa đọc được mục tiêu: ${err.message}`, 'error'); }
}

const REFUSED = {
  goal_cap_project: 'Dự án đã đủ số mục tiêu chu kỳ đang chạy. Đóng hoặc bỏ một mục tiêu trước.',
  goal_cap_team: 'Đội đã đủ số mục tiêu đang chạy. Đóng hoặc bỏ một mục tiêu trước.',
  goal_direction_exists: 'Dự án đã có một hướng đi đang chạy. Đóng hoặc bỏ nó trước.',
  goal_guardrail_required: 'Mục tiêu chu kỳ cần ít nhất một ngưỡng an toàn. Nhờ Lead thêm rồi duyệt lại.',
  stale: 'Mục tiêu vừa đổi. Trang đã đọc lại, bạn bấm lại nếu vẫn muốn.',
};

async function act(button, g, op) {
  if (S.busy) return;
  S.busy = true; button.disabled = true;
  say('Đang lưu…');
  try {
    await soot.action({ op, id: g.id, revision: g.revision });
    say(op === 'approve' ? `Đã duyệt: ${g.title}` : op === 'done' ? `Đã đóng: ${g.title}` : `Đã bỏ: ${g.title}`, 'muted');
  } catch (err) {
    say(REFUSED[err.code] ?? `Chưa lưu được: ${err.message}`, 'error');
  } finally {
    S.busy = false; button.disabled = false;
    await load();
  }
}

soot.ready(() => {
  $('closed').addEventListener('change', e => { S.closed = e.currentTarget.checked; load(); });
  const kept = soot.cached({ ...(soot.project?.id ? { project: soot.project.id } : {}) });
  if (kept) draw(kept);
  soot.on('context', load);
  soot.live(load);
});
})();
