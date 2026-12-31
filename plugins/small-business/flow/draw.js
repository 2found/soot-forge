// Draws a map twice: the whole business on one board, a column per stage, and one flow as a track read left to right. What starts it, the blocks of work with
// the face of who carries each, a red block where the owner decides, and what the customer gets. `make` is the kit's soot.el
// or anything like it, so the same drawing serves the page and a document. Text is only ever set as text.
'use strict';
const drawing = ({ make: el, faces, words: W, doc }) => {
  const ICON = {
    clock: 'M12 6v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
    customer: 'M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z',
    person: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    team: 'M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8 6.2 21l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.8-.7-.7-2.8Z',
    change: 'M22 12h-4l-3 8L9 4l-3 8H2',
    service: 'M4 5h16v5H4ZM4 14h16v5H4ZM8 7.5v0M8 16.5v0',
    back: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
    arrow: 'M4 12h14M13 7l5 5-5 5',
    flag: 'M5 21V4h13l-3 4.5L18 13H5',
  };
  const icon = (name, cls = 'icon') => { const s = faces.node(doc, 'svg', { viewBox: '0 0 24 24', class: cls, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }); s.append(faces.node(doc, 'path', { d: ICON[name] })); return s; };
  const STARTED = { clock: 'Tới giờ', customer: 'Khách', person: 'Bạn', team: 'Đội khác', change: 'Khi có thay đổi' };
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

  /** One flow on the board: what starts it, its name, who works in it, and the owner's mark where they decide. */
  function chip(f, on, go) {
    const seen = new Set(), who = f.steps.map(s => s.who).filter(w => w.kind !== 'customer' && !seen.has(w.id ?? w.kind + w.name) && seen.add(w.id ?? w.kind + w.name));
    const mine = who.some(w => w.kind === 'person'), waits = (f.waits ?? []).reduce((n, w) => n + w.n, 0), state = f.state && f.state !== 'ok' && f.state !== 'new' ? W.STATE[f.state] : '';
    const said = [STARTED[f.start.kind], who.map(nameOf).join(', '), mine ? 'có bước bạn quyết' : '', waits ? `${waits} việc chờ bạn` : '', state].filter(Boolean).join('. ');
    return el('li', {}, el('button', { type: 'button', class: 'chip', 'aria-pressed': String(on), 'aria-label': `${f.name}. ${said}`, onclick: () => go(f.id) },
      el('span', { class: 'chip-name' }, icon(f.start.kind), el('span', { class: 'grow' }, f.name)),
      el('span', { class: 'chip-who' }, ...who.map(mark), state ? el('span', { class: `tag ${TONE[f.state]}` }, state.toLowerCase()) : null, waits ? el('span', { class: 'tag mine-tag' }, `${waits} chờ`) : null, f.gap ? el('span', { class: 'tag warning' }, 'còn hở') : null)));
  }

  /** The whole business at once. `under(stage)` is what opens right under a stage, where the board is a list. */
  function board(m, { at, go, under = () => null }) {
    return [el('ol', { class: 'board' }, ...m.stages.map((s, i) => el('li', { class: 'column' },
      el('div', { class: 'station' }, el('span', { class: 'no', 'aria-hidden': 'true' }, String(i + 1)), el('h3', {}, s.name), s.about ? el('p', { class: 'small muted' }, s.about) : null),
      el('ul', { class: 'chips' }, ...s.flows.map(f => chip(f, f.id === at, go))), under(s)))),
    m.loop ? el('p', { class: 'loop' }, icon('back'), el('span', {}, m.loop)) : null,
    el('p', { class: 'legend small muted' }, ...[['clock', 'tự chạy tới giờ'], ['customer', 'khách bắt đầu'], ['team', 'đội khác nhờ']].filter(([k]) => m.starts.has(k)).map(([k, t]) => el('span', {}, icon(k), t)), el('span', {}, icon('person', 'icon face mine-mark'), 'bạn quyết'))].filter(Boolean);
  }

  const has = (s, f) => !!(s.uses || s.gives || (s.repeats ?? []).some(id => f.repeats.some(r => r.id === id && r.title)));

  /** What one step uses and gives, and the repeats that run it, opened under the track. */
  function detail(f, s, open) {
    const own = (s.repeats ?? []).map(id => f.repeats.find(r => r.id === id)).filter(Boolean);
    return el('div', { class: 'detail' }, el('p', {}, el('strong', {}, `${nameOf(s.who)}: `), s.do),
      el('dl', {}, ...[['Dùng', s.uses], ['Cho ra', s.gives]].filter(([, v]) => v).flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])),
      own.length ? el('ul', { class: 'repeats' }, ...own.map(r => repeat(r, open))) : null);
  }
  function repeat(r, open) {
    const said = [r.title ? W.rhythm(r) : '', r.now === 'ok' && r.last ? `gần nhất ${W.moment(r.last)}` : W.STATE[r.now].toLowerCase(), r.fires_7d ? `${r.fires_7d} lần trong 7 ngày${r.woke_7d === 0 ? ', không tốn AI' : r.woke_7d < r.fires_7d ? `, ${r.woke_7d} lần cần AI` : ''}` : ''].filter(Boolean).join(' · ');
    return el('li', {}, el('span', { class: `dot ${TONE[r.now]}`, 'aria-hidden': 'true' }), el('span', { class: 'grow' }, el('span', {}, r.title ?? 'Một việc lặp lại đã bị xoá'), el('span', { class: 'small muted' }, said)),
      open && r.title ? el('button', { type: 'button', class: 'quiet', onclick: () => open(`soot://task/${r.id}`) }, 'Mở') : null);
  }

  function step(f, s, i, at, pick) {
    const mine = s.who.kind === 'person', inside = [
      el('span', { class: 'who' }, mark(s.who), el('span', {}, nameOf(s.who))),
      el('span', { class: 'do' }, s.do), s.when ? el('span', { class: 'when' }, s.when) : null,
      ...(mine ? (f.waits ?? []).map(w => el('span', { class: 'waits' }, `${w.name} đang chờ bạn: ${w.n}`)) : [])].filter(Boolean);
    const cls = `block${mine ? ' mine' : ''}`;
    return el('li', { class: 'node' }, icon('arrow', 'icon arrow'), pick && has(s, f) ? el('button', { type: 'button', class: cls, 'aria-expanded': String(at === i), onclick: () => pick(f.id, i) }, ...inside) : el('div', { class: cls }, ...inside));
  }

  /** One flow. `at` is the open step, `pick` opens one, `more` adds what the page puts at its end. */
  function flow(f, m, { at = null, pick = null, open = null, more = null } = {}) {
    const start = el('li', { class: 'node start' }, el('div', { class: 'block' }, el('span', { class: 'who' }, icon(f.start.kind, 'icon'), el('span', {}, STARTED[f.start.kind])), el('span', { class: 'do' }, f.start.text)));
    const end = el('li', { class: 'node end' }, icon('arrow', 'icon arrow'), el('div', { class: 'block' }, el('span', { class: 'who' }, icon('flag'), el('span', {}, 'Kết quả')), el('span', { class: 'do' }, f.end.text), f.end.where ? el('span', { class: 'where' }, ...f.end.where.map(w => el('span', {}, w))) : null));
    const facts = [f.money ? ['Mang về', f.money] : null, f.next ? ['Rồi tới', f.next.map(id => m.names.get(id)).filter(Boolean).join(', ')] : null].filter(Boolean);
    return el('article', { class: 'flow', id: `flow-${f.id}`, 'aria-label': f.name },
      el('div', { class: 'flow-head' }, el('h3', { tabindex: '-1' }, f.name), status(f)),
      f.why ? el('p', { class: 'muted why' }, f.why) : null,
      el('ol', { class: 'track' }, start, ...f.steps.map((s, i) => step(f, s, i, at, pick)), end),
      at !== null && f.steps[at] ? detail(f, f.steps[at], open) : null,
      facts.length ? el('dl', { class: 'facts' }, ...facts.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])) : null,
      f.gap ? el('p', { class: 'gap' }, el('strong', {}, 'Còn hở: '), f.gap) : null, more);
  }

  const stage = (s, i, m, opts) => el('section', { class: 'stage', id: `stage-${s.id}`, 'aria-labelledby': `name-${s.id}` },
    el('div', { class: 'stage-head' }, el('span', { class: 'no', 'aria-hidden': 'true' }, String(i + 1)), el('div', {}, el('h2', { id: `name-${s.id}` }, s.name), s.about ? el('p', { class: 'muted' }, s.about) : null)),
    ...s.flows.map(f => flow(f, m, opts(f))));

  /** What already runs, before a map was drawn: a few rows each, the rest folded. */
  const KEEP = 4;
  function sketch(rows) {
    return rows.map(r => {
      const all = [...r.ways.map(w => el('li', {}, el('span', { class: 'dot success', 'aria-hidden': 'true' }), el('span', {}, `Trả lời người nhắn ở ${w.name}`))), ...r.repeats.map(x => repeat(x, null))], rest = all.slice(KEEP);
      return el('li', {}, el('span', { class: 'who' }, faces.face(doc, r.id), el('strong', {}, r.name)), r.description ? el('p', { class: 'small muted' }, r.description) : null,
        el('ul', { class: 'repeats' }, ...all.slice(0, KEEP)), rest.length ? el('details', {}, el('summary', { class: 'small muted' }, `Thêm ${rest.length} việc`), el('ul', { class: 'repeats' }, ...rest)) : null);
    });
  }
  return { board, stage, flow, sketch, repeat, icon };
};
if (typeof module !== 'undefined') module.exports = drawing;
