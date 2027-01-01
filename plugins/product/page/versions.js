// Phiên bản: what waits for the owner, the versions with their items, and what is in none.
'use strict';
const versions = (() => {
const W = words, { S, $, el, say, button, sure, can, needs, facts, fold, act, openForm, isOpen, cancel, field, choose } = ui;
const CODE = ['feature', 'bug'], EDITABLE = ['idea', 'planned', 'stopped'];
const ENDED = ['live', 'done', 'dropped'], ORDER = ['asking', 'stopped', 'sent', 'planned', 'idea', 'landed', 'live', 'done', 'dropped'];
const byState = (a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state);
/** Finished, and its code is not in yet. */
const unmerged = i => i.state === 'landed' && !!i.proof?.some(p => ['waits', 'open'].includes(p.state));
const badge = i => { const [label, tone] = unmerged(i) ? W.UNMERGED : W.STATE[i.state]; return el('span', { class: `badge ${tone}` }, i.release && W.IN[i.state] ? W.IN[i.state](i.release) : label); };
const open = () => S.data.versions.filter(v => v.state !== 'out');
const itemsOf = id => S.data.items.filter(i => (i.version ?? null) === id && i.state !== 'dropped').sort(byState);
const pull = p => { const n = /\/pull\/(\d+)/.exec(p.url)?.[1], name = n ? `PR #${n}` : 'Pull request'; return el('a', { href: p.url, title: `${name} ${W.PROOF[p.state]}`, onclick: e => { e.preventDefault(); soot.open(p.url); } }, name); };
/** What shows that the code went in: the pull request, or the commit where there is none. */
const proofs = i => i.proof?.length ? el('ul', { class: 'bare' }, ...i.proof.map(p => {
  const base = S.data.repos.find(r => r.factory?.place === p.place)?.factory.settings.base ?? 'nhánh làm việc', says = `${W.PROOF[p.state]}${p.state === 'closed' ? '' : ` vào ${base}`}`;
  return el('li', {}, i.proof.length > 1 ? `${p.place}: ` : '', ...(p.url ? [pull(p), ` ${says}`] : [says[0].toUpperCase() + says.slice(1), p.commit ? `, commit ${p.commit}` : '']));
})) : null;
const atFactory = i => soot.open(`soot://task/${encodeURIComponent(i.work)}`);

// ---------- one item ----------
const openItem = i => openForm('item', i?.ref, i ? { ...i, version: i.version ?? '', repo: i.repo ?? '' }
  : { kind: 'feature', title: '', detail: '', done_when: '', repo: '', version: S.data.current ?? '', only: S.data.repos.length === 1 ? S.data.repos[0].place : '' }, { wide: !!i, focus: 'title' });
const send = i => act({ op: 'send', refs: [i.ref] }, 'Đã giao xưởng.');
function buttonsOf(i) {
  const drop = button('Bỏ', 'quiet', () => act({ op: 'drop', ref: i.ref }, 'Đã bỏ. Mở lại được ở phần Đã bỏ.')), edit = button('Sửa', '', () => openItem(i));
  switch (i.state) {
    case 'idea': return [button('Giao xưởng', 'primary', () => send(i)), button('Để dành', '', () => act({ op: 'keep', ref: i.ref }, 'Đã giữ lại, chưa giao.')), edit, drop];
    case 'planned': return [button('Giao xưởng', 'primary', () => send(i)), edit, drop];
    case 'asking': return [button('Mở việc để trả lời', 'primary', () => soot.open('soot://needs'))];
    case 'stopped': return [button('Giao lại', 'primary', () => send(i)), edit, drop];
    case 'sent': return i.work ? [button('Mở việc ở xưởng', '', () => atFactory(i))] : [];
    case 'landed': return [i.release || unmerged(i) ? null : button('Đã phát hành', 'primary', () => act({ op: 'live', ref: i.ref }, 'Đã ghi là ra rồi.')), i.work ? button('Xem kết quả', '', () => atFactory(i)) : null];
    case 'dropped': return [button('Mở lại', '', () => act({ op: 'reopen', ref: i.ref }, 'Đã mở lại.'))];
    default: return [];
  }
}
function versionPick(i) {
  if (ENDED.includes(i.state) || !S.data.can_act) return S.data.versions.find(v => v.id === i.version)?.name ?? 'Chưa xếp';
  const pick = el('select', { 'aria-label': 'Phiên bản', id: `v-${i.ref}` }, el('option', { value: '' }, 'Chưa xếp'), ...open().map(v => el('option', { value: v.id }, v.name)));
  pick.value = i.version ?? '';
  pick.addEventListener('change', () => act({ op: 'move', ref: i.ref, version: pick.value || null }, 'Đã chuyển.'));
  return pick;
}
function row(i) {
  const shown = S.open === i.ref;
  return el('li', { 'data-row': i.ref }, el('div', { class: 'line' }, el('span', { class: 'kind' }, W.KIND[i.kind]),
    button(i.title, 'open', () => { S.open = shown ? null : i.ref; S.form = null; say(''); ui.draw(); }, { 'aria-expanded': String(shown) }), ...(ENDED.includes(i.state) ? [] : i.proof ?? []).filter(p => p.url).map(p => el('span', { class: 'small' }, pull(p))), badge(i)),
  shown ? el('div', { class: 'more' }, isOpen('item', i.ref) ? itemForm() : [
    i.note ? el('p', {}, i.note) : null, i.detail ? el('p', { class: 'muted' }, i.detail) : null,
    facts([['Phiên bản', versionPick(i)], ['Xong khi', i.done_when], ['Kho mã', i.repo], ['Mã', proofs(i)], ['Từ', W.FROM[i.source]]]), el('div', { class: 'buttons' }, ...can(...buttonsOf(i)))]) : null);
}
const rows = list => el('ul', { class: 'rows' }, ...list.map(row));

// ---------- forms ----------
/** Every field shows: the team's only repository is then a choice the person sees and can take away. */
const widen = d => { if (!S.wide && !S.form.ref && CODE.includes(d.kind)) d.repo ||= d.only; S.wide = true; };
/** The team's assistant writes the request out: how it is now, what is wanted, and how to tell it is done. It fills the form; only the
 *  owner saves or gives it. What it still has to know stands under the fields. */
async function help() {
  const d = S.draft;
  if (S.helping) return;
  if (!d.title.trim()) { say('Ghi việc cần làm trước đã.', true); $('f-title').focus(); return; }
  S.helping = true; ui.draw(); say('Trợ lý đang viết rõ yêu cầu. Bạn cứ làm việc khác, xong thì chữ hiện ở đây.');
  try {
    const out = await soot.ask({ text: W.WRITE, data: { title: d.title, kind: d.kind, detail: d.detail, done_when: d.done_when, repo: d.repo || d.only || null } }), r = out?.reply?.data, text = v => (Array.isArray(v) ? v.join('\n') : typeof v === 'string' ? v : '').trim();
    if (S.draft !== d) say('Trợ lý đã viết xong, nhưng bạn đã đóng việc này. Bài viết ở trong trò chuyện của đội.');
    else {
      const asks = text(r?.questions);
      for (const [k, max] of [['title', 140], ['detail', 4000], ['done_when', 1000]]) if (text(r?.[k])) d[k] = text(r[k]).slice(0, max);
      d.said = asks ? `Trợ lý cần bạn nói thêm. Viết vào “Nói rõ hơn” rồi bấm lại:\n${asks}` : r ? '' : text(out?.reply?.text); widen(d);
      say('Trợ lý đã viết xong. Xem lại, sửa nếu cần, rồi giao.');
    }
  } catch (e) { say(e?.code === 'unsupported' ? 'Soot trên máy này còn bản cũ nên chưa nhờ được trợ lý từ đây.' : 'Trợ lý chưa viết được. Thử lại sau, hoặc tự ghi thêm chi tiết.', true); }
  S.helping = false; ui.draw();
}
function itemForm() {
  const isNew = !S.form.ref, save = toFactory => {
    const { kind, title, detail, done_when, version, only } = S.draft, repo = S.draft.repo || (isNew && !S.wide && CODE.includes(kind) ? only : '');
    if (!title.trim()) { say('Ghi việc cần làm trước đã.', true); return $('f-title').focus(); }
    return act({ op: isNew ? 'add' : 'edit', ...(isNew ? {} : { ref: S.form.ref }), send: toFactory, item: { kind, title: title.trim(), detail, done_when, repo: repo || null, version: version || null } }, toFactory ? 'Đã giao xưởng.' : 'Đã lưu.');
  };
  return el('div', { class: `form ${isNew ? 'card' : ''}` },
    field('title', 'Việc cần làm', 'input', { maxlength: '140', placeholder: 'Ví dụ: chọn nhạc nền cho thiệp' }),
    el('div', { class: 'chips', role: 'group', 'aria-label': 'Loại việc' }, ...Object.entries(W.KIND).map(([k, t]) => button(t, '', () => { S.draft.kind = k; ui.draw(); }, { 'aria-pressed': String(S.draft.kind === k) }))),
    S.wide ? [field('detail', 'Nói rõ hơn', 'textarea', { maxlength: '4000' }), field('done_when', 'Xong khi (mỗi dòng một điều)', 'textarea', { placeholder: 'Bạn nhìn vào đâu để biết là xong', maxlength: '1000' }),
      el('div', { class: 'pair' }, choose('version', 'Phiên bản', [['', 'Chưa xếp'], ...open().map(v => [v.id, v.name])]), choose('repo', 'Kho mã', [['', S.data.repos.length ? 'Để xưởng chọn' : 'Chưa khai kho nào'], ...S.data.repos.map(r => [r.place, r.place])]))] : null,
    CODE.includes(S.draft.kind) && !S.data.repos.some(r => r.factory) ? el('p', { class: 'small muted' }, 'Xưởng chưa nối kho mã nào của đội. Nối ở tab Kho mã trước thì việc này mới gộp và phát hành được.') : null,
    S.draft.said ? el('div', { class: 'ask', role: 'status' }, el('p', { class: 'small raw' }, S.draft.said)) : null,
    el('div', { class: 'buttons' }, isNew || EDITABLE.includes(S.draft.state) ? button('Lưu và giao xưởng', 'primary', () => save(true)) : null, button('Lưu', '', () => save(false)),
      ...can(button(S.helping ? 'Trợ lý đang viết…' : 'Nhờ trợ lý viết rõ', '', help, S.helping ? { disabled: true } : {})),
      S.wide ? null : button('Thêm chi tiết', 'quiet', () => { widen(S.draft); ui.draw(); }), cancel()));
}
const openVersion = v => openForm('version', v?.id, { name: '', goal: '', target: '', ...v }, { focus: 'name' });
function versionForm() {
  const id = S.form.ref, next = S.data.repos.filter(r => r.factory?.next?.version), save = () => {
    const { name, goal, target } = S.draft;
    if (!name.trim()) { say('Đặt tên phiên bản trước đã.', true); return $('f-name').focus(); }
    return act({ op: id ? 'version_edit' : 'version_add', ...(id ? { id } : {}), version: { name: name.trim(), goal: (goal ?? '').trim(), target: target || null } }, 'Đã lưu phiên bản.');
  };
  return el('div', { class: 'form card' }, el('div', { class: 'pair' }, field('name', 'Tên phiên bản', 'input', { maxlength: '40', placeholder: '1.24' }), field('target', 'Muốn ra ngày', 'input', { type: 'date' })),
    field('goal', 'Người dùng được gì', 'input', { maxlength: '160' }), next.length ? el('p', { class: 'small muted' }, `Đây là kế hoạch của bạn. Số bản thật do xưởng tính lúc phát hành, bản kế tiếp dự kiến là ${next.map(r => (next.length > 1 ? `${r.place} ${r.factory.next.version}` : r.factory.next.version)).join(', ')}.`) : null,
    el('div', { class: 'buttons' }, button('Lưu', 'primary', save), id && !itemsOf(id).length ? sure('Xóa phiên bản', 'Bấm lần nữa để xóa', () => act({ op: 'version_remove', id }, 'Đã xóa phiên bản.')) : null, cancel()));
}

// ---------- the tab ----------
const waits = () => S.data.items.filter(i => ['asking', 'stopped', 'idea'].includes(i.state)).sort(byState);
function waiting() {
  const list = waits(), o = S.data.offer;
  if (!list.length && !o) return null;
  return el('section', { 'aria-label': 'Chờ bạn' }, el('h2', {}, 'Chờ bạn'), el('ul', { class: 'rows' }, o ? repos.offered(o) : null, ...list.map(i => el('li', { class: 'line', 'data-row': `w-${i.ref}` },
    el('div', { class: 'grow' }, el('div', {}, i.title), el('div', { class: 'small muted' }, i.note || `${W.STATE[i.state][0]} · ${W.FROM[i.source]}`)), el('div', { class: 'buttons' }, ...can(...buttonsOf(i).slice(0, i.state === 'idea' ? 2 : 1)))))));
}
/** Where the finished work of a version waits for its release; before all of it is made, only that a schedule may take a part of it out. */
function waitsFor(v) {
  const list = v.releases, early = list.filter(r => r.by_itself).map(r => r.place), others = list.reduce((n, r) => n + r.others, 0);
  if (!v.ready) return early.length ? el('p', { class: 'small muted' }, `${early.join(', ')} ra theo lịch, nên phần đã xong có thể tới khách trước khi đủ việc. Muốn ra cùng lúc thì đặt kho chỉ ra khi có người bấm.`) : null;
  return list.length ? el('div', { class: 'ask' }, el('ul', { class: 'plain' }, ...list.map(r => el('li', {}, `${r.place} ${r.version ?? ''}`.trim(), `: ${W.RELEASE[r.state]}${r.state === 'blocked' ? `, ${W.BLOCKED[r.problem] ?? 'xem việc chờ bạn'}` : ''}${r.state === 'ask' && r.refused ? `. Lần trước chưa được: ${W.REFUSED[r.refused] ?? 'xem ở máy có xưởng'}` : ''}`))),
    others ? el('p', { class: 'small muted' }, `Cùng ra còn ${others} thay đổi ngoài phiên bản này.`) : null) : null;
}
function press(v, items) {
  const n = v.releases.filter(r => r.state === 'ask').length;
  if (v.ready && n) return button(n > 1 ? `Đề nghị phát hành ${n} kho` : 'Đề nghị phát hành', 'primary', () => act({ op: 'version_ask', id: v.id }, 'Đã đề nghị. Bạn đồng ý trong việc chờ bạn thì bản mới ra.'));
  if (v.ready && v.releases.some(r => r.state === 'waits')) return needs();
  return v.ready && items.every(i => ENDED.includes(i.state) || i.state === 'landed' && !i.release) ? button('Phiên bản này đã ra', 'primary', () => act({ op: 'version_out', id: v.id }, `Đã ghi là phiên bản ${v.name} đã ra.`)) : null;
}
function block(v) {
  if (isOpen('version', v.id)) return versionForm();
  const items = itemsOf(v.id), over = items.filter(i => ENDED.includes(i.state)).length, left = items.filter(i => i.state === 'planned'), isOut = v.state === 'out';
  const when = isOut ? `ra ngày ${W.day(v.out_at)}${v.number && v.number !== v.name ? `, bản ${v.number}` : ''}` : v.target ? `muốn ra ${W.day(v.target)}` : '';
  return el('section', { class: 'version', 'data-row': `s-${v.id}`, 'aria-label': `Phiên bản ${v.name}` },
    el('header', {}, el('div', { class: 'grow' }, el('h2', {}, `Phiên bản ${v.name}`), el('p', { class: 'muted' }, [v.goal, when, items.length ? `${over}/${items.length} đã ra` : ''].filter(Boolean).join(' · '))),
      ...can(...(isOut ? [button('Mở lại', 'quiet', () => act({ op: 'version_reopen', id: v.id }, 'Đã mở lại. Thêm việc vào được.'))] : [left.length ? button(`Giao ${left.length} việc chưa giao`, '', () => act({ op: 'send', refs: left.map(i => i.ref) }, `Đã giao xưởng ${left.length} việc.`)) : null,
        press(v, items), button('Sửa phiên bản', 'quiet', () => openVersion(v))]))),
    isOut ? null : waitsFor(v),
    items.length ? el('div', { class: 'bar', 'aria-hidden': 'true' }, ...items.toReversed().map(i => el('i', { class: i.state }))) : null,
    items.length ? rows(items) : el('p', { class: 'muted' }, 'Chưa có việc nào. Thêm việc mới, hoặc chuyển một việc chưa xếp vào đây.'));
}
function draw() {
  const out = S.data.versions.filter(v => v.state === 'out'), loose = itemsOf(null), dropped = S.data.items.filter(i => i.state === 'dropped');
  if (!S.data.versions.length && !S.data.items.length && !S.form && !S.data.offer) return [el('div', { class: 'empty' }, el('h2', {}, 'Chưa có việc nào'), el('p', {}, 'Ghi một việc đội muốn làm: tính năng, lỗi, video, bài viết. Xưởng làm xong thì kết quả về đây.'), ...can(button('Thêm việc', 'primary', () => openItem())))];
  return [isOpen('item') ? itemForm() : null, isOpen('version') ? versionForm() : null, waiting(), ...open().map(block),
    loose.length ? el('section', { 'aria-label': 'Chưa xếp' }, el('h2', {}, 'Chưa xếp phiên bản'), rows(loose)) : null,
    out.length ? fold('out', `Đã ra (${out.length})`, ...out.map(block)) : null, dropped.length ? fold('dropped', `Đã bỏ (${dropped.length})`, rows(dropped)) : null];
}
return { label: 'Phiên bản', draw, waits: () => waits().length + (S.data.offer ? 1 : 0), buttons: () => [button('Phiên bản mới', '', () => openVersion()), button('Thêm việc', 'primary', () => openItem())] };
})();
