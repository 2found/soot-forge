// @ts-check
// A scheduled post's review window on its sheet: the caption edited in place on the post card, the cover picked from
// the frames the video was delivered with (or an image of the owner's under the marketing folder), the sound for a
// TikTok video, a new time, and one Lưu that is the owner's approval of that version. After the lock the same places
// read back what goes out; after posting they say which sound the Poster used and where the link went.
// The owner's draft lives on the sheet (s.form.edit) until Lưu or Bỏ thay đổi; a live refresh leaves a dirty sheet
// alone. `u` is the desk's small parts (h, ic, btn, kv, notice, copyBtn, toast, act, load, media, S, redraw): this
// file builds, preview.js and app.js place it.
import * as M from './model.js';
import * as R from './review.js';
import * as T from './text.js';

const now = () => Date.now();
const base = (/** @type {any} */ p) => String(p ?? '').split('/').pop() ?? '';

/** Whether the sheet's item has a review window to draw (any phase but none). */
export const owns = (/** @type {any} */ d) => R.phaseOf(d, now()).phase !== 'none';
const phase = (/** @type {any} */ d) => R.phaseOf(d, now()).phase;
const editable = (/** @type {any} */ d) => ['open', 'held'].includes(phase(d));
/** Which item read each draft was made from. */
const madeFrom = new WeakMap();
/** The sheet's draft, made on first use. A clean draft follows a fresh read (after a save, or a change elsewhere); typed changes stay. */
function draft(/** @type {any} */ u, /** @type {any} */ d) {
  const s = u.S.sheet;
  if (!s.form.edit || (!s.form.dirty && madeFrom.get(s.form.edit) !== d)) { s.form.edit = R.draftOf(d); madeFrom.set(s.form.edit, d); }
  return s.form.edit;
}
/** Redraw only when the foot must change (clean ↔ dirty); typing otherwise updates in place and keeps the caret. */
function touched(/** @type {any} */ u, /** @type {any} */ d) {
  const s = u.S.sheet;
  const was = !!s.form.dirty;
  s.form.dirty = R.changes(s.form.edit, d).length > 0;
  s.form.editing = true;
  if (was !== s.form.dirty) redrawKeep(u);
}
/** After a sheet redraw, the control that had focus (the same id or data-k) gets it back, else the sheet's title: a keyboard user stays in the sheet. */
export function refocus(/** @type {any} */ was, /** @type {any} */ root) {
  const key = was?.id ? `#${was.id}` : was?.getAttribute?.('data-k') ? `[data-k="${was.getAttribute('data-k')}"]` : null;
  return (key && root.querySelector(key)) || (was ? root.querySelector('#sheet-title') : null);
}
function redrawKeep(/** @type {any} */ u) {
  const a = /** @type {any} */ (document.activeElement);
  const id = a?.id, from = a?.selectionStart, to = a?.selectionEnd;
  u.redraw();
  const el = /** @type {any} */ (id ? document.getElementById(id) : null);
  if (el) { el.focus(); if (from !== undefined && from !== null) el.setSelectionRange?.(from, to); }
}

// ---------- the state line and the rows ----------

/** The sheet's state line for a post in its window. */
export function stateLine(/** @type {any} */ d, /** @type {any} */ u) {
  const x = R.stateWords(d, now());
  if (!x) return null;
  const { h, ic } = u;
  return h('div', { class: `mk-pvstate ${x.tone}`, role: 'status' }, ic(x.icon, 's14'), h('b', null, x.head), x.rest ? h('span', { class: 'muted' }, `· ${x.rest}`) : null);
}
/** The quiet lock line of a row in Sắp lên: null when the item has no window (the row keeps its own line). */
export function rowLine(/** @type {any} */ it, /** @type {any} */ u) {
  const x = R.rowLock(it, now());
  return x ? u.h('span', { class: `mk-lock ${x.tone}` }, u.ic(x.icon, 's12'), x.text) : null;
}
/** A Lịch hôm nay row's tag for a post in its window, or null. */
export const tlLabel = (/** @type {any} */ t) => R.tlLock(t, now());

/** Why the post is held, at the top of its sheet, with what to do. */
export function heldNotice(/** @type {any} */ d, /** @type {any} */ u) {
  if (phase(d) !== 'held') return null;
  return u.notice('partial', 'x_circle', 'Máy đăng chặn bài này', `${d.review.refusal.reason} Sửa chỗ đó và chọn giờ mới.`);
}

// ---------- the caption on the post card ----------

/**
 * The card's edit parts: null when the post cannot change now; otherwise {editing, area, count, onEdit}. While
 * editing, `area` takes the caption's place on the card, the count follows the typing, and a refusal sits under it.
 */
export function caption(/** @type {any} */ d, /** @type {any} */ u) {
  if (!editable(d)) return null;
  const { h, ic } = u;
  const x = draft(u, d);
  const post = R.postOf(d);
  const onEdit = () => { x.editing = true; u.S.sheet.form.editing = true; u.redraw(); const t = /** @type {any} */ (document.getElementById('ed-cap')); t?.focus(); t?.setSelectionRange?.(t.value.length, t.value.length); };
  if (!x.editing) return { editing: false, area: null, count: null, onEdit };
  const count = h('span', { class: 'num' });
  const ta = /** @type {HTMLTextAreaElement} */ (h('textarea', { id: 'ed-cap', rows: '7', 'aria-label': 'Chú thích', 'aria-describedby': 'ed-cap-why', 'data-k': 'ed:text' }));
  ta.value = x.text;
  const why = h('div', { id: 'ed-cap-why', class: 'why' });
  const paint = () => {
    const c = R.textCheck(ta.value, post);
    count.textContent = `${M.num(c.len)}${c.max ? `/${M.num(c.max)}` : ''} ký tự${c.over ? ` · dài hơn ${M.num(c.over)}` : ''}`;
    count.className = c.over ? 'num err' : 'num';
    const refused = x.error?.where === 'text' ? x.error : null;
    ta.setAttribute('aria-invalid', String(!!(c.over || refused)));
    why.replaceChildren(...[
      refused ? h('span', { class: 'err', role: 'alert' }, ic('alert', 's12'), h('span', null, h('b', null, 'Chưa lưu: '), refused.text.trim().replace(/([^.!?…])$/, '$1.'), ` Bản cũ vẫn lên ${M.when(R.slotOf(d), now())}.`)) : null,
      !refused && c.over ? h('span', { class: 'err' }, ic('alert', 's12'), h('span', null, `${M.CH[post.channel.split('-')[0]] ?? 'Kênh'} nhận tối đa ${M.num(c.max)} ký tự.`)) : null,
      c.link ? h('span', { class: 'warn' }, ic('link', 's12'), h('span', null, 'TikTok không bấm được link trong chú thích. Link nằm ở bình luận ghim.')) : null,
    ].filter(Boolean));
  };
  ta.addEventListener('input', () => { x.text = ta.value; if (x.error?.where === 'text') x.error = null; paint(); touched(u, d); });
  paint();
  return { editing: true, area: h('div', { class: 'cap edit' }, ta, why), count, onEdit };
}

// ---------- the cover ----------

const label = (/** @type {any} */ c) => (c.at_s === 0 ? 'Khung đầu' : Number.isFinite(c.at_s) ? `Khung ${T.clock(c.at_s)}` : base(c.path));
/** The chosen cover as a short name: "Khung 0:03", "Ảnh của bạn · bia-tap-4.jpg", or TikTok's own first frame. */
export function coverName(/** @type {any} */ d, /** @type {any} */ path) {
  if (!path) return 'Khung đầu (TikTok tự lấy)';
  const c = (d.video?.covers ?? []).find((/** @type {any} */ x) => x.path === path);
  return c ? label(c) : `Ảnh của bạn · ${base(path)}`;
}
/** The cover the player stands in with: the draft's choice while the window is open. */
export function posterOf(/** @type {any} */ d, /** @type {any} */ u) {
  const chosen = d.video?.cover?.path ? { root: 'MARKETING_ROOT', path: d.video.cover.path } : d.video?.poster ?? null;
  if (!editable(d) || !u.S.sheet?.form.edit) return phase(d) === 'none' ? d.video?.poster ?? null : chosen;
  const p = u.S.sheet.form.edit.cover;
  return p ? { root: 'MARKETING_ROOT', path: p } : null;
}
function tile(/** @type {any} */ u, /** @type {any} */ ref, /** @type {string} */ name, /** @type {boolean} */ on, /** @type {() => void} */ pick, /** @type {string} */ k, /** @type {string | null} */ badge) {
  const { h, ic } = u;
  const el = h('button', { type: 'button', class: 'mk-cover', 'aria-pressed': String(on), 'aria-label': name, title: name, 'data-k': k, onclick: pick }, ic('video', 's14'));
  u.media.cover(ref, (/** @type {string | null} */ url) => {
    if (!url) return;
    el.replaceChildren(...[h('img', { src: url, alt: '' }), badge ? h('span', { class: 'd' }, badge) : null, on ? h('span', { class: 'ck' }, ic('check', 's12')) : null].filter(Boolean));
  });
  return el;
}
/** The strip under the player: the delivered frames, then "Ảnh của bạn". Null when the cover cannot change. */
export function covers(/** @type {any} */ d, /** @type {any} */ u) {
  if (!d.video || !editable(d)) return null;
  const { h, ic } = u;
  const x = draft(u, d);
  const list = (d.video.covers ?? []).slice(0, 7);
  const pick = (/** @type {string | null} */ p) => () => { x.cover = p; x.picking = false; touched(u, d); u.redraw(); };
  const ownPath = x.cover && !list.some((/** @type {any} */ c) => c.path === x.cover) ? x.cover : null;
  const own = ownPath
    ? tile(u, { root: 'MARKETING_ROOT', path: ownPath }, `Ảnh của bạn · ${base(ownPath)}`, true, () => { x.picking = !x.picking; u.redraw(); }, 'ed:own', 'Của bạn')
    : h('button', { type: 'button', class: 'mk-cover add', 'aria-pressed': String(!!x.picking), 'aria-expanded': String(!!x.picking), 'data-k': 'ed:own', onclick: () => { x.picking = !x.picking; u.S.sheet.form.editing = true; u.redraw(); document.querySelector('[data-k="ed:picker"]')?.scrollIntoView({ block: 'nearest' }); } }, ic('image_plus', 's16'), h('span', null, 'Ảnh của bạn'));
  return h('div', { class: 'mk-covers', role: 'group', 'aria-label': 'Ảnh bìa' },
    h('h3', null, 'Ảnh bìa'),
    h('div', { class: 'grid' }, ...list.map((/** @type {any} */ c, /** @type {number} */ i) => tile(u, c, label(c), x.cover === c.path, pick(c.path), `ed:cover:${i}`, Number.isFinite(c.at_s) ? T.clock(c.at_s) : null)), own),
    list.length ? null : h('p', { class: 'mk-fine' }, 'Video chưa có khung bìa nào. Không chọn thì TikTok lấy khung đầu.'));
}
/**
 * "Ảnh của bạn": images already in the post's folder of the marketing folder, or a path typed there. Nest has no file
 * upload for a piece, so the owner puts the image in the folder and picks it here.
 */
export function ownPicker(/** @type {any} */ d, /** @type {any} */ u) {
  if (!d.video || !editable(d)) return null;
  const x = draft(u, d);
  if (!x.picking) return null;
  const { h, ic, btn } = u;
  const imgs = d.video.images ?? [];
  const input = /** @type {HTMLInputElement} */ (h('input', { id: 'ed-path', type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: `${d.files ?? 'channels/…'}/bia.jpg`, 'aria-describedby': 'ed-path-why', 'data-k': 'ed:path' }));
  input.value = x.path ?? '';
  const bad = x.error?.where === 'cover' ? x.error.text : null;
  if (bad) input.setAttribute('aria-invalid', 'true');
  input.addEventListener('input', () => { x.path = input.value; if (x.error?.where === 'cover') x.error = null; });
  const use = btn('Dùng ảnh này', () => {
    const p = String(input.value ?? '').trim().replace(/^\/+/, '');
    if (!/\.(jpe?g|png|webp)$/i.test(p)) { x.error = { where: 'cover', text: 'Chọn một ảnh JPG, PNG hoặc WebP.' }; redrawKeep(u); return; }
    // The host reads it (inside the marketing folder, an image it serves): what it cannot read is said here, before Lưu.
    u.media.cover({ root: 'MARKETING_ROOT', path: p }, (/** @type {string | null} */ url) => {
      if (!url) { x.error = { where: 'cover', text: `Không mở được ${base(p)} trong thư mục marketing.` }; redrawKeep(u); return; }
      x.cover = p; x.picking = false; x.path = ''; touched(u, d); u.redraw();
    });
  }, { k: 'ed:path:use' });
  return h('div', { class: 'mk-own', 'data-k': 'ed:picker' },
    h('div', { class: 'hd' }, h('h3', null, ic('image', 's12'), 'Ảnh của bạn'), h('span', { class: 'sp' }), btn('', () => { x.picking = false; u.redraw(); }, { cls: 'ico', icon: 'x', iconCls: 's14', aria: 'Đóng chọn ảnh', k: 'ed:own:close' })),
    imgs.length
      ? h('div', { class: 'grid' }, ...imgs.map((/** @type {any} */ img, /** @type {number} */ i) => h('div', { class: 'cell' }, tile(u, img, base(img.path), x.cover === img.path, () => { x.cover = img.path; x.picking = false; touched(u, d); u.redraw(); }, `ed:img:${i}`, null), h('span', { class: 'nm', title: img.path }, base(img.path)))))
      : h('p', { class: 'mk-fine' }, 'Thư mục của tập này chưa có ảnh nào ngoài khung bìa.'),
    h('div', { class: 'mk-field' }, h('label', { for: 'ed-path' }, 'Hoặc gõ đường dẫn trong thư mục marketing'), h('div', { class: 'row' }, input, use),
      h('span', { id: 'ed-path-why', class: bad ? 'err-hint' : 'hint' }, bad ?? 'Ảnh dọc 9:16 hợp nhất. Thêm ảnh: bỏ tệp vào thư mục của tập rồi bấm Tải lại.')),
    h('div', { class: 'row' }, u.copyBtn(d.files ?? '', 'Chép đường dẫn', 'ed:copydir', 'link'), btn('Tải lại', () => u.load({ quiet: true }), { cls: 'link', icon: 'refresh', k: 'ed:reload' })));
}

// ---------- sound, time and what went out ----------

/** Nhạc: the three choices for a TikTok video in its window, the choice once locked, the Poster's track once posted. */
export function music(/** @type {any} */ d, /** @type {any} */ u) {
  const p = phase(d);
  if (!d.video || !R.postOf(d).tiktok || p === 'none') return null;
  const { h, ic } = u;
  if (p === 'posted') { const t = R.musicResult(d.video); return t ? h('span', null, ic('music', 's12'), h('span', null, t)) : null; }
  const saved = d.video.music ?? { mode: 'auto' };
  if (!editable(d)) return h('span', null, ic('lock', 's12'), h('span', null, saved.mode === 'track' ? `“${saved.track}”` : R.MUSIC.find(m => m.id === saved.mode)?.label ?? 'Soot chọn'));
  const x = draft(u, d);
  const seg = h('div', { class: 'mk-seg', role: 'group', 'aria-label': 'Nhạc' }, ...R.MUSIC.map(m => h('button', { type: 'button', 'aria-pressed': String(x.music.mode === m.id), 'data-k': `ed:music:${m.id}`, onclick: () => { x.music.mode = m.id; touched(u, d); u.redraw(); if (m.id === 'track') document.getElementById('ed-track')?.focus(); } }, m.label)));
  const hint = R.MUSIC.find(m => m.id === x.music.mode)?.hint ?? '';
  let track = null;
  if (x.music.mode === 'track') {
    track = /** @type {HTMLInputElement} */ (h('input', { id: 'ed-track', type: 'text', maxlength: String(R.TRACK_MAX), placeholder: 'Tên bài, ca sĩ', 'aria-label': 'Tên bài', 'data-k': 'ed:track' }));
    track.value = x.music.track;
    if (x.error?.where === 'music') track.setAttribute('aria-invalid', 'true');
    track.addEventListener('input', () => { x.music.track = /** @type {HTMLInputElement} */ (track).value; if (x.error?.where === 'music') x.error = null; touched(u, d); });
  }
  return h('div', { class: 'mk-music' }, seg, track, h('span', { class: x.error?.where === 'music' ? 'err-hint' : 'hint' }, x.error?.where === 'music' ? x.error.text : hint));
}

/** Lịch đăng: the time, and in the window a way to move it (the channel's next free slots, or a time of the owner's). */
export function when(/** @type {any} */ d, /** @type {any} */ u) {
  const p = phase(d);
  if (p === 'none') return null;
  const { h, btn } = u;
  const plan = (d.plan ?? [])[0] ?? {};
  const at = (/** @type {any} */ v) => `${plan.about ? 'khoảng ' : ''}${M.when(v, now())}`;
  if (p === 'posted') return M.when(plan.at, now());
  if (!editable(d)) return at(R.slotOf(d));
  const x = draft(u, d);
  const shown = x.at ? h('span', null, h('b', null, at(x.at)), h('span', { class: 'muted' }, R.slotOf(d) ? ` · thay ${M.hm(R.slotOf(d))}` : '')) : p === 'held' ? h('span', { class: 'muted' }, 'Chưa có giờ mới') : h('span', null, at(R.slotOf(d)));
  const toggle = btn(x.timing ? 'Xong' : 'Đổi giờ', () => { x.timing = !x.timing; u.S.sheet.form.editing = true; u.redraw(); }, { cls: 'link', k: 'ed:time' });
  if (!x.timing) return h('span', { class: 'mk-when' }, shown, toggle);
  const set = (/** @type {string} */ v, custom = false) => { x.at = v; x.custom = custom; if (x.error?.where === 'at') x.error = null; touched(u, d); u.redraw(); };
  const slots = (d.review?.slots ?? []).filter((/** @type {any} */ v) => Date.parse(v) >= R.earliest(d, now()));
  const min = new Date(R.earliest(d, now()));
  const local = (/** @type {Date} */ t) => { const z = M.local(t.getTime()); return z ? `${z.y}-${String(z.m).padStart(2, '0')}-${String(z.d).padStart(2, '0')}T${z.hm}` : ''; };
  const free = /** @type {HTMLInputElement} */ (h('input', { id: 'ed-at', type: 'datetime-local', min: local(min), step: '300', 'aria-label': 'Giờ khác', 'data-k': 'ed:at' }));
  if (x.custom && x.at) free.value = local(new Date(Date.parse(x.at)));
  free.addEventListener('change', () => {
    const v = Date.parse(`${free.value}:00+07:00`);
    if (!Number.isFinite(v)) return;
    if (v < R.earliest(d, now())) { x.error = { where: 'at', text: `Chọn giờ sau ${M.hm(min.getTime())}: bài khóa ${d.review?.lock_min ?? R.WINDOW.lock_min} phút trước giờ đăng.` }; u.redraw(); return; }
    set(new Date(v).toISOString(), true);
  });
  const bad = x.error?.where === 'at' ? x.error : null;
  return h('div', { class: 'mk-when open' }, h('span', { class: 'mk-when' }, shown, toggle),
    h('div', { class: 'mk-checks', role: 'group', 'aria-label': 'Giờ trống trên kênh' },
      ...slots.slice(0, 3).map((/** @type {any} */ v) => h('button', { type: 'button', 'aria-pressed': String(x.at === v), 'data-k': `ed:slot:${M.hm(v)}`, onclick: () => set(v) }, at(v))),
      h('button', { type: 'button', 'aria-pressed': String(!!x.custom), 'data-k': 'ed:custom', onclick: () => { x.custom = true; u.redraw(); document.getElementById('ed-at')?.focus(); } }, 'Giờ khác')),
    x.custom ? free : null,
    bad ? h('span', { class: 'err-hint', role: 'alert' }, bad.text, slots.length ? ' Chọn một giờ trống ở trên.' : '') : null);
}

/** Where a TikTok post's link goes, said on the card's link line: before posting, and what the Poster did. */
export function pinNote(/** @type {any} */ d) {
  if (phase(d) === 'none') return null;
  return phase(d) === 'posted' ? R.linkResult(d.video) : 'sẽ ghim ở bình luận';
}

/** The facts a sheet adds for a post in its window: the cover, once it cannot change. */
export function facts(/** @type {any} */ d, /** @type {any} */ u) {
  const p = phase(d);
  if (p === 'none' || !d.video) return [];
  const out = [];
  if (!editable(d)) out.push(['Ảnh bìa', coverName(d, d.video.cover?.path ?? null)]);
  return out;
}

// ---------- saving: the owner's approval of this version ----------

async function save(/** @type {any} */ d, /** @type {any} */ u, /** @type {any} */ b) {
  const s = u.S.sheet;
  const x = s.form.edit;
  if (phase(d) === 'held' && !x.at) { x.timing = true; x.error = { where: 'at', text: 'Chọn giờ mới trước khi lưu.' }; u.redraw(); return; }
  if (R.postOf(d).max && R.textCheck(x.text, R.postOf(d)).over) { x.editing = true; u.redraw(); document.getElementById('ed-cap')?.focus(); return; }
  if (x.music.mode === 'track' && !x.music.track.trim()) { x.error = { where: 'music', text: 'Gõ tên bài, hoặc chọn Soot chọn.' }; u.redraw(); document.getElementById('ed-track')?.focus(); return; }
  const inPlace = (/** @type {any} */ e) => {
    if (e?.code === 'guard_refused') { x.editing = true; x.error = { where: 'text', text: e.message || R.errorWords(e) }; u.redraw(); document.getElementById('ed-cap')?.focus(); return true; }
    if (e?.code === 'bad_time') { x.timing = true; x.error = { where: 'at', text: e.message || R.errorWords(e) }; u.redraw(); return true; }
    if (e?.code === 'cover_refused') { x.picking = true; x.error = { where: 'cover', text: e.message || R.errorWords(e) }; u.redraw(); return true; }
    // The server's lock wins over this clock: the sheet turns read-only at once, the typed words kept to copy.
    if (e?.code === 'locked') { d.review = { ...d.review, state: 'locked' }; x.editing = false; x.error = { where: 'sheet', code: 'locked' }; u.redraw(); return true; }
    if (e?.code === 'conflict') { x.error = { where: 'sheet', code: e.code, text: R.errorWords(e) }; s.form.dirty = true; u.redraw(); /** @type {any} */ (document.querySelector('[data-k="ed:reloadpost"]'))?.focus(); return true; }
    return false;
  };
  const out = await u.act('edit', R.editFields(x, d), b, { onError: inPlace });
  if (!out) return;
  s.form.edit = null; s.form.dirty = false; s.form.editing = false;
  u.redraw();
  u.toast(`Đã lưu và duyệt bản này. Lên ${M.when(out.at ?? R.slotOf(d), now())}.`);
  await u.load({ quiet: true });
}

/** A save the server refused for the whole post (the lock passed, or the post changed elsewhere): said above the post, the typed words kept. */
export function refusedNotice(/** @type {any} */ d, /** @type {any} */ u) {
  const s = u.S.sheet;
  const x = s?.form.edit;
  // The lock can also pass on this clock while the owner types: the draft is not saved, and the sheet says so.
  const late = !!x && s.form.dirty && phase(d) === 'locked';
  if (x?.error?.where !== 'sheet' && !late) return null;
  const { btn } = u;
  const keep = x.text !== R.postOf(d).text ? u.copyBtn(x.text, 'Chép chữ mới', 'ed:keep', '') : null;
  if (late || x.error.code === 'locked') return u.notice('warn', 'lock', 'Chưa lưu: bài đã khóa', `Soot đăng bản đã duyệt trước đó lúc ${M.hm(R.slotOf(d))}. Không muốn bản đó lên thì bấm Dừng, không đăng.`, keep);
  return u.notice('warn', 'refresh', 'Chưa lưu: bài vừa đổi', 'Biên tập vừa sửa bài này. Tải lại để xem bản mới rồi sửa tiếp.', [keep, btn('Tải lại', () => { u.S.sheet.form = {}; u.redraw(); u.load({ quiet: true }); }, { k: 'ed:reloadpost' })].filter(Boolean));
}

/**
 * The sheet's foot for a post in its window. Clean: the foot the sheet already has, with a note that says what Lưu
 * means. Dirty: Bỏ thay đổi and Lưu bản này take its place (nothing else moves). Locked: the reason, and Dừng stays
 * until the Poster takes the post.
 */
export function foot(/** @type {any} */ d, /** @type {any[]} */ rows, /** @type {any} */ u) {
  const p = phase(d);
  if (p === 'none') return { foot: rows, final: false };
  const s = u.S.sheet;
  const { h, btn } = u;
  const out = rows.filter(x => x !== null && x !== undefined && x !== false);
  const isNote = (/** @type {any} */ x) => x?.classList?.contains?.('note');
  const lockedRefusal = s.form.edit?.error?.where === 'sheet';
  if (s.form.askClose) {
    return { final: true, foot: [h('span', { class: 'note' }, 'Bỏ phần đã sửa? Bản đã duyệt vẫn lên như cũ.'), btn('Ở lại sửa', () => { s.form.askClose = false; u.redraw(); }, { cls: 'quiet', k: 'ed:stay' }), btn('Bỏ thay đổi', () => u.close(), { cls: 'primary', k: 'ed:drop' })] };
  }
  if (editable(d) && s.form.dirty && !lockedRefusal) {
    const b = btn('Lưu bản này', () => save(d, u, b), { cls: 'primary', k: 'ed:save' });
    return { final: true, foot: [h('span', { class: 'note' }, `Lưu là bạn duyệt bản này. Soot đăng đúng bản này${R.slotOf(d) || s.form.edit.at ? ` lúc ${M.hm(s.form.edit.at ?? R.slotOf(d))}` : ''}.`),
      btn('Bỏ thay đổi', () => { s.form.edit = null; s.form.dirty = false; s.form.editing = false; u.redraw(); }, { cls: 'quiet', k: 'ed:undo' }), b] };
  }
  const note = p === 'open' ? 'Đã duyệt bản này.'
    : p === 'held' ? 'Bài dừng lại chờ bạn sửa.'
      : p === 'locked' ? `Khóa từ ${M.hm(d.review.lock_at)} để Soot đăng đúng bản bạn thấy.`
        : p === 'publishing' ? 'Máy đăng đang đăng bài này.' : null;
  if (note) { const i = out.findIndex(isNote); if (i >= 0) out[i] = h('span', { class: 'note' }, note); else out.unshift(h('span', { class: 'note' }, note)); }
  // Locked: changes are over; only Dừng stays until the Poster takes it.
  if (p === 'locked' || p === 'publishing' || lockedRefusal) return { final: true, foot: out.filter(x => isNote(x) || (p !== 'publishing' && String(x?.getAttribute?.('data-k') ?? '').startsWith('stop:'))) };
  return { foot: out, final: p === 'posted' };
}
