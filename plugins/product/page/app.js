// Sản phẩm (product): what waits for the owner, the versions with their items, and the code with how it is deployed.
// soot.view('view') reads product_view, soot.run('act') runs product_action. Text is set only as text (soot.el).
'use strict';
(() => {
const W = words, $ = id => document.getElementById(id), el = (...a) => soot.el(...a);
const S = { data: null, tab: 'work', open: null, form: null, draft: null, busy: false, folds: new Set() };
const CODE = ['feature', 'bug'];
const ENDED = ['live', 'done', 'dropped'], ORDER = ['asking', 'stopped', 'sent', 'planned', 'idea', 'landed', 'live', 'done', 'dropped'];

const say = (text, error = false) => { $('state').textContent = text; $('state').className = error ? 'error' : 'muted'; };
const button = (label, cls, run, more = {}) => el('button', { type: 'button', class: cls, onclick: run, ...(S.busy ? { disabled: true } : {}), ...more }, label);
const badge = state => { const [label, tone] = W.STATE[state]; return el('span', { class: `badge ${tone}` }, label); };
const can = (...kids) => (S.data.can_act ? kids : []);
const versionOf = id => S.data.versions.find(v => v.id === id);
const itemsOf = id => S.data.items.filter(i => (i.version ?? null) === id && i.state !== 'dropped').sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));

/** What a refusal says: the plugin's own words, without the code an older app leaves at the end. */
const refusal = e => `Chưa lưu được: ${String(e?.message ?? '').replace(/\s*\([a-z0-9_]+\)\s*$/, '')}`;
async function act(payload, done) {
  if (S.busy) return false;
  S.busy = true; draw(); say('Đang lưu…');
  let ok = true;
  try { const out = (await soot.run('act', payload))?.output, bad = out?.failed?.[0]; if (bad) say(bad.note, true); else say(out?.sent?.find(x => x.note)?.note ?? done); } catch (e) { ok = false; say(refusal(e), true); }
  S.busy = false;
  if (ok) S.form = S.draft = null;
  await load();
  return ok;
}

// ---------- one item ----------
const send = i => act({ op: 'send', refs: [i.ref] }, 'Đã giao xưởng.');
function buttonsOf(i) {
  const drop = button('Bỏ', 'quiet', () => act({ op: 'drop', ref: i.ref }, 'Đã bỏ. Mở lại được ở phần Đã bỏ.')), edit = button('Sửa', '', () => openForm('item', i));
  switch (i.state) {
    case 'idea': return [button('Giao xưởng', 'primary', () => send(i)), button('Để dành', '', () => act({ op: 'keep', ref: i.ref }, 'Đã giữ lại, chưa giao.')), edit, drop];
    case 'planned': return [button('Giao xưởng', 'primary', () => send(i)), edit, drop];
    case 'asking': return [button('Trả lời ở Cần bạn', 'primary', () => soot.open('soot://needs'))];
    case 'stopped': return [button('Giao lại', 'primary', () => send(i)), edit, drop];
    case 'sent': return i.work ? [button('Mở việc ở xưởng', '', () => soot.open(`soot://task/${encodeURIComponent(i.work)}`))] : [];
    case 'landed': return [button('Đã phát hành', 'primary', () => act({ op: 'live', ref: i.ref }, 'Đã ghi là ra rồi.')), ...(i.work ? [button('Xem kết quả', '', () => soot.open(`soot://task/${encodeURIComponent(i.work)}`))] : [])];
    case 'dropped': return [button('Mở lại', '', () => act({ op: 'reopen', ref: i.ref }, 'Đã mở lại.'))];
    default: return [];
  }
}
function versionPick(i) {
  if (ENDED.includes(i.state) || !S.data.can_act) return versionOf(i.version)?.name ?? 'Chưa xếp';
  const pick = el('select', { 'aria-label': 'Phiên bản', id: `v-${i.ref}` }, el('option', { value: '' }, 'Chưa xếp'), ...S.data.versions.filter(v => v.state !== 'out').map(v => el('option', { value: v.id }, v.name)));
  pick.value = i.version ?? '';
  pick.addEventListener('change', () => act({ op: 'move', ref: i.ref, version: pick.value || null }, 'Đã chuyển.'));
  return pick;
}
function row(i) {
  const open = S.open === i.ref, facts = [['Phiên bản', versionPick(i)], ['Xong khi', i.done_when], ['Kho mã', i.repo], ['Từ', W.FROM[i.source]]].filter(([, v]) => v);
  return el('li', {}, el('div', { class: 'line' }, el('span', { class: 'kind' }, W.KIND[i.kind]),
    button(i.title, 'open', () => { S.open = open ? null : i.ref; S.form = null; say(''); draw(); }, { 'aria-expanded': String(open) }), badge(i.state)),
  open ? el('div', { class: 'more' }, S.form?.ref === i.ref ? itemForm() : [
    i.note ? el('p', {}, i.note) : null, i.detail ? el('p', { class: 'muted' }, i.detail) : null,
    el('dl', {}, ...facts.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])), el('div', { class: 'buttons' }, ...can(...buttonsOf(i)))]) : null);
}

// ---------- forms ----------
function openForm(what, i, version) {
  S.form = { what, ref: i?.ref ?? null };
  S.draft = what === 'repo' ? repoDraft(i) : what === 'profile' ? { ...S.data.product } : what === 'item' ? { kind: 'feature', title: '', detail: '', done_when: '', repo: '', version: version ?? S.data.current ?? '', ...(S.data.repos.length === 1 ? { only: S.data.repos[0].place } : {}), ...(i ? { ...i, version: i.version ?? '', repo: i.repo ?? '' } : {}) } : { name: '', goal: '', target: '', ...(i ?? {}) };
  S.wide = !!i; say('');
  draw();
  for (const id of ['f-title', 'f-name', 'f-product', 'f-place', 'f-remote']) if ($(id)) { $(id).focus(); break; }
}
const field = (key, label, tag = 'input', props = {}) => {
  const n = el(tag, { id: `f-${key}`, ...(tag === 'input' ? { type: 'text' } : {}), ...props });
  n.value = S.draft[key] ?? '';
  n.addEventListener('input', () => { S.draft[key] = n.value; });
  return el('label', {}, label, n);
};
const choose = (key, label, options) => {
  const n = el('select', { id: `f-${key}` }, ...options.map(([v, t]) => el('option', { value: v }, t)));
  n.value = S.draft[key] ?? '';
  n.addEventListener('change', () => { S.draft[key] = n.value; });
  return el('label', {}, label, n);
};
const cancel = () => button('Thôi', 'quiet', () => { S.form = S.draft = null; draw(); });
function itemForm() {
  const isNew = !S.form.ref, save = toFactory => {
    const { kind, title, detail, done_when, version, only } = S.draft, repo = S.draft.repo || (isNew && !S.wide && CODE.includes(kind) ? only : '');
    if (!title.trim()) { say('Ghi việc cần làm trước đã.', true); return $('f-title').focus(); }
    return act({ op: isNew ? 'add' : 'edit', ref: S.form.ref, send: toFactory, item: { kind, title: title.trim(), detail, done_when, repo: repo || null, version: version || null } }, toFactory ? 'Đã giao xưởng.' : 'Đã lưu.');
  };
  return el('div', { class: `form ${isNew ? 'card' : ''}` },
    field('title', 'Việc cần làm', 'input', { maxlength: '140', placeholder: 'Ví dụ: chọn nhạc nền cho thiệp' }),
    el('div', { class: 'chips', role: 'group', 'aria-label': 'Loại việc' }, ...Object.entries(W.KIND).map(([k, t]) => button(t, '', () => { S.draft.kind = k; draw(); }, { 'aria-pressed': String(S.draft.kind === k) }))),
    S.wide ? [field('detail', 'Nói rõ hơn', 'textarea', { maxlength: '4000' }), field('done_when', 'Xong khi (mỗi dòng một điều)', 'textarea', { placeholder: 'Bạn nhìn vào đâu để biết là xong', maxlength: '1000' }),
      el('div', { class: 'pair' }, choose('version', 'Phiên bản', [['', 'Chưa xếp'], ...S.data.versions.filter(v => v.state !== 'out').map(v => [v.id, v.name])]), choose('repo', 'Kho mã', [['', S.data.repos.length ? 'Để xưởng chọn' : 'Chưa khai kho nào'], ...S.data.repos.map(r => [r.place, r.place])]))] : null,
    el('div', { class: 'buttons' }, ...(isNew || ['idea', 'planned', 'stopped'].includes(S.draft.state) ? [button('Lưu và giao xưởng', 'primary', () => save(true))] : []), button('Lưu', '', () => save(false)),
      S.wide ? null : button('Thêm chi tiết', 'quiet', () => { S.wide = true; draw(); }), cancel()));
}
function versionForm() {
  const id = S.form.ref, save = () => {
    const { name, goal, target } = S.draft;
    if (!name.trim()) { say('Đặt tên phiên bản trước đã.', true); return $('f-name').focus(); }
    return act({ op: id ? 'version_edit' : 'version_add', id, version: { name: name.trim(), goal: goal.trim(), target: target || null } }, 'Đã lưu phiên bản.');
  };
  return el('div', { class: 'form card' }, el('div', { class: 'pair' }, field('name', 'Tên phiên bản', 'input', { maxlength: '40', placeholder: '1.24' }), field('target', 'Muốn ra ngày', 'input', { type: 'date' })),
    field('goal', 'Người dùng được gì', 'input', { maxlength: '160' }), el('div', { class: 'buttons' }, button('Lưu', 'primary', save), id && !itemsOf(id).length ? button('Xóa phiên bản', 'quiet', () => act({ op: 'version_remove', id }, 'Đã xóa phiên bản.')) : null, cancel()));
}

// ---------- the work ----------
function waiting() {
  const list = S.data.items.filter(i => ['asking', 'stopped', 'idea'].includes(i.state)).sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
  const o = S.data.offer;
  if (!list.length && !o) return null;
  return el('section', { 'aria-label': 'Chờ bạn' }, el('h2', {}, 'Chờ bạn'), el('ul', { class: 'rows' }, o ? offered(o) : null, ...list.map(i => el('li', { class: 'line' },
    el('div', { class: 'grow' }, el('div', {}, i.title), el('div', { class: 'small muted' }, i.note || `${W.STATE[i.state][0]} · ${W.FROM[i.source]}`)), el('div', { class: 'buttons' }, ...can(...buttonsOf(i).filter((_, n) => n === 0 || (i.state === 'idea' && n === 1))))))));
}
/** What the assistant or the factory filled in, whole, before it is taken. */
function offered(o) {
  const p = o.profile, facts = [['Sản phẩm', p.product], ['Là gì', p.about], ['Bản đang chạy', p.version_now], ['Cách đánh số', p.version_rule], ...o.repos.flatMap(r => [['Kho', r.place], ...repoFacts(r)])].filter(([, v]) => v);
  return el('li', {}, el('div', { class: 'line' }, el('div', { class: 'grow' }, el('div', {}, o.from === 'factory' ? 'Xưởng ghi lại điều bạn đã nói về sản phẩm' : 'Trợ lý ghi hộ thông tin sản phẩm'), el('div', { class: 'small muted' }, 'Xem đúng chưa rồi nhận. Phần đang có mà không nhắc tới thì giữ nguyên.')),
    el('div', { class: 'buttons' }, ...can(button('Nhận', 'primary', () => act({ op: 'offer_take' }, 'Đã nhận. Xưởng dùng được thông tin này.')), button('Bỏ', 'quiet', () => act({ op: 'offer_drop' }, 'Đã bỏ.'))))),
  el('div', { class: 'more flat' }, factList(facts)));
}
const factList = facts => el('dl', {}, ...facts.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
function versionBlock(v) {
  const items = itemsOf(v.id), over = items.filter(i => ENDED.includes(i.state)).length, ready = items.filter(i => i.state === 'planned');
  if (S.form?.what === 'version' && S.form.ref === v.id) return versionForm();
  return el('section', { class: 'version', 'aria-label': `Phiên bản ${v.name}` },
    el('header', {}, el('div', { class: 'grow' }, el('h2', {}, `Phiên bản ${v.name}`), el('p', { class: 'muted' }, [v.goal, v.state === 'out' ? `ra ngày ${W.day(v.out_at)}` : v.target ? `muốn ra ${W.day(v.target)}` : '', items.length ? `${over}/${items.length} đã ra` : ''].filter(Boolean).join(' · '))),
      ...can(...(v.state === 'out' ? [] : [ready.length ? button(`Giao ${ready.length} việc chưa giao`, '', () => act({ op: 'send', refs: ready.map(i => i.ref) }, `Đã giao xưởng ${ready.length} việc.`)) : null, over < items.length && items.every(i => ENDED.includes(i.state) || i.state === 'landed') ? button('Phiên bản này đã ra', 'primary', () => act({ op: 'version_out', id: v.id }, `Đã ghi ${v.name} là bản đang chạy.`)) : null,
        button('Sửa phiên bản', 'quiet', () => { openForm('version', { ...v, ref: v.id }); })]))),
    items.length ? el('div', { class: 'bar', 'aria-hidden': 'true' }, ...items.slice().sort((a, b) => ORDER.indexOf(b.state) - ORDER.indexOf(a.state)).map(i => el('i', { class: i.state }))) : null,
    items.length ? el('ul', { class: 'rows' }, ...items.map(row)) : el('p', { class: 'muted' }, 'Chưa có việc nào. Thêm việc mới, hoặc chuyển một việc chưa xếp vào đây.'));
}
function fold(key, title, ...body) {
  const d = el('details', {}, el('summary', {}, title), el('div', { class: 'stackless' }, ...body));
  d.open = S.folds.has(key);
  d.addEventListener('toggle', () => (d.open ? S.folds.add(key) : S.folds.delete(key)));
  return d;
}
function work() {
  const vs = S.data.versions, now = vs.filter(v => v.state !== 'out'), out = vs.filter(v => v.state === 'out'), loose = itemsOf(null), dropped = S.data.items.filter(i => i.state === 'dropped');
  if (!vs.length && !S.data.items.length && !S.form) return [el('div', { class: 'empty' }, el('h2', {}, 'Chưa có việc nào'), el('p', {}, 'Ghi một việc đội muốn làm: tính năng, lỗi, video, bài viết. Xưởng làm xong thì kết quả về đây.'), button('Thêm việc', 'primary', () => openForm('item')))];
  return [S.form?.what === 'item' && !S.form.ref ? itemForm() : null, S.form?.what === 'version' && !S.form.ref ? versionForm() : null, waiting(), ...now.map(versionBlock),
    loose.length ? el('section', { 'aria-label': 'Chưa xếp' }, el('h2', {}, 'Chưa xếp phiên bản'), el('ul', { class: 'rows' }, ...loose.map(row))) : null,
    out.length ? fold('out', `Đã ra (${out.length})`, ...out.map(versionBlock)) : null,
    dropped.length ? fold('dropped', `Đã bỏ (${dropped.length})`, el('ul', { class: 'rows' }, ...dropped.map(row))) : null];
}

// ---------- the code ----------
const repoFacts = r => [['Có gì', r.about], ['Mã nguồn', r.remote ?? (r.folder ? `${r.folder}${r.machine ? `, máy ${r.machine}` : ''}` : null)], ['Nhánh', [r.base && `làm ở ${r.base}`, r.production && `khách dùng ${r.production}`].filter(Boolean).join(', ')], ['Kiểm tra', r.checks?.join('; ')],
  ['Triển khai', [W.HOW[r.deploy_how], r.deploy_steps].filter(Boolean).join('. ')], ['Chạy ở', r.environments?.map(e => [e.id, e.url ?? e.branch].filter(Boolean).join(': ')).join('; ')], ['Quay lại', r.rollback], ['Cần khóa', r.needs]].filter(([, v]) => v);
function repoDraft(r) {
  const e = r?.environments?.find(x => x.id === 'production') ?? r?.environments?.[0];
  return { place: '', remote: '', folder: '', machine: '', about: '', base: '', production: '', deploy_how: '', deploy_steps: '', rollback: '', needs: '', ...Object.fromEntries(Object.entries(r ?? {}).map(([k, v]) => [k, v ?? ''])), checks: (r?.checks ?? []).join('\n'), url: e?.url ?? '', envs: r?.environments ?? [] };
}
/** The page edits the address customers open; other environments are kept as they are. */
function environmentsOf(d) {
  const at = Math.max(0, d.envs.findIndex(x => x.id === 'production')), had = d.envs[at], list = d.envs.filter((_, i) => i !== at);
  return d.url.trim() || had?.branch ? [{ id: had?.id ?? 'production', branch: had?.branch ?? null, url: d.url.trim() || null }, ...list] : list;
}
function repoForm() {
  const isNew = !S.form.ref, save = () => {
    const d = S.draft, place = isNew ? d.place.trim().toLowerCase() : S.form.ref;
    if (!place) { say('Đặt tên kho trước đã.', true); return $('f-place').focus(); }
    return act({ op: 'repo_save', repo: { place, remote: d.remote, folder: d.folder, machine: d.machine, about: d.about, base: d.base, production: d.production, checks: d.checks.split('\n').map(x => x.trim()).filter(Boolean), deploy_how: d.deploy_how || null, deploy_steps: d.deploy_steps, environments: environmentsOf(d), rollback: d.rollback, needs: d.needs } }, 'Đã lưu. Việc giao từ giờ kèm thông tin này.');
  };
  return el('div', { class: 'form card' },
    el('h3', {}, isNew ? 'Kho mã mới' : S.form.ref), el('div', { class: 'pair' }, isNew ? field('place', 'Tên ngắn', 'input', { maxlength: '64', placeholder: 'web' }) : null, field('about', 'Có gì trong kho', 'input', { maxlength: '200' })),
    field('remote', 'Địa chỉ kho git', 'input', { maxlength: '300', placeholder: 'https://github.com/…', inputmode: 'url' }),
    el('div', { class: 'pair' }, field('folder', 'Hoặc thư mục trên máy', 'input', { maxlength: '300' }), field('machine', 'Tên máy đó trong Soot', 'input', { maxlength: '63', placeholder: 'mac' })),
    el('div', { class: 'pair' }, field('base', 'Nhánh làm việc', 'input', { maxlength: '100', placeholder: 'develop' }), field('production', 'Nhánh khách đang dùng', 'input', { maxlength: '100', placeholder: 'main' })),
    field('checks', 'Lệnh kiểm tra (mỗi dòng một lệnh)', 'textarea', { maxlength: '2000' }),
    el('div', { class: 'pair' }, choose('deploy_how', 'Ai triển khai', [['', 'Chưa rõ'], ...Object.entries(W.HOW)]), field('url', 'Địa chỉ khách mở', 'input', { maxlength: '300', placeholder: 'https://', inputmode: 'url' })),
    field('deploy_steps', 'Các bước triển khai', 'textarea', { maxlength: '2000' }), field('rollback', 'Hỏng thì quay lại thế nào', 'input', { maxlength: '500' }),
    field('needs', 'Cần khóa nào, giữ ở đâu (chỉ ghi tên, không ghi khóa)', 'input', { maxlength: '500' }),
    el('div', { class: 'buttons' }, button('Lưu', 'primary', save), isNew ? null : button('Bỏ kho này', 'quiet', () => act({ op: 'repo_remove', place: S.form.ref }, 'Đã bỏ khỏi hồ sơ. Mã nguồn không bị đụng tới.')), cancel()));
}
function profileForm() {
  const save = () => { const { product, about, version_now, version_rule } = S.draft; return act({ op: 'profile_save', profile: { product, about, version_now, version_rule } }, 'Đã lưu.'); };
  return el('div', { class: 'form card' }, el('div', { class: 'pair' }, field('product', 'Tên sản phẩm', 'input', { maxlength: '80' }), field('version_now', 'Bản khách đang dùng', 'input', { maxlength: '40', placeholder: '1.22' })),
    field('about', 'Sản phẩm là gì, cho ai', 'input', { maxlength: '300' }), field('version_rule', 'Đánh số phiên bản thế nào', 'input', { maxlength: '200', placeholder: 'Tính năng tăng số giữa, sửa lỗi tăng số cuối' }), el('div', { class: 'buttons' }, button('Lưu', 'primary', save), cancel()));
}
function code() {
  const p = S.data.product, facts = [['Sản phẩm', p.about], ['Bản đang chạy', p.version_now], ['Cách đánh số', p.version_rule]].filter(([, v]) => v);
  return [S.data.missing.length && S.data.repos.length ? el('p', {}, `Xưởng còn phải hỏi: ${S.data.missing.map(m => W.MISSING[m]).join(', ')}.`) : null,
    S.form?.what === 'repo' && !S.form.ref ? repoForm() : null,
    ...S.data.repos.map(r => (S.form?.what === 'repo' && S.form.ref === r.place ? repoForm() : el('section', { class: 'repo card', 'aria-label': r.place },
      el('div', { class: 'row' }, el('h2', { class: 'grow' }, r.place), r.deploy_how ? null : el('span', { class: 'badge warning' }, 'Chưa rõ cách triển khai'), ...can(button('Sửa', '', () => openForm('repo', { ...r, ref: r.place })))), factList(repoFacts(r)),
      r.releases.length ? fold(`r-${r.place}`, `Đã phát hành (${r.releases.length})`, el('ul', { class: 'plain' }, ...r.releases.map(x => el('li', {}, `${x.version}, ${W.day(x.at)}${x.items?.length ? `: ${x.items.join('; ')}` : ''}`)))) : null))),
    !S.data.repos.length && S.form?.what !== 'repo' ? el('div', { class: 'empty' }, el('h2', {}, 'Xưởng chưa biết mã nguồn ở đâu'), el('p', {}, 'Ghi kho mã và cách triển khai một lần, xưởng khỏi hỏi lại. Sản phẩm không có mã, như video hay bài viết, thì bỏ qua phần này.'), ...can(button('Thêm kho mã', 'primary', () => openForm('repo')))) : null,
    S.form?.what === 'profile' ? profileForm() : el('section', { 'aria-label': 'Về sản phẩm' }, el('div', { class: 'row' }, el('h2', { class: 'grow' }, 'Về sản phẩm'), ...can(button('Sửa', '', () => openForm('profile')))), facts.length ? factList(facts) : el('p', { class: 'muted' }, 'Chưa ghi gì.')),
    S.data.repos.length && S.form?.what !== 'repo' ? el('div', {}, ...can(button('Thêm kho mã', '', () => openForm('repo')))) : null];
}

// ---------- the page ----------
function head() {
  const { product, factory: f, missing, repos, can_act } = S.data, lacks = missing.some(m => m !== 'version');
  const tab = (id, label) => button(label, '', () => { S.tab = id; S.form = null; say(''); draw(); }, { 'aria-pressed': String(S.tab === id) });
  $('head').replaceChildren(el('div', { class: 'top' }, el('div', { class: 'grow' }, el('h1', {}, product.name),
    f.ok === false ? el('p', { class: 'small error' }, f.note) : el('p', { class: 'small muted' }, [product.version_now ? `Khách đang dùng ${product.version_now}` : '', f.at ? `xưởng báo lúc ${W.time(f.at)}` : ''].filter(Boolean).join(' · '))),
  ...(can_act ? [button('Phiên bản mới', '', () => { S.tab = 'work'; openForm('version'); }), button('Thêm việc', 'primary', () => { S.tab = 'work'; openForm('item'); })] : [])),
  el('nav', { class: 'tabs', 'aria-label': 'Phần' }, tab('work', 'Việc'), tab('code', lacks && repos.length ? 'Kho mã và triển khai (còn thiếu)' : 'Kho mã và triển khai')));
}
function draw() {
  if (!S.data) return;
  if (S.form && !S.draft) S.form = null;
  const at = document.activeElement?.id;
  head();
  $('body').replaceChildren(...(S.tab === 'work' ? work() : code()).flat().filter(Boolean));
  if (at?.startsWith('f-')) $(at)?.focus();
}
async function load() {
  try { S.data = await soot.view('view'); if ($('state').textContent === 'Đang đọc…') say(''); draw(); }
  catch (e) { say(`Chưa đọc được trang: ${e.message}`, true); }
}
soot.ready(() => { const kept = soot.cached('view'); if (kept) { S.data = kept; draw(); } soot.live(load); });
})();
