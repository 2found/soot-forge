// Draws the business as rows that read like a sentence, left to right: when something happens, the team does this, the
// owner decides that, and this comes of it. A pressed row opens its steps and what it reaches. `make` is the kit's soot.el
// or anything like it. Text is only ever set as text.
'use strict';
const drawing = ({ make: el, faces, words: W, doc }) => {
  const ICON = {
    clock: 'M12 6v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
    customer: 'M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z',
    person: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    team: 'M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8 6.2 21l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.8-.7-.7-2.8Z',
    change: 'M22 12h-4l-3 8L9 4l-3 8H2',
    service: 'M4 5h16v5H4ZM4 14h16v5H4ZM8 7.5v0M8 16.5v0',
    more: 'M9 6l6 6-6 6',
  };
  const icon = (name, cls = 'icon') => { const s = faces.node(doc, 'svg', { viewBox: '0 0 24 24', class: cls, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }); s.append(faces.node(doc, 'path', { d: ICON[name] })); return s; };
  const mark = who => (who.kind === 'soot' ? faces.face(doc, who.id) : who.kind === 'person' ? icon('person', 'icon face mine-mark') : icon(who.kind, 'icon face plain'));
  const nameOf = who => who.name || 'Bạn';
  const TONE = { ok: 'success', failed: 'error', held: 'warning', gone: 'warning', paused: '', draft: 'warning', new: '' };

  /** What the flow says of itself now: one state when all of it is so, else how many are. */
  function status(f) {
    if (!f.state) return null;
    const same = f.repeats.filter(r => r.now === f.state), all = same.length === f.repeats.length || f.state === 'ok';
    const label = all ? W.STATE[f.state] : `${same.length} việc ${W.STATE[f.state].toLowerCase()}`;
    const last = same.map(r => r.last).filter(Boolean).sort().at(-1), when = f.state === 'new' ? (f.comes ? `lần đầu ${W.moment(f.comes)}` : '') : last && ['ok', 'failed'].includes(f.state) ? W.moment(last) : '';
    return el('span', { class: `state ${TONE[f.state]}` }, el('span', { class: 'dot', 'aria-hidden': 'true' }), when ? `${label} · ${when}` : label);
  }

  const COLUMNS = [['when', 'Khi'], ['does', 'Đội làm'], ['you', 'Bạn quyết'], ['result', 'Kết quả']];
  const heads = () => el('div', { class: 'heads', 'aria-hidden': 'true' }, ...COLUMNS.map(([k, name]) => el('span', { class: k }, name)));

  /** What a flow reads, changes and sends, a line each: the owner sees where its work lands. */
  const REACH = [['Đọc', t => t.how === 'read'], ['Đổi trong sản phẩm', t => t.place === 'product'], ['Ghi lại', t => t.how === 'write' || t.how === 'use'], ['Gửi ra ngoài', t => t.how === 'send' || t.how === 'money']];
  function reach(f) {
    const left = new Set(f.touches), take = is => [...left].filter(t => is(t) && left.delete(t));
    // In the product, what was done says more than the product's own name.
    const said = t => (t.place === 'product' && t.how !== 'read' && t.does.length ? t.does.slice(0, 4).join(', ') : W.placeName(t)) + (t.calls ? ` (${W.times(t.calls)})` : '');
    return REACH.map(([name, is]) => [name, take(is).map(said).join(', ')]).filter(([, v]) => v);
  }

  /** A row opened: the steps when one sentence was not enough, what runs it, what it reaches, and what the team added. */
  function inside(f, m, open, more) {
    const lines = [...reach(f), ...(f.more ?? []).map(x => [x.label, x.text])], began = W.began(f.began, m.ways);
    const counted = [began && `${began}.`, f.shared ? `${f.shared.name} làm ${f.shared.flows} luồng như thế này, số lần là của cả ${f.shared.flows}.` : ''].filter(Boolean).join(' ');
    return el('div', { class: 'inside', id: `in-${f.id}` },
      f.gap ? el('p', { class: 'gap' }, el('strong', {}, 'Còn hở: '), f.gap) : null,
      f.steps ? el('ol', { class: 'steps' }, ...f.steps.map(s => el('li', { class: s.who.kind === 'person' ? 'mine' : '' }, mark(s.who), el('span', {}, el('strong', {}, nameOf(s.who)), ' ', s.do)))) : null,
      lines.length ? el('dl', { class: 'facts' }, ...lines.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])) : null,
      counted ? el('p', { class: 'small muted' }, counted) : null,
      f.repeats.length ? el('ul', { class: 'repeats', 'aria-label': 'Việc tự chạy' }, ...f.repeats.map(r => repeat(r, open))) : null,
      f.screen && open ? el('div', { class: 'buttons' }, el('button', { type: 'button', onclick: () => open(`soot://miniapp/${f.screen.slice(3)}`) }, 'Mở trang riêng')) : null, more);
  }

  /** One flow as a row. Its name is the button; `at` says whether it is open. */
  function row(f, m, { at, press, open, more }) {
    const cell = { when: [icon(f.when.kind), el('span', {}, f.when.text)], does: [el('span', { class: 'by' }, el('span', { class: 'sr' }, `${f.by.map(nameOf).join(', ')}: `), ...f.by.map(mark)), el('span', {}, f.does)],
      you: f.you ? [el('span', {}, f.you), f.waits ? el('strong', {}, `${f.waits} đang chờ`) : null] : [el('span', { class: 'muted' }, 'Không cần')], result: [el('span', {}, f.result)] };
    return el('li', { class: `flow${at ? ' open' : ''}`, id: `flow-${f.id}` },
      el('div', { class: 'flow-head' }, el('h3', {}, el('button', { type: 'button', class: 'name', 'aria-expanded': String(at), onclick: () => press(f.id) }, icon('more', 'icon turn'), f.name)), f.gap && !at ? el('span', { class: 'tag warning' }, 'còn hở') : null, status(f)),
      el('dl', { class: 'line' }, ...COLUMNS.map(([k, name]) => el('div', { class: `${k}${k === 'you' && f.you ? ' mine' : ''}` }, el('dt', {}, name), el('dd', {}, ...cell[k].filter(Boolean))))),
      at ? inside(f, m, open, more) : null);
  }

  const rows = (m, only, opts) => [heads(), ...m.groups.map(g => [g.name, g.flows.filter(only)]).filter(([, l]) => l.length).map(([name, l]) => el('section', { class: 'group', 'aria-label': name || 'Các luồng' }, name ? el('h2', {}, name) : null, el('ul', { class: 'flows' }, ...l.map(f => row(f, m, opts(f))))))];

  function repeat(r, open) {
    const said = [r.title ? W.rhythm(r) : '', r.now === 'ok' && r.last ? `gần nhất ${W.moment(r.last)}` : W.STATE[r.now].toLowerCase(), r.fires_7d ? `${r.fires_7d} lần trong 7 ngày${r.woke_7d === 0 ? ', không tốn AI' : r.woke_7d < r.fires_7d ? `, ${r.woke_7d} lần cần AI` : ''}` : ''].filter(Boolean).join(' · ');
    return el('li', {}, el('span', { class: `dot ${TONE[r.now]}`, 'aria-hidden': 'true' }), el('span', { class: 'grow' }, el('span', {}, r.title ?? 'Một việc lặp lại đã bị xoá'), el('span', { class: 'small muted' }, said)),
      open && r.title ? el('button', { type: 'button', class: 'quiet', onclick: () => open(`soot://task/${r.id}`) }, 'Mở') : null);
  }

  /** What already runs, before a map was drawn: a few rows each, the rest folded. */
  const KEEP = 4;
  function sketch(rows) {
    return rows.map(r => {
      const all = [...r.ways.map(w => el('li', {}, el('span', { class: 'dot success', 'aria-hidden': 'true' }), el('span', {}, `Trả lời người nhắn ở ${w.name}`))), ...r.repeats.map(x => repeat(x, null))], rest = all.slice(KEEP);
      return el('li', {}, el('span', { class: 'who' }, faces.face(doc, r.id), el('strong', {}, r.name)), r.description ? el('p', { class: 'small muted' }, r.description) : null,
        el('ul', { class: 'repeats' }, ...all.slice(0, KEEP)), rest.length ? el('details', {}, el('summary', { class: 'small muted' }, `Thêm ${rest.length} việc`), el('ul', { class: 'repeats' }, ...rest)) : null);
    });
  }
  return { rows, sketch, repeat };
};
if (typeof module !== 'undefined') module.exports = drawing;
