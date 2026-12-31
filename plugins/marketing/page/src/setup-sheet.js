// @ts-check
// "Bắt đầu marketing" (P2): the team's one setup, in a sheet drawn with the desk's parts (u).
import * as M from './model.js';

export const title = (/** @type {any} */ S) => (S.summary?.setup?.saved ? 'Sửa phần khai báo' : 'Bắt đầu marketing');


const SETUP_CH = [
  { id: 'facebook', label: 'Facebook', field: 'Trang Facebook', ph: 'Tên trang' },
  { id: 'tiktok', label: 'TikTok', field: 'Kênh TikTok', ph: '@kenh' },
  { id: 'x', label: 'X', field: 'Tài khoản X', ph: '@ten' },
  { id: 'community', label: 'Cộng đồng', field: 'Nơi đăng', ph: 'r/selfhosted, Hacker News, dev.to' },
  { id: 'newsletter', label: 'Bản tin', field: null, ph: '' },
];
const SETUP_ERR = {
  bad_dir: { key: 'dir', text: 'Thư mục này nằm ngoài thư mục marketing.' },
  // MARKETING_ROOT is not set: the setup cannot be written anywhere yet. Said at the top of the form, with the fix.
  needs_credential: { key: 'root', text: 'Chưa chọn thư mục marketing nên đội chưa ghi được gì. Chọn thư mục trong Kho khóa rồi bấm Lưu lại; phần đã nhập vẫn còn.' },
};
/** The form's notice when the marketing folder is missing (before Lưu, or after a needs_credential refusal). */
function rootNotice(f, u) {
  const { soot, btn, notice } = u;
  const lib = u.libSource();
  const missing = f.bad === 'root' || (lib && !lib.ok && lib.error === 'not_configured');
  if (!missing) return null;
  return notice('warn', 'folder', 'Chưa chọn thư mục marketing', f.bad === 'root' ? f.badText : 'Đội ghi phần khai báo và bài vào một thư mục trên máy (MARKETING_ROOT). Chọn thư mục trong Kho khóa trước khi lưu; nhập tiếp ở đây cũng được.',
    btn('Chọn thư mục', () => soot.open('soot://settings/setup?key=MARKETING_ROOT'), { icon: 'folder', k: 'su:root' }));
}
export function sheet(/** @type {any} */ s, /** @type {any} */ u) {
  const { h, btn, notice, soot, act, load, toast, S } = u;
  const f = s.form;
  const hub = s.data?.hub;
  const hubOk = !!hub?.ok;
  // Opened again, the sheet starts from what the team said; what is left empty stays as it was.
  const was = S.summary?.setup?.saved ? S.summary.setup : null;
  if (!f.begun) Object.assign(f, { begun: true, ...(was ? { name: was.name, site: was.site ?? '', langs: was.langs?.join(','), blog: was.blog, dir: was.blog_dir ?? undefined } : { name: soot.team?.name?.slice(0, 40) ?? '', site: soot.team?.site ?? '' }) });
  if (!f.langs) f.langs = 'vi';
  if (!f.blog) f.blog = hubOk ? 'hub' : 'none';
  if (f.dir === undefined) f.dir = 'site/posts';
  if (!f.ch) f.ch = {};
  const input = (id, label, key, o = {}) => {
    const el = h(o.area ? 'textarea' : 'input', { id, type: o.area ? null : o.type ?? 'text', rows: o.area ? '3' : null, maxlength: String(o.max ?? 200), placeholder: o.ph ?? '', 'aria-invalid': f.bad === key ? 'true' : null, 'aria-describedby': `${id}-hint`, autocomplete: 'off' });
    /** @type {any} */ (el).value = f[key] ?? '';
    el.addEventListener('input', () => { f[key] = /** @type {any} */ (el).value; f.dirty = true; if (f.bad === key) { f.bad = null; el.removeAttribute('aria-invalid'); } });
    const hint = f.bad === key ? f.badText : typeof o.hint === 'function' ? o.hint() : o.hint;
    return h('div', { class: 'mk-field' }, h('label', { for: id }, label), el, hint ? h('span', { class: f.bad === key ? 'err-hint' : 'hint', id: `${id}-hint` }, hint) : null);
  };
  const body = [];
  if (f.askClose) {
    body.push(notice('warn', 'alert', 'Bỏ phần đã nhập?', 'Phần khai báo chưa được lưu. Đóng thì phần bạn vừa nhập mất.',
      h('div', { class: 'row' }, btn('Nhập tiếp', () => { f.askClose = false; u.redraw(); }, { cls: 'quiet', k: 'su:keep' }), btn('Bỏ', u.close, { k: 'su:drop' }))));
  }
  const refuse = (bad) => { f.bad = bad.key; f.badText = bad.text; u.redraw(); const at = /** @type {HTMLElement} */ (u.find('[aria-invalid="true"]')); at?.focus(); };
  const rn = rootNotice(f, u);
  if (rn) body.push(rn);
  // One row per place: on, it asks for the one thing that place needs.
  const place = (id, label, on, flip, how, field) => {
    const bad = f.bad === `ch-${id}` || (id === 'blog' && f.bad === 'dir');
    return h('div', { class: on ? 'mk-chrow on' : 'mk-chrow' },
      h('button', { type: 'button', role: 'checkbox', 'aria-checked': String(on), 'data-k': `su:ch:${id}`, onclick: () => { flip(); f.dirty = true; if (bad) f.bad = null; u.redraw(); if (!on) /** @type {HTMLElement} */ (u.find(`#su-ch-${id}`))?.focus(); } }, label),
      h('div', { class: 'grow' }, on ? field : null, h('span', { class: bad ? 'err-hint' : 'hint', id: `su-ch-${id}-hint` }, bad ? f.badText : how)));
  };
  const text = (id, label, value, set, bad, o = {}) => {
    const el = h('input', { id: `su-ch-${id}`, type: 'text', maxlength: String(o.max ?? 80), placeholder: o.ph ?? '', 'aria-label': label, 'aria-invalid': f.bad === bad ? 'true' : null, 'aria-describedby': `su-ch-${id}-hint`, autocomplete: 'off' });
    /** @type {any} */ (el).value = value;
    el.addEventListener('input', () => { set(/** @type {any} */ (el).value); f.dirty = true; if (f.bad === bad) { f.bad = null; el.removeAttribute('aria-invalid'); } });
    return el;
  };
  // TikTok accounts, once there, are added and bound in the TikTok channel's own sheet.
  const rows = SETUP_CH.filter(c => !was || c.id !== 'tiktok').map(c => {
    const st = f.ch[c.id] ?? (f.ch[c.id] = { on: false, value: '' });
    const how = c.id === 'community' ? 'Đội soạn, bạn đăng' : c.id === 'newsletter' ? 'Bạn bấm gửi; dán danh sách người nhận sau' : hubOk && c.id !== 'tiktok' ? 'Nối vào máy chủ đăng bài sau' : 'Đội soạn, bạn đăng rồi dán link';
    return place(c.id, c.label, st.on, () => { st.on = !st.on; }, how, c.field ? text(c.id, c.field, st.value, v => { st.value = v; }, `ch-${c.id}`, { ph: c.ph, max: c.id === 'community' ? 300 : 80 }) : null);
  });
  const blogOn = f.blog !== 'none';
  rows.push(place('blog', 'Blog', blogOn, () => { f.blog = blogOn ? 'none' : hubOk ? 'hub' : 'folder'; },
    f.blog === 'hub' ? 'Duyệt xong, máy chủ đưa bài lên blog theo nhịp' : blogOn ? 'Bài duyệt xong được ghi vào thư mục này trong thư mục marketing' : 'Bài dài trên trang của bạn',
    [hubOk ? h('div', { class: 'mk-seg', role: 'group', 'aria-label': 'Bài blog lên đâu' }, ...[['hub', 'Máy chủ đăng bài'], ['folder', 'Thư mục site']].map(([v, l]) => btn(l, () => { f.blog = v; f.dirty = true; u.redraw(); }, { pressed: f.blog === v, k: `su:blog:${v}` }))) : null,
      f.blog === 'folder' ? text('blog', 'Thư mục site', f.dir, v => { f.dir = v; }, 'dir', { ph: 'site/posts', max: 200 }) : null]));
  body.push(
    input('su-about', 'Bạn làm gì, cho ai', 'about', { area: true, max: 600, ph: 'Ví dụ: tiệm bánh nhà làm ở Đà Nẵng, bán bánh sinh nhật cho gia đình trẻ', hint: was ? 'Để trống thì giữ như cũ.' : 'Hai ba câu là đủ. Trợ lý đọc phần này trước khi viết.' }),
    h('div', { class: 'mk-field' }, h('span', { class: 'lb' }, 'Đăng ở đâu'), h('div', { class: 'mk-chrows' }, ...rows),
      was ? h('span', { class: 'hint' }, 'Kênh không chọn ở đây thì giữ như cũ. Tài khoản TikTok thì thêm ở Kênh đăng › TikTok.') : null),
    h('div', { class: 'mk-pair' }, input('su-name', 'Tên', 'name', { max: 40, ph: 'Tên người đọc thấy' }), input('su-site', 'Trang web', 'site', { ph: 'tiembanh.vn' })),
    h('div', { class: 'mk-field' }, h('span', { class: 'lb' }, 'Viết bằng'), h('div', { class: 'mk-seg', role: 'group', 'aria-label': 'Viết bằng' },
      ...[['vi', 'Tiếng Việt'], ['en', 'English'], ['vi,en', 'Cả hai']].map(([v, l]) => btn(l, () => { f.langs = v; f.dirty = true; u.redraw(); }, { pressed: f.langs === v, k: `su:lang:${v}` })))));
  const save = btn(was ? 'Lưu' : 'Lưu và tạo bài đầu tiên', async () => {
    const bad = ['about', 'blog', 'channels'].map(x => M.setupProblem(x, f)).find(Boolean);
    if (bad) { refuse(bad); return; }
    f.bad = null;
    const out = await act('setup', { setup: M.setupFields(f) }, save, {
      // A refusal about one field goes back to that field; a write failure stays a toast and keeps the input.
      onError: (e) => { const x = SETUP_ERR[e?.code]; if (!x) return false; refuse(x); return true; },
    });
    if (!out) return;
    f.dirty = false;
    // The first post starts from the places just chosen.
    await load({ quiet: true });
    if (S.sheet !== s) return;
    if (was) u.close(); else u.openSheet('create', null);
    toast('Đã lưu');
  }, { cls: 'primary', k: 'su:save' });
  return { title: title(S), sub: null, body, foot: [h('span', { class: 'note' }, was ? '' : 'Không có gì được đăng khi bạn chưa duyệt.'), save], w: 'w520' };
}
