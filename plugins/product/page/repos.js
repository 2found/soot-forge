// Kho mã: each repository with its git and release settings, what the team wrote of it for the factory, and the product itself.
'use strict';
const repos = (() => {
const W = words, { S, $, el, say, button, sure, can, needs, facts, fold, act, openForm, isOpen, cancel, field, choose } = ui;
/** The factory's settings say the branches; what was typed stands only while it does not know the repository. */
const written = r => [['Có gì', r.about], ['Mã nguồn', r.factory ? null : r.remote ?? (r.folder ? `${r.folder}${r.machine ? `, máy ${r.machine}` : ''}` : null)], ['Nhánh', r.factory ? null : [r.base && `làm ở ${r.base}`, r.production && `khách dùng ${r.production}`].filter(Boolean).join(', ')], ['Kiểm tra', r.factory?.settings.check ? null : r.checks?.join('; ')],
  ['Triển khai', [W.HOW[r.deploy_how], r.deploy_steps].filter(Boolean).join('. ')], ['Chạy ở', r.environments?.map(e => [e.id, e.url ?? e.branch].filter(Boolean).join(': ')).join('; ')], ['Quay lại', r.rollback], ['Cần khóa', r.needs]];

function openRepo(r) {
  const e = r.environments?.find(x => x.id === 'production') ?? r.environments?.[0], typed = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v ?? '']));
  openForm('repo', r.place, { remote: '', folder: '', machine: '', about: '', base: '', production: '', deploy_how: '', deploy_steps: '', rollback: '', needs: '', ...typed, checks: (r.checks ?? []).join('\n'), url: e?.url ?? '', envs: r.environments ?? [] }, { focus: 'about' });
}
/** The page edits the address customers open; other environments are kept as they are. */
function environmentsOf(d) {
  const at = Math.max(0, d.envs.findIndex(x => x.id === 'production')), had = d.envs[at], rest = d.envs.filter((_, i) => i !== at);
  return d.url.trim() || had?.branch ? [{ id: had?.id ?? 'production', branch: had?.branch ?? null, url: d.url.trim() || null }, ...rest] : rest;
}
function repoForm(r) {
  const save = () => {
    const { remote, folder, machine, about, base, production, deploy_steps, rollback, needs: keys, deploy_how, checks } = S.draft;
    return act({ op: 'repo_save', repo: { place: r.place, remote, folder, machine, about, base, production, checks: checks.split('\n').map(x => x.trim()).filter(Boolean), deploy_how: deploy_how || null, deploy_steps, environments: environmentsOf(S.draft), rollback, needs: keys } }, 'Đã lưu. Việc giao từ giờ kèm thông tin này.');
  };
  return el('div', { class: 'form' }, field('about', 'Có gì trong kho', 'input', { maxlength: '200' }),
    r.factory ? null : el('div', { class: 'pair' }, field('remote', 'Địa chỉ kho git', 'input', { maxlength: '300', placeholder: 'https://github.com/…', inputmode: 'url' }), field('folder', 'Hoặc thư mục trên máy xưởng', 'input', { maxlength: '300' })),
    el('div', { class: 'pair' }, choose('deploy_how', 'Ai triển khai', [['', 'Chưa rõ'], ...Object.entries(W.HOW)]), field('url', 'Địa chỉ khách mở', 'input', { maxlength: '300', placeholder: 'https://', inputmode: 'url' })),
    field('deploy_steps', 'Các bước triển khai', 'textarea', { maxlength: '2000' }), field('rollback', 'Hỏng thì quay lại thế nào', 'input', { maxlength: '500' }),
    field('needs', 'Cần khóa nào, giữ ở đâu (chỉ ghi tên, không ghi khóa)', 'input', { maxlength: '500' }),
    el('div', { class: 'buttons' }, button('Lưu', 'primary', save), r.written && !r.factory ? sure('Bỏ kho này', 'Bấm lần nữa để bỏ khỏi hồ sơ', () => act({ op: 'repo_remove', place: r.place }, 'Đã bỏ khỏi hồ sơ. Mã nguồn không bị đụng tới.')) : null, cancel()));
}

// ---------- having the factory work in it ----------
const SENT = out => (out.asked === false ? 'Xưởng đã nối kho này rồi.' : !setup.ready() ? 'Đã ghi lại. Xưởng chưa nghe được trang này, nên nối với xưởng ở trên trước.' : 'Đã gửi. Trong khoảng hai phút sẽ có một thẻ ở Cần bạn để bạn đồng ý.');
/** One field: an address or a folder; or only a name, for a repository that is not there yet. */
function newForm() {
  const { fresh } = S.draft, send = () => { if (!S.draft.source.trim()) { say(fresh ? 'Đặt tên kho trước đã.' : 'Ghi địa chỉ kho hoặc thư mục trước đã.', true); return $('f-source').focus(); } return act({ op: 'repo_connect', source: S.draft.source.trim(), ...(fresh ? { fresh } : {}) }, SENT); };
  return el('div', { class: 'form card' }, el('h2', {}, fresh ? 'Tạo kho mã mới' : 'Nối kho mã'),
    fresh ? field('source', 'Tên kho', 'input', { maxlength: '48', placeholder: 'web' }) : field('source', 'Địa chỉ kho git, hoặc thư mục trên máy xưởng', 'input', { maxlength: '300', placeholder: 'https://github.com/… hoặc ~/code/web' }),
    el('p', { class: 'small muted' }, fresh ? 'Xưởng tạo một kho trống trên máy của nó, trong thư mục Soot, làm thẳng trên nhánh main.' : 'Kho git mới nối sẽ đi theo develop → main. Đổi được ngay sau khi nối.'),
    el('div', { class: 'buttons' }, button(fresh ? 'Tạo kho' : 'Nối với xưởng', 'primary', send), button(fresh ? 'Đã có mã rồi' : 'Chưa có mã, tạo kho mới', 'quiet', () => openNew(!fresh), { 'data-key': 'fresh' }), cancel()));
}
const openNew = (fresh = false) => openForm('repo', null, { source: '', fresh }, { focus: 'source' });
const askedOf = (r, what) => (r.factory?.asked ?? r.asked)?.open.find(a => a.do === what);
const ASKED = { connect: 'Đề nghị nối kho này', remove: 'Đề nghị gỡ kho này khỏi xưởng', pull: 'Đang nhờ xưởng tải lại' };
function wish(r, a) {
  return el('div', { class: 'ask row' }, el('span', { class: 'badge warning' }, a.waits ? 'Đang chờ bạn đồng ý' : 'Đang gửi tới xưởng'), el('span', { class: 'grow small muted' }, `${ASKED[a.do]}, lúc ${W.time(a.at)}`),
    ...can(a.waits ? needs() : null, button('Rút lại', 'quiet', () => act({ op: 'ask_withdraw', place: r.factory?.place ?? r.place, what: a.do }, 'Đã rút lại.'))));
}
function connection(r) {
  const p = r.factory, asked = Object.keys(ASKED).map(k => askedOf(r, k)).find(Boolean), no = (p?.asked ?? r.asked)?.refused, refused = no && ASKED[no.do] ? el('p', { class: 'warn' }, `Xưởng chưa làm được: ${W.REFUSED[no.why] ?? 'xem ở máy có xưởng'}.`) : null;
  if (asked) return wish(r, asked);
  if (!p) {
    const has = r.remote || r.folder;
    return [refused, el('div', { class: 'row' }, el('p', { class: 'grow muted' }, 'Xưởng chưa làm được trong kho này.'), ...can(button(has ? 'Nối với xưởng' : 'Tạo kho này', 'primary', () => act({ op: 'repo_connect', place: r.place }, SENT))))];
  }
  const [label, tone] = W.COPY[p.state] ?? W.COPY.ready, why = p.why && (W.WHY_COPY[p.why] ?? 'Máy xưởng chưa tải được kho này.');
  return [refused, el('div', { class: 'row' }, el('span', { class: `badge ${tone}` }, label), el('span', { class: 'grow small muted' }, [p.repo, p.fetched && `tải lần cuối ${W.day(p.fetched)}`].filter(Boolean).join(' · ')), ...(why ? can(button('Tải lại', '', () => act({ op: 'repo_ask', place: p.place, what: 'pull' }, 'Đã nhờ xưởng tải lại.'))) : [])),
    why ? el('p', { class: 'warn' }, why) : null];
}
const more = r => fold(`more-${r.place}`, 'Thêm về kho này ở xưởng', el('p', { class: 'small muted' }, 'Tệp chép sẵn và lệnh chuẩn bị cho mỗi chat sửa mã, quyền đã cho và các bản sao dọn được.'),
  el('div', { class: 'buttons' }, button('Chat sửa mã', '', () => soot.open(`soot://team/${encodeURIComponent(S.data.team)}/code?clean=${encodeURIComponent(r.factory.place)}`)), sure('Gỡ khỏi xưởng', 'Bấm lần nữa để đề nghị gỡ', () => act({ op: 'repo_ask', place: r.factory.place, what: 'remove' }, SENT))));
const card = r => el('section', { class: 'repo card', 'aria-label': r.place, 'data-row': `r-${r.place}` },
  el('div', { class: 'row' }, el('h2', { class: 'grow' }, r.place), ...(isOpen('repo', r.place) ? [] : can(button('Sửa thông tin', 'quiet', () => openRepo(r))))),
  connection(r), isOpen('repo', r.place) ? repoForm(r) : facts(written(r)), settings.draw(r), r.factory && S.data.can_act && S.data.team ? more(r) : null);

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
  return [missing.length && list.length ? el('p', { class: 'warn' }, `Xưởng còn phải hỏi: ${missing.map(m => W.MISSING[m]).join(', ')}.`) : null, isOpen('repo') ? newForm() : null, ...list.map(card),
    !list.length && S.form?.what !== 'repo' ? el('div', { class: 'empty' }, el('h2', {}, 'Xưởng chưa biết mã nguồn ở đâu'), el('p', {}, 'Nối kho mã một lần, xưởng khỏi hỏi lại. Sản phẩm không có mã, như video hay bài viết, thì bỏ qua phần này.'), el('div', { class: 'buttons' }, ...can(button('Nối kho mã', 'primary', () => openNew()), button('Tạo kho mới', '', () => openNew(true))))) : null, profile()];
}
return { label: 'Kho mã', draw, offered, waits: () => settings.waits() + S.data.repos.filter(r => Object.keys(ASKED).some(k => askedOf(r, k)?.waits)).length, buttons: () => (S.data.repos.length ? [button('Nối kho mã', '', () => openNew())] : []) };
})();
