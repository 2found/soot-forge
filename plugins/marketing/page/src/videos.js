// @ts-check
// The Video tab and what a picture post adds to a video's sheet. The tab answers two things at a glance: which videos wait
// for the person to post, and how the posted ones did. Each episode is its own cover; the bytes come through soot.media.
// `u` is the desk's small parts (app.js). `v` is page_view {view: "videos"}.
import * as M from './model.js';
import * as T from './text.js';
import * as J from './jobs-ui.js';

const GROUPS = [
  { id: 'waiting', label: 'Chờ bạn đăng', icon: 'send' },
  { id: 'making', label: 'Đang làm', icon: 'clapper' },
  { id: 'queued', label: 'Sắp lên', icon: 'cal' },
  { id: 'live', label: 'Đã lên', icon: 'check_circle' },
  { id: 'stopped', label: 'Đã bỏ', icon: 'stop' },
];

/** A card's line while somebody was asked to post it. */
const ORDER = { sending: 'Đang nhờ đăng', running: 'Đang đăng', needs_you: 'Cần bạn để đăng tiếp', failed: 'Chưa đăng được', unclear: 'Cần bạn xem đã lên chưa' };

/** One line under a cover: what it waits for, or what it earned. */
export function cardLine(/** @type {any} */ it, /** @type {number} */ now) {
  if (it.stage === 'live') return it.views != null ? `${M.num(it.views)} lượt xem` : it.at ? `Lên ${M.day(it.at, now)}` : 'Đã lên';
  if (it.state === 'handoff' && ORDER[it.order]) return ORDER[it.order];
  if (it.state === 'handoff') { const d = Math.floor((M.hoursSince(it.waiting_since, now) ?? 0) / 24); return d ? `Chờ ${d} ngày` : 'Mới xong'; }
  return M.itemState(it, now).tag || '';
}

function cover(/** @type {any} */ it, /** @type {any} */ u) {
  const { h, ic } = u;
  const box = h('span', { class: 'mk-vcover' }, ic(it.pictures ? 'layers' : 'video'));
  const extra = it.pictures ? h('span', { class: 'n' }, `${it.pictures} ảnh`) : it.far ? h('span', { class: 'n' }, `Ở máy ${it.far}`) : null;
  if (extra) box.append(extra);
  if (it.poster) u.media.cover(it.poster, (/** @type {string | null} */ url) => { if (url) box.replaceChildren(...[h('img', { src: url, alt: '' }), extra].filter(Boolean)); });
  return box;
}

const tile = (/** @type {any} */ it, /** @type {any} */ u, /** @type {boolean} */ many) => u.h('button', { type: 'button', class: 'mk-vcard', 'data-k': `v:${it.ref}`, onclick: () => u.openSheet('item', it.ref) },
  cover(it, u),
  u.h('span', { class: 't' }, T.plainTitle(it.title) || it.ref),
  u.h('span', { class: 's num' }, [cardLine(it, Date.now()), many ? it.channel_dir : null].filter(Boolean).join(' · ')));

/** The channels as one row of filters, each with what waits there. */
function filters(/** @type {any} */ v, /** @type {any} */ u) {
  if (v.channels.length < 2) return null;
  const one = (/** @type {string | null} */ folder, /** @type {string} */ label, /** @type {number} */ waiting) => u.btn(waiting ? `${label} · ${waiting} chờ` : label, () => { u.S.videoFolder = folder; u.loadTab(); }, { pressed: (u.S.videoFolder ?? null) === folder, k: `vf:${folder ?? 'all'}` });
  return u.h('div', { class: 'mk-vfilter', role: 'group', 'aria-label': 'Kênh video' },
    one(null, 'Mọi kênh', v.channels.reduce((/** @type {number} */ n, /** @type {any} */ c) => n + c.waiting, 0)), ...v.channels.map((/** @type {any} */ c) => one(c.folder, c.account ?? c.folder, c.waiting)));
}

export function view(/** @type {any} */ v, /** @type {any} */ u) {
  const { h, ic } = u, many = v.channels.length > 1 && !v.folder;
  const jobs = J.contentRows(v.claude_code, u);
  const shown = GROUPS.map(g => ({ ...g, items: v.groups[g.id] ?? [] })).filter(g => g.items.length || (g.id === 'making' && jobs.length));
  if (!shown.length) return [filters(v, u), h('section', { class: 'mk-card' }, h('div', { class: 'mk-emptystate' }, ic('video'), h('h2', null, 'Chưa có video nào'),
    h('p', null, 'Nhờ đội làm một bài nhiều ảnh hoặc một video. Làm xong, nó hiện ở đây kèm chú thích để bạn đăng.'),
    u.btn('Nhờ đội làm video', () => u.openSheet('create', null, { format: 'video' }), { cls: 'primary', k: 'v:new' })))];
  return [filters(v, u), ...shown.map(g => {
    const total = g.id === 'live' ? v.live_total : g.items.length;
    const body = [...(g.id === 'making' ? jobs : []), g.items.length ? h('div', { class: 'mk-vgrid' }, ...g.items.map((/** @type {any} */ it) => tile(it, u, many))) : null].filter(Boolean);
    const head = [ic(g.icon, 's12'), h('span', null, `${g.label} · ${M.num(total || jobs.length)}`)];
    // What the person set aside stays folded: it asks for nothing.
    if (g.id === 'stopped') return h('details', { class: 'mk-card mk-vstop', 'data-k': 'v:stopped' }, h('summary', null, ...head), ...body);
    return h('section', { class: 'mk-card' }, h('div', { class: 'mk-ch' }, ...head, h('span', { class: 'sp' }), total > g.items.length && g.id === 'live' ? h('span', { class: 'muted' }, `${g.items.length} mới nhất`) : null), ...body);
  })];
}

/** The pictures of a picture post, to swipe as its readers will; null for a video. */
export function gallery(/** @type {any} */ d, /** @type {any} */ u) {
  const list = d.video?.pictures ?? [];
  if (!list.length) return null;
  const { h } = u, at = h('span', { class: 'num' }, `1/${list.length}`);
  const strip = h('div', { class: 'mk-slides', tabindex: '0', role: 'group', 'aria-label': `${list.length} ảnh, vuốt ngang để xem` }, ...list.map((/** @type {any} */ ref, /** @type {number} */ i) => {
    const box = h('span', { class: 'mk-slide' });
    u.media.cover(ref, (/** @type {string | null} */ url) => { if (url) box.replaceChildren(h('img', { src: url, alt: `Ảnh ${i + 1}` })); else box.textContent = 'Chưa đọc được ảnh'; });
    return box;
  }));
  const go = (/** @type {number} */ by) => strip.scrollBy({ left: by * strip.clientWidth, behavior: 'smooth' });
  strip.addEventListener('scroll', () => { if (strip.clientWidth) at.textContent = `${Math.min(list.length, Math.round(strip.scrollLeft / strip.clientWidth) + 1)}/${list.length}`; }, { passive: true });
  return h('div', { class: 'mk-gallery' }, strip, h('div', { class: 'mk-slidebar' }, u.btn('', () => go(-1), { icon: 'left', aria: 'Ảnh trước', k: 'sl:prev' }), at, u.btn('', () => go(1), { icon: 'right', aria: 'Ảnh sau', k: 'sl:next' })));
}

/** Having it posted: one press, and how that stands. The steps to post by hand stay below it. */
export function orderBlock(/** @type {any} */ d, /** @type {any} */ u) {
  const { h, ic } = u, o = d.order;
  if (d.state !== 'handoff' || d.video?.remote || !(d.video?.tiktok?.file || d.video?.pictures?.length)) return null;
  const open = o && ['running', 'needs_you'].includes(o.state), to = d.video.account;
  const say = !o ? `Xưởng mở trình duyệt trên máy này và đăng công khai${to ? ` lên ${to}` : ''}. Lần đầu bạn cần đăng nhập một lần.`
    : o.state === 'running' ? 'Xưởng đang đăng. Có link thì bài tự chuyển sang Đã lên.'
      : o.state === 'needs_you' ? o.error ?? 'Xưởng đang chờ bạn, thường là đăng nhập tài khoản.'
        : o.state === 'sending' ? 'Chưa rõ xưởng đã nhận việc chưa. Bấm lại, bài không bị đăng hai lần.'
          : o.state === 'unclear' ? 'Chưa rõ bài đã lên hay chưa. Xem trên kênh: đã có thì dán link ở dưới, chưa có thì đăng tay.'
            : `Lần trước chưa đăng được${o.error ? `: ${o.error}` : '.'}`;
  const again = o?.state === 'failed' || o?.state === 'sending', many = !to && d.video.accounts?.length ? d.video.accounts : null;
  const ask = (/** @type {any} */ a) => {
    const label = a && !again ? `Đăng lên ${a.account}` : again ? 'Nhờ đăng lại' : 'Đăng giúp tôi', k = `post:${d.ref}:${a?.channel ?? ''}`;
    const b = u.btn(label, () => u.armed(k, b, label, async () => {
      if (!await u.act('post_out', { ref: d.ref, ...(a ? { channel: a.channel } : {}) }, b)) return;
      u.toast('Đã nhờ xưởng đăng.');
      u.load({ quiet: true });
    }, 'Bấm lần nữa để đăng công khai'), { cls: many && many.length > 1 ? '' : 'primary', icon: 'send', k });
    return b;
  };
  const picks = again && o?.channel ? [ask({ channel: o.channel, account: o.account })] : many ? many.map(ask) : [ask(null)];
  return h('div', { class: 'mk-sec' }, h('h3', null, ic('send', 's12'), 'Nhờ đăng'), h('p', { class: 'mk-order' }, say),
    h('div', { class: 'row' }, ...(open || o?.state === 'unclear' ? [] : picks), o?.task ? u.link('Mở việc ở xưởng', `soot://task/${o.task}`) : null));
}

/** "Xoá" for good: two presses, as stopping is. Only what the desk may delete gets the button. */
export function deleteButton(/** @type {any} */ d, /** @type {any} */ u) {
  if (!d.video || ['scheduled', 'publishing', 'uncertain'].includes(d.state)) return null;
  const label = 'Xoá hẳn';
  const b = u.btn(label, () => u.armed(`delete:${d.ref}`, b, label, async () => {
    const out = await u.act('delete', { ref: d.ref }, b);
    if (!out) return;
    u.close();
    u.toast(out.kept ? 'Đã xoá file. Bài đã lên kênh và số liệu của nó vẫn còn.' : 'Đã xoá video và dữ liệu của nó.');
    u.load({ quiet: true });
  }, 'Bấm lần nữa để xoá'), { cls: 'quiet', icon: 'trash', k: `delete:${d.ref}` });
  return b;
}
