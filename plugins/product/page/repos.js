// Kho mã: each repository with its git and release settings, what the team wrote of it for the factory, and the product itself.
'use strict';
const repos = (() => {
const W = words, { S, $, el, say, button, sure, can, facts, act, openForm, isOpen, cancel, field, choose } = ui;
/** The factory's settings say the branches; what was typed stands only while it does not know the repository. */
const written = r => [['Có gì', r.about], ['Mã nguồn', r.remote ?? (r.folder ? `${r.folder}${r.machine ? `, máy ${r.machine}` : ''}` : r.factory?.repo)], ['Nhánh', r.factory?.settings.base ? null : [r.base && `làm ở ${r.base}`, r.production && `khách dùng ${r.production}`].filter(Boolean).join(', ')], ['Kiểm tra', r.checks?.join('; ')],
  ['Triển khai', [W.HOW[r.deploy_how], r.deploy_steps].filter(Boolean).join('. ')], ['Chạy ở', r.environments?.map(e => [e.id, e.url ?? e.branch].filter(Boolean).join(': ')).join('; ')], ['Quay lại', r.rollback], ['Cần khóa', r.needs]];

function openRepo(r) {
  const e = r?.environments?.find(x => x.id === 'production') ?? r?.environments?.[0], typed = Object.fromEntries(Object.entries(r ?? {}).map(([k, v]) => [k, v ?? '']));
  openForm('repo', r?.place, { place: '', remote: '', folder: '', machine: '', about: '', base: '', production: '', deploy_how: '', deploy_steps: '', rollback: '', needs: '', ...typed, checks: (r?.checks ?? []).join('\n'), url: e?.url ?? '', envs: r?.environments ?? [] }, { focus: r ? 'about' : 'place' });
}
/** The page edits the address customers open; other environments are kept as they are. */
function environmentsOf(d) {
  const at = Math.max(0, d.envs.findIndex(x => x.id === 'production')), had = d.envs[at], rest = d.envs.filter((_, i) => i !== at);
  return d.url.trim() || had?.branch ? [{ id: had?.id ?? 'production', branch: had?.branch ?? null, url: d.url.trim() || null }, ...rest] : rest;
}
function repoForm(r) {
  const save = () => {
    const d = S.draft, place = r ? r.place : d.place.trim().toLowerCase();
    if (!place) { say('Đặt tên kho trước đã.', true); return $('f-place').focus(); }
    const { remote, folder, machine, about, base, production, deploy_steps, rollback, needs } = d;
    return act({ op: 'repo_save', repo: { place, remote, folder, machine, about, base, production, checks: d.checks.split('\n').map(x => x.trim()).filter(Boolean), deploy_how: d.deploy_how || null, deploy_steps, environments: environmentsOf(d), rollback, needs } }, 'Đã lưu. Việc giao từ giờ kèm thông tin này.');
  };
  return el('div', { class: `form ${r ? '' : 'card'}` }, r ? null : el('h2', {}, 'Kho mã mới'),
    el('div', { class: 'pair' }, r ? null : field('place', 'Tên ngắn', 'input', { maxlength: '64', placeholder: 'web' }), field('about', 'Có gì trong kho', 'input', { maxlength: '200' })),
    field('remote', 'Địa chỉ kho git', 'input', { maxlength: '300', placeholder: 'https://github.com/…', inputmode: 'url' }),
    el('div', { class: 'pair' }, field('folder', 'Hoặc thư mục trên máy', 'input', { maxlength: '300' }), field('machine', 'Tên máy đó trong Soot', 'input', { maxlength: '63', placeholder: 'mac' })),
    r?.factory?.settings.base ? null : el('div', { class: 'pair' }, field('base', 'Nhánh làm việc', 'input', { maxlength: '100', placeholder: 'develop' }), field('production', 'Nhánh khách đang dùng', 'input', { maxlength: '100', placeholder: 'main' })),
    field('checks', 'Lệnh kiểm tra (mỗi dòng một lệnh)', 'textarea', { maxlength: '2000' }),
    el('div', { class: 'pair' }, choose('deploy_how', 'Ai triển khai', [['', 'Chưa rõ'], ...Object.entries(W.HOW)]), field('url', 'Địa chỉ khách mở', 'input', { maxlength: '300', placeholder: 'https://', inputmode: 'url' })),
    field('deploy_steps', 'Các bước triển khai', 'textarea', { maxlength: '2000' }), field('rollback', 'Hỏng thì quay lại thế nào', 'input', { maxlength: '500' }),
    field('needs', 'Cần khóa nào, giữ ở đâu (chỉ ghi tên, không ghi khóa)', 'input', { maxlength: '500' }),
    el('div', { class: 'buttons' }, button('Lưu', 'primary', save), r?.written ? sure('Bỏ kho này', 'Bấm lần nữa để bỏ khỏi hồ sơ', () => act({ op: 'repo_remove', place: r.place }, 'Đã bỏ khỏi hồ sơ. Mã nguồn không bị đụng tới.')) : null, cancel()));
}
const card = r => el('section', { class: 'repo card', 'aria-label': r.place, 'data-row': `r-${r.place}` },
  el('div', { class: 'row' }, el('h2', { class: 'grow' }, r.place), ...(isOpen('repo', r.place) ? [] : can(button('Sửa thông tin', 'quiet', () => openRepo(r))))),
  isOpen('repo', r.place) ? repoForm(r) : facts(written(r)), settings.draw(r));

// ---------- the product ----------
const reported = () => S.data.repos.some(r => r.factory?.live?.version);
function profileForm() {
  const save = () => { const { product, about, version_rule, version_now } = S.draft; return act({ op: 'profile_save', profile: { product, about, version_now: reported() ? null : version_now, version_rule } }, 'Đã lưu.'); };
  return el('div', { class: 'form card' }, el('div', { class: 'pair' }, field('product', 'Tên sản phẩm', 'input', { maxlength: '80' }), reported() ? null : field('version_now', 'Bản khách đang dùng', 'input', { maxlength: '40', placeholder: '1.22' })),
    field('about', 'Sản phẩm là gì, cho ai', 'input', { maxlength: '300' }), field('version_rule', 'Đánh số phiên bản thế nào', 'input', { maxlength: '200', placeholder: 'Tính năng tăng số giữa, sửa lỗi tăng số cuối' }), el('div', { class: 'buttons' }, button('Lưu', 'primary', save), cancel()));
}
function profile() {
  if (isOpen('profile')) return profileForm();
  const p = S.data.product, known = [['Sản phẩm', p.about], ['Bản đang chạy', p.version_now], ['Cách đánh số', p.version_rule]].filter(([, v]) => v);
  return el('section', { 'aria-label': 'Về sản phẩm' }, el('div', { class: 'row' }, el('h2', { class: 'grow' }, 'Về sản phẩm'), ...can(button('Sửa', 'quiet', () => openForm('profile', null, { ...p }, { focus: 'product' })))), known.length ? facts(known) : el('p', { class: 'muted' }, 'Chưa ghi gì.'));
}
/** What the assistant or the factory filled in, whole, before it is taken. */
function offered(o) {
  const p = o.profile;
  return el('li', {}, el('div', { class: 'line' }, el('div', { class: 'grow' }, el('div', {}, o.from === 'factory' ? 'Xưởng ghi lại điều bạn đã nói về sản phẩm' : 'Trợ lý ghi hộ thông tin sản phẩm'), el('div', { class: 'small muted' }, 'Xem đúng chưa rồi nhận. Phần đang có mà không nhắc tới thì giữ nguyên.')),
    el('div', { class: 'buttons' }, ...can(button('Nhận', 'primary', () => act({ op: 'offer_take' }, 'Đã nhận. Xưởng dùng được thông tin này.')), button('Bỏ', 'quiet', () => act({ op: 'offer_drop' }, 'Đã bỏ.'))))),
  el('div', { class: 'more flat' }, facts([['Sản phẩm', p.product], ['Là gì', p.about], ['Bản đang chạy', p.version_now], ['Cách đánh số', p.version_rule], ...o.repos.flatMap(r => [['Kho', r.place], ...written(r)])])));
}
function draw() {
  const { missing } = S.data, list = S.data.repos;
  return [missing.length && list.length ? el('p', { class: 'warn' }, `Xưởng còn phải hỏi: ${missing.map(m => W.MISSING[m]).join(', ')}.`) : null, isOpen('repo') ? repoForm() : null, ...list.map(card),
    !list.length && S.form?.what !== 'repo' ? el('div', { class: 'empty' }, el('h2', {}, 'Xưởng chưa biết mã nguồn ở đâu'), el('p', {}, 'Ghi kho mã một lần, xưởng khỏi hỏi lại. Sản phẩm không có mã, như video hay bài viết, thì bỏ qua phần này.'), ...can(button('Thêm kho mã', 'primary', () => openRepo()))) : null, profile()];
}
return { label: 'Kho mã', draw, offered, waits: () => settings.waits(), buttons: () => (S.data.repos.length ? [button('Thêm kho mã', '', () => openRepo())] : []) };
})();
