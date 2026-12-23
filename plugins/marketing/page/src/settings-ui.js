// @ts-check
// The desk's posting settings: a channel's rhythm (Nhịp đăng, in the channel's sheet) and the review window every
// scheduled post has (Trước giờ đăng, on Kênh đăng): how long before its slot a post is scheduled, and how many minutes
// before the slot it stops taking changes. Both are saved by the plugin (page_action rules / review_window), which says
// what was kept. `u` is the desk's small parts (h, ic, btn, kv, card, row, sq, toast, act, load, redraw): this file
// builds, app.js places it. Moved out of app.js as is (Nhịp đăng) so app.js does not grow.
import * as M from './model.js';
import * as R from './review.js';

/** Nhịp đăng of a blog, X or Facebook channel: what it is, and Sửa opens the fields in place. */
export function rulesBlock(/** @type {any} */ s, /** @type {any} */ d, /** @type {any} */ u) {
  const { h, btn, kv } = u;
  const r = d.rules;
  const ch = d.cell.channel ?? String(d.key).split(':')[1];
  if (!r || !['blog', 'x', 'facebook'].includes(ch)) return null;
  const f = s.form;
  if (!f.editing) {
    return h('div', { class: 'mk-sec' }, h('h3', null, 'Nhịp đăng', h('span', { class: 'sp' }), btn('Sửa', () => { f.editing = true; f.rules = { cap: r.cap_per_day, gap: r.spacing_min, quiet: r.quiet ? { ...r.quiet } : null, max: r.max_len ?? null }; u.redraw(); }, { cls: 'link', k: 'rules:edit' })),
      kv([['Tối đa mỗi ngày', `${r.cap_per_day} bài`], ['Cách nhau', r.spacing_min ? `Ít nhất ${r.spacing_min} phút` : 'Không giới hạn'], ['Giờ nghỉ', r.quiet ? `${r.quiet.from}–${r.quiet.to}` : 'Không nghỉ'], ['Độ dài', r.max_len ? `Tối đa ${M.num(r.max_len)} ký tự` : null], ['Nguồn', r.default ? 'Mặc định của plugin' : 'Bạn đặt']]));
  }
  const x = f.rules;
  const numIn = (/** @type {string} */ id, /** @type {string} */ label, /** @type {any} */ value, /** @type {number} */ min, /** @type {number} */ max, /** @type {(v: string) => void} */ set) => {
    const i = h('input', { id, type: 'number', class: 'short', min: String(min), max: String(max), step: '1', value: value === null ? '' : String(value) });
    i.addEventListener('input', () => { set(/** @type {HTMLInputElement} */ (i).value); f.dirty = true; });
    return h('div', { class: 'mk-field' }, h('label', { for: id }, label), i);
  };
  const quietOn = h('input', { id: 'r-quiet', type: 'checkbox', checked: !!x.quiet });
  quietOn.addEventListener('change', () => { x.quiet = /** @type {HTMLInputElement} */ (quietOn).checked ? x.quiet ?? { from: '23:00', to: '07:00' } : null; f.dirty = true; u.redraw(); });
  const time = (/** @type {'from' | 'to'} */ key) => {
    const i = h('input', { type: 'time', value: x.quiet?.[key] ?? '', 'aria-label': key === 'from' ? 'Nghỉ từ' : 'Nghỉ tới' });
    i.addEventListener('input', () => { if (x.quiet) x.quiet[key] = /** @type {HTMLInputElement} */ (i).value; f.dirty = true; });
    return i;
  };
  const save = btn('Lưu nhịp', async () => {
    const cap = Number.parseInt(String(x.cap), 10), gap = Number.parseInt(String(x.gap), 10), max = x.max === null || x.max === '' ? undefined : Number.parseInt(String(x.max), 10);
    const okQuiet = !x.quiet || (/^\d\d:\d\d$/.test(x.quiet.from) && /^\d\d:\d\d$/.test(x.quiet.to));
    if (!(cap >= 0 && cap <= 50) || !(gap >= 0 && gap <= 1440) || (max !== undefined && !(max >= 1 && max <= 5000)) || !okQuiet) { u.toast('Kiểm lại: tối đa 0–50 bài, cách nhau 0–1440 phút, độ dài 1–5000 ký tự.', 'err'); return; }
    const out = await u.act('rules', { channel: d.key, cap_per_day: cap, spacing_min: gap, quiet: x.quiet ? { from: x.quiet.from, to: x.quiet.to } : null, ...(max !== undefined ? { max_len: max } : {}) }, save);
    if (!out) return;
    d.rules = out.rules;
    s.form = {};
    u.redraw();
    u.toast('Đã lưu nhịp đăng. Lượt đăng tới theo nhịp mới.');
    u.load({ quiet: true });
  }, { cls: 'primary', k: 'rules:save' });
  return h('div', { class: 'mk-sec' }, h('h3', null, 'Nhịp đăng'),
    h('div', { class: 'mk-card mk-rules' },
      numIn('r-cap', 'Tối đa mỗi ngày (bài)', x.cap, 0, 50, (v) => { x.cap = v; }),
      numIn('r-gap', 'Cách nhau ít nhất (phút)', x.gap, 0, 1440, (v) => { x.gap = v; }),
      h('div', { class: 'mk-field' }, h('span', { class: 'lb' }, 'Giờ nghỉ'), h('label', { class: 'mk-quiet-q' }, quietOn, 'Không đăng trong giờ nghỉ'), x.quiet ? h('div', { class: 'mk-quiet-q' }, time('from'), h('span', null, 'tới'), time('to')) : null),
      ch !== 'blog' ? numIn('r-max', 'Độ dài tối đa (ký tự)', x.max, 1, 5000, (v) => { x.max = v; }) : null,
      h('div', { class: 'row' }, btn('Huỷ', () => { s.form = {}; u.redraw(); }, { cls: 'quiet', k: 'rules:cancel' }), save)));
}

/** The open form of Trước giờ đăng, kept across the page's redraws (a live refresh does not drop what is typed). */
const W = { open: false, lead: '', lock: '', bad: /** @type {string | null} */ (null), problem: '' };

/**
 * Trước giờ đăng, on Kênh đăng under "Ai đưa bài lên": the review window as two facts, Sửa opens two numbers in place.
 * Shown with or without a publishing server (the plugin's own posts are lined up either way); null from a plugin that sends none.
 */
export function windowCard(/** @type {any} */ v, /** @type {any} */ u) {
  const w = v.publishers?.window;
  if (!w) return null;
  const { h, ic, btn, kv, card } = u;
  const lead = w.lead_h ?? R.WINDOW.lead_h, lock = w.lock_min ?? R.WINDOW.lock_min;
  const say = h('p', { class: 'mk-fine' }, 'Tới giờ khóa, bài không đổi nữa để Soot đăng đúng bản bạn thấy.');
  if (!W.open) {
    return card('Trước giờ đăng', btn('Sửa', () => { Object.assign(W, { open: true, lead: String(lead), lock: String(lock), bad: null, problem: '' }); u.redraw(); document.getElementById('w-lead')?.focus(); }, { cls: 'link', k: 'window:edit' }),
      h('div', { class: 'mk-wbody' }, kv([['Xếp lịch', lead ? `sớm ${lead} tiếng trước giờ đăng` : 'Ngay khi duyệt'], ['Khóa sửa', `${lock} phút trước giờ đăng`], ['Nguồn', w.default ? 'Mặc định' : 'Bạn đặt']]), say));
  }
  const field = (/** @type {string} */ id, /** @type {'lead' | 'lock'} */ key, /** @type {string} */ label, /** @type {string} */ unit, /** @type {number[]} */ lim) => {
    const i = /** @type {HTMLInputElement} */ (h('input', { id, type: 'number', class: 'short', min: String(lim[0]), max: String(lim[1]), step: '1', inputmode: 'numeric', 'aria-describedby': `${id}-u`, 'data-k': `window:${key}` }));
    i.value = W[key];
    if (W.bad === key) i.setAttribute('aria-invalid', 'true');
    i.addEventListener('input', () => { W[key] = i.value; if (W.bad === key) { W.bad = null; i.removeAttribute('aria-invalid'); } });
    return h('div', { class: 'mk-field' }, h('label', { for: id }, label), h('div', { class: 'row' }, i, h('span', { id: `${id}-u`, class: 'muted' }, unit)));
  };
  const save = btn('Lưu', async () => {
    const x = R.windowInput(W.lead, W.lock);
    if (!x.ok) { W.bad = x.field ?? null; W.problem = x.problem ?? ''; u.redraw(); document.getElementById(x.field === 'lock' ? 'w-lock' : 'w-lead')?.focus(); return; }
    const out = await u.act('review_window', x.value, save, { onError: (/** @type {any} */ e) => { W.problem = M.errorText(e); u.redraw(); return true; } });
    if (!out) return;
    W.open = false;
    u.toast('Đã lưu. Bài xếp lịch từ giờ theo mốc mới; bài đã xếp giữ giờ khóa cũ.');
    u.load({ quiet: true });
  }, { cls: 'primary', k: 'window:save' });
  return card('Trước giờ đăng', null,
    h('div', { class: 'mk-wbody' },
      h('div', { class: 'mk-rules' },
        field('w-lead', 'lead', 'Xếp lịch sớm trước giờ đăng', 'tiếng', R.WINDOW_LIMITS.lead_h),
        field('w-lock', 'lock', 'Khóa sửa trước giờ đăng', 'phút', R.WINDOW_LIMITS.lock_min),
        h('span', { class: W.problem ? 'err-hint' : 'hint', role: W.problem ? 'alert' : null }, W.problem || 'Mặc định 12 tiếng và 15 phút. Mốc mới dùng cho bài xếp lịch từ giờ.'),
        h('div', { class: 'row' }, btn('Huỷ', () => { W.open = false; u.redraw(); }, { cls: 'quiet', k: 'window:cancel' }), save))));
}
