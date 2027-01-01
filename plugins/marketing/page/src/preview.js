// @ts-check
// The preview of a post as it will go out: for a video, the player beside the post card (caption, account, facts), the
// opening-line test and one way back ("Gửi lại sửa"); for a text post, the post card. Bytes are asked for only when the
// person presses play (soot.media, read in ranges by the host, 1 GB at most); until then the cover stands in. A frame
// outlives the sheet's redraws (a redraw would stop the video), so one controller per open video keeps its own element.
// `u` is the desk's small parts (h, ic, btn, kv, cm, link, copyBtn, toast, ask, soot, media, S, ctx, redraw): this
// file builds, app.js wires. No account or channel is named here: every name comes from the item.
import * as M from './model.js';
import * as T from './text.js';
import * as J from './jobs-ui.js';
import { frameOf } from './media.js';
import * as E from './edit.js';
import * as Far from './remote-video.js';
import * as V from './videos.js';

const SVG = 'http://www.w3.org/2000/svg';
const KEY = 'soot://settings/setup?key=MARKETING_ROOT';
/** Frames with no playable video: the cover dims and the reason sits on it. */
const OFF = new Set(['failed', 'missing', 'refused', 'big', 'down', 'loading', 'remote']);
/** The notes sent back: the most the app's card takes. */
const NOTE_MAX = 500;

/** @type {Map<string, any>} */
const frames = new Map();

/** Whether a video is playing now: the desk then leaves the sheet alone on a live refresh. */
export const playing = () => [...frames.values()].some(f => f.playing());
/** The sheet closed (or went to another item): stop and let the video's memory go. */
export function release(/** @type {any} */ u) {
  for (const f of frames.values()) f.dispose();
  frames.clear();
  u.media.release();
}

const secs = (/** @type {any} */ t) => { const m = /^(\d+):(\d+):(\d+)(?:[.,](\d+))?$/.exec(String(t ?? '')); return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + (m[4] ? Number(`0.${m[4]}`) : 0) : null; };
const cuesOf = (/** @type {any} */ d) => (d.video?.captions ?? []).map((/** @type {any} */ c) => ({ s: secs(c.start), e: secs(c.end), x: String(c.text ?? '') })).filter((/** @type {any} */ c) => c.s !== null && c.e !== null);
const base = (/** @type {string} */ p) => String(p ?? '').split('/').pop() ?? '';
/** The ring while a video loads: an SVG whose arc is an attribute (the frame allows no inline style). */
function ring() {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'ring');
  svg.setAttribute('viewBox', '0 0 36 36');
  svg.setAttribute('aria-hidden', 'true');
  const mk = (/** @type {string} */ cls, /** @type {string} */ dash) => {
    const c = document.createElementNS(SVG, 'circle');
    for (const [k, v] of Object.entries({ class: cls, cx: '18', cy: '18', r: '15', pathLength: '100', 'stroke-dasharray': dash })) c.setAttribute(k, v);
    svg.appendChild(c);
    return c;
  };
  mk('trk', '100 0');
  return { svg, val: mk('val', '0 100') };
}

// ---------- the frame (cover, player, and the reasons there is none) ----------

function makeFrame(/** @type {any} */ d, /** @type {any} */ u) {
  const { h, ic, btn, media } = u;
  const f = { d, kind: 'other', job: /** @type {any} */ (null), problem: /** @type {string | null} */ (null) };
  const ref = () => f.d.video?.media ?? null;
  let phase = 'idle', cover = /** @type {string | null} */ (null), video = /** @type {any} */ (null), isPlaying = false, ccOn = false, dur = Number(d.video?.duration_s) || 0;
  /** @type {any} */ let timeEl = null, seekEl = null, cueEl = null, togEl = null, bigEl = null, val = null, pctEl = null;
  const box = h('div', { class: 'mk-player', 'data-player': '' });
  const vfacts = h('div', { class: 'mk-vfacts' });
  const cues = cuesOf(d);

  const why = (/** @type {any} */ icon, /** @type {string} */ title, /** @type {any} */ text, /** @type {any} */ action) =>
    h('div', { class: 'why' }, icon, h('b', null, title), text ? h('span', null, text) : null, action);
  const mode = () => (f.kind === 'making' || f.kind === 'failed' ? f.kind : !ref() ? (f.d.video?.remote ? 'remote' : 'missing') : f.problem ?? phase);
  const place = () => T.rootWords(f.d.root);

  const setTog = () => {
    if (bigEl) { if (isPlaying) bigEl.setAttribute('hidden', ''); else bigEl.removeAttribute('hidden'); }
    if (!togEl) return;
    togEl.replaceChildren(ic(isPlaying ? 'pause' : 'play', 's14'));
    togEl.setAttribute('aria-label', isPlaying ? 'Tạm dừng' : 'Phát');
  };
  const tick = () => {
    if (!video) return;
    const total = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : dur;
    if (timeEl) timeEl.textContent = `${T.clock(video.currentTime)} / ${T.clock(total)}`;
    if (seekEl && total) seekEl.value = String(Math.round((video.currentTime / total) * 1000));
    if (cueEl) {
      const c = cues.find((/** @type {any} */ x) => video.currentTime >= x.s && video.currentTime < x.e);
      cueEl.textContent = ccOn && c ? c.x : '';
    }
  };
  const factsLine = () => {
    const m = mode();
    if (['making', 'failed', 'missing', 'refused', 'remote'].includes(m)) return '';
    return [T.span(dur), ref()?.size ? T.bytes(ref().size) : ''].filter(Boolean).join(' · ');
  };
  const jobBtn = (/** @type {string} */ k) => (f.job?.task_id || f.job?.conversation_id ? btn(f.job.task_id ? 'Mở việc' : 'Mở phiên', () => J.openMaker(u, f.job), { k }) : null);

  const controls = () => {
    timeEl = h('span', { class: 't num' }, `0:00 / ${T.clock(dur)}`);
    togEl = btn('', () => toggle(), { icon: 'play', iconCls: 's14', aria: 'Phát', k: 'pv:toggle' });
    cueEl = h('span', { class: 'cue' });
    seekEl = h('input', { type: 'range', class: 'seek', min: '0', max: '1000', step: '1', value: '0', 'aria-label': 'Tua video' });
    seekEl.addEventListener('input', () => { if (video && Number.isFinite(video.duration)) video.currentTime = (Number(seekEl.value) / 1000) * video.duration; });
    const cc = cues.length ? btn('', () => { ccOn = !ccOn; cc.setAttribute('aria-pressed', String(ccOn)); tick(); }, { icon: 'cc', iconCls: 's14', aria: 'Phụ đề riêng', pressed: false, k: 'pv:cc' }) : null;
    const mute = btn('', () => { if (!video) return; video.muted = !video.muted; mute.replaceChildren(ic(video.muted ? 'mute' : 'volume', 's14')); mute.setAttribute('aria-label', video.muted ? 'Bật tiếng' : 'Tắt tiếng'); }, { icon: 'volume', iconCls: 's14', aria: 'Tắt tiếng', k: 'pv:mute' });
    // A frame the app does not let go full screen gets no button that does nothing.
    const full = document.fullscreenEnabled ? btn('', () => box.requestFullscreen().catch(() => {}), { icon: 'expand', iconCls: 's14', aria: 'Toàn màn hình', k: 'pv:full' }) : null;
    setTog();
    return [cueEl, seekEl, h('div', { class: 'bar' }, togEl, timeEl, cc, mute, full)];
  };

  const parts = () => {
    const m = mode();
    const img = cover ? h('img', { src: cover, alt: m === 'idle' ? 'Ảnh bìa video' : '' }) : null;
    timeEl = seekEl = cueEl = togEl = bigEl = val = pctEl = null;
    switch (m) {
      case 'making': return [h('div', { class: 'stripe' }), why(ic('clapper'), 'Đang dựng video', [T.elapsed(f.job?.minutes), f.job?.unread ? J.UNREAD : f.job?.step].filter(Boolean).join(' · '), jobBtn('pv:job'))];
      case 'failed': return [why(ic('x_circle'), 'Dựng video lỗi', f.job?.error || 'Phiên báo lỗi.', jobBtn('pv:jobfail'))];
      case 'remote': return [Far.inFrame(f.d.video.remote, u, why)];
      case 'missing': return [img, why(ic('file_x'), 'Không thấy tệp video', `${base(ref()?.path ?? f.d.video?.tiktok?.file) || 'Tệp video'} không còn trong ${place()}.${f.kind === 'approval' ? ' Chưa duyệt được bài này.' : ''}`)];
      case 'refused': return [img, why(ic('ban'), 'Máy không mở tệp này', `Tệp nằm ngoài ${place()}. Máy chỉ mở video trong thư mục đó.`, btn('Đổi thư mục ở Kho khóa', () => u.soot.open(KEY), { k: 'root:set' }))];
      case 'big': return [img, why(ic('video'), 'Video quá lớn để xem trong app Soot', `${T.bytes(ref()?.size)}, máy xem trước tối đa 1 GB. Mở tệp bằng trình xem của máy.`, f.d.video?.tiktok?.path ? u.copyBtn(f.d.video.tiktok.path, 'Chép đường dẫn', 'pv:copy') : null)];
      case 'down': return [img, why(ic('x_circle'), 'Chưa đọc được video', 'Đọc tệp không được. Thử lại sau ít phút.', btn('Thử lại', () => { f.problem = null; phase = 'idle'; start(); }, { k: 'pv:retry' }))];
      case 'loading': {
        const r = ring();
        val = r.val;
        pctEl = h('span', null, 'Đang tải video · 0%');
        return [img, h('div', { class: 'load', role: 'status' }, r.svg, pctEl)];
      }
      default:
        bigEl = h('button', { type: 'button', class: 'big', 'aria-label': 'Phát video', 'data-k': 'pv:play', hidden: video && isPlaying ? '' : null, onclick: start }, ic('play'));
        return [img, video, bigEl, ...controls()];
    }
  };
  const render = () => {
    const m = mode();
    box.className = `mk-player${m === 'making' ? ' making' : ''}${OFF.has(m) ? ' off' : ''}`;
    box.replaceChildren(...parts().filter(Boolean));
    vfacts.textContent = factsLine();
  };

  async function start() {
    if (phase === 'loading') return;
    if (phase === 'ready') { video?.play?.(); return; }
    phase = 'loading';
    f.problem = null;
    render();
    try {
      const r = await media.load(ref(), (/** @type {any} */ p) => {
        const n = p?.total ? Math.min(100, Math.round((p.loaded / p.total) * 100)) : 0;
        val?.setAttribute('stroke-dasharray', `${n} 100`);
        if (pctEl) pctEl.textContent = `Đang tải video · ${n}%`;
      });
      video = h('video', { playsinline: '', preload: 'metadata', src: r.url });
      video.addEventListener('timeupdate', tick);
      video.addEventListener('loadedmetadata', () => { if (Number.isFinite(video.duration)) dur = video.duration; vfacts.textContent = factsLine(); tick(); });
      video.addEventListener('play', () => { isPlaying = true; setTog(); });
      video.addEventListener('pause', () => { isPlaying = false; setTog(); });
      video.addEventListener('error', () => { video = null; phase = 'idle'; f.problem = 'down'; render(); u.redraw(); });
      phase = 'ready';
      render();
      video.play?.();
    } catch (e) {
      phase = 'idle';
      f.problem = frameOf(/** @type {any} */ (e)?.code);
      render();
      u.redraw();
    }
  }
  const toggle = () => {
    if (!video) { start(); return; }
    if (video.paused) video.play?.(); else video.pause?.();
  };

  // The cover is read once per picture (frameFor asks again when the owner picks another), whatever else is on the sheet.
  Object.assign(f, {
    poster: (/** @type {any} */ p) => media.cover(p, (/** @type {string | null} */ url) => { cover = url; if (phase !== 'ready') render(); }),
    box, vfacts, render, start,
    playing: () => isPlaying,
    dispose: () => { video?.pause?.(); video = null; isPlaying = false; },
  });
  render();
  return f;
}

/** The frame of an item's video: one per open item; asked again on each redraw so it follows the item's latest state. */
function frameFor(/** @type {any} */ d, /** @type {any} */ u, /** @type {string} */ kind, /** @type {any} */ job) {
  for (const [k, g] of frames) if (k !== d.ref) { g.dispose(); frames.delete(k); }
  let f = frames.get(d.ref);
  if (!f) { f = makeFrame(d, u); frames.set(d.ref, f); }
  const was = `${f.kind}|${f.d.video?.media?.path}`;
  f.d = d;
  f.kind = kind;
  f.job = job;
  if (was !== `${kind}|${d.video?.media?.path}` && !f.playing()) f.render();
  const pic = E.posterOf(d, u);
  if (f.pic !== (pic?.path ?? null)) { f.pic = pic?.path ?? null; f.poster(pic); }
  return f;
}

// ---------- what state the sheet is in ----------

/** The background job that is making (or failed to make) an item's video, from the jobs the desk already read. */
export function jobOf(/** @type {any} */ d, /** @type {any} */ u) {
  const rows = [...(u.S.views?.today?.jobs?.rows ?? []), ...(u.S.views?.content?.claude_code?.rows ?? [])];
  return rows.find((/** @type {any} */ j) => (j.posts ?? []).includes(d.ref)) ?? null;
}
/** approval | handoff | making | failed | weak | other, from the item and its job. */
export function kindOf(/** @type {any} */ d, /** @type {any} */ job) {
  if (job?.state === 'failed' && d.stage === 'making') return 'failed';
  if (d.stage === 'making' && d.state === 'drafting' && !d.video?.media) return 'making';
  if (d.video?.draft === true || d.video?.pretest?.passed === false) return 'weak';
  return d.state === 'approval' ? 'approval' : d.state === 'handoff' ? 'handoff' : 'other';
}

const method = (/** @type {any} */ m) => (m === 'agent-panel' ? 'panel tác tử' : 'Micro Fish');
function stateLine(/** @type {any} */ d, /** @type {any} */ f, /** @type {any} */ u) {
  const { h, ic } = u;
  if (E.owns(d)) return E.stateLine(d, u);
  const now = Date.now();
  const st = M.itemState(d, now);
  const kind = f.kind;
  /** @type {[string, string, string, string]} */
  let [tone, icon, head, rest] = [st.tone === 'run' || st.tone === 'idle' ? '' : st.tone, st.icon, st.tag, ''];
  if (kind === 'making') [tone, icon, head, rest] = ['', 'clapper', 'Đang dựng', f.job?.maker === 'factory' ? 'ở xưởng' : 'Claude Code trên máy này'];
  else if (kind === 'failed') [tone, icon, head, rest] = ['err', 'x_circle', 'Dựng lỗi', `${f.job?.ended_at ? `lúc ${M.hm(f.job.ended_at)}, ` : ''}bài chưa có video`];
  else if (kind === 'weak') [tone, icon, head, rest] = ['wait', 'alert', 'Vẫn là nháp', 'câu mở đầu chưa qua vòng thử'];
  else if (kind === 'approval' && !f.problem && f.d.video?.media) [tone, icon, head, rest] = ['wait', 'hourglass', 'Chờ bạn duyệt', d.approval?.created_at ? `Đội gửi ${M.when(d.approval.created_at, now)}` : ''];
  if (kind === 'approval' && (f.problem === 'refused' || f.problem === 'missing' || !f.d.video?.media)) [tone, icon, head, rest] = ['wait', 'alert', 'Chưa duyệt được', f.problem === 'refused' ? 'Máy không mở được tệp video' : 'thiếu tệp video'];
  return h('div', { class: `mk-pvstate ${tone}`, role: 'status' }, ic(icon, 's14'), h('b', null, head), rest ? h('span', { class: 'muted' }, `· ${rest}`) : null);
}

// ---------- the post card and its facts ----------

const initials = (/** @type {any} */ s) => String(s ?? '').replace(/^@/, '').slice(0, 2).toUpperCase() || '·';
export function card(/** @type {any} */ u, /** @type {{who: string, via: string, text: string | null, len: number | null, max: number | null, copy: string | null, copyK: string, empty?: string, link?: string | null, pinned?: string | null, edit?: any}} */ c) {
  const { h, ic, btn, copyBtn } = u;
  const e = c.edit;
  const parts = c.text ? T.captionParts(c.text).map(p => (p.tag ? h('span', { class: 'tag' }, p.text) : p.text)) : [];
  // In the review window the caption is the owner's to change: Sửa (or a click on the words) puts the text field in its place.
  const cap = e?.editing ? e.area : c.text ? h('div', e ? { class: 'cap click', title: 'Bấm để sửa', onclick: e.onEdit } : { class: 'cap' }, ...parts) : h('div', { class: 'cap muted' }, c.empty ?? 'Chưa có nội dung.');
  return h('div', { class: e?.editing ? 'mk-post editing' : 'mk-post', 'data-k': 'pv:post' },
    h('div', { class: 'ph' }, h('span', { class: 'av' }, initials(c.who)), h('div', { class: 't' }, h('b', null, c.who || c.via), h('span', null, c.via)), e && !e.editing ? btn('Sửa', e.onEdit, { cls: 'link', icon: 'pen', iconCls: 's12', k: 'ed:edit' }) : null),
    cap,
    c.link ? h('div', { class: 'ln' }, ic(c.pinned?.startsWith('đã ghim') || c.pinned?.startsWith('sẽ ghim') ? 'pin' : 'link', 's14'), h('span', null, c.link), c.pinned ? h('span', { class: 'muted' }, ` · ${c.pinned}`) : null) : null,
    c.text || e?.editing ? h('div', { class: 'pf' }, e?.editing ? e.count : c.len !== null ? h('span', { class: 'num' }, `${M.num(c.len)}${c.max ? `/${M.num(c.max)}` : ''} ký tự`) : null, h('span', { class: 'sp' }), e?.editing ? null : copyBtn(c.copy ?? c.text, c.copyK === 'pv:copycap' ? 'Chép chú thích' : 'Chép bài', c.copyK, 'quiet')) : null);
}

function pretestFact(/** @type {any} */ d, /** @type {any} */ u) {
  const { h, ic } = u;
  const p = d.video?.pretest;
  if (!p) return null;
  const top = (p.hooks ?? d.video?.hooks ?? []).find((/** @type {any} */ x) => x.chosen);
  if (p.passed === false) return h('span', { class: 'warn' }, ic('alert', 's12'), h('span', null, `Chưa thử với ${method(p.method)}: vòng thử chưa tính.`));
  return h('span', null, ic('check_circle', 's12 ok'), h('span', null, top?.score != null ? [h('b', { class: 'num' }, `${top.score}%`), ` muốn xem tiếp${p.bar ? ` · cần ${p.bar}%` : ''} · ${method(p.method)}${p.n ? `, ${p.n} người` : ''}`] : `Đã qua vòng thử · ${method(p.method)}`));
}
function videoFacts(/** @type {any} */ d, /** @type {any} */ f, /** @type {any} */ u) {
  const { h, ic, link, kv } = u;
  const now = Date.now();
  const kind = f.kind;
  const st = M.itemState(d, now);
  const plan = (d.plan ?? [])[0];
  const when = kind === 'handoff' ? st.tag : kind === 'approval' ? 'Xếp sau khi bạn duyệt' : kind === 'making' || kind === 'failed' ? 'Xếp sau khi duyệt' : kind === 'weak' ? 'Chưa xếp: còn là nháp' : plan?.at ? M.when(plan.at, now) : st.tag || null;
  const ai = d.video?.ai_label === true ? h('span', null, ic('sparkle', 's12'), h('span', null, 'Nên gắn · bạn quyết, đội không tự bật')) : d.video?.ai_label === false ? 'Không' : null;
  const url = M.safeLink(d.video?.url);
  return kv([['Lịch đăng', E.when(d, u) ?? when], ['Nhạc', E.music(d, u)], ...E.facts(d, u), ['Thử trước', kind === 'making' || kind === 'failed' ? null : pretestFact(d, u)], ['Nhãn AI', kind === 'making' || kind === 'failed' ? null : ai], ['Đã đăng', url ? link('Mở video', url) : null]]);
}

/** Opening lines and what each scored, the team's bar drawn on every row; or, for a draft, why the round did not count. */
function hooksBlock(/** @type {any} */ d, /** @type {any} */ f, /** @type {any} */ u) {
  const { h, ic } = u;
  const p = d.video?.pretest;
  const hooks = p?.hooks ?? d.video?.hooks ?? [];
  if (!['approval', 'handoff', 'weak'].includes(f.kind) || (!hooks.length && !p?.caveat)) return null;
  if (f.kind === 'weak') {
    return h('details', { class: 'mk-disc', 'data-k': 'pv:hooks' }, h('summary', null, ic('right', 's12'), `Vòng thử gần nhất${p?.method ? ` · ${method(p.method)}` : ''}`),
      h('div', null, h('p', { class: 'muted mk-fine' }, p?.caveat || d.video?.reason || 'Đội chỉ tính vòng Micro Fish hoặc panel mô phỏng, nên video này vẫn là nháp.')));
  }
  const bar = Number.isFinite(p?.bar) ? p.bar : null;
  const meter = (/** @type {any} */ score) => {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'm');
    svg.setAttribute('viewBox', '0 0 100 10');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const rect = (/** @type {any} */ o) => { const r = document.createElementNS(SVG, 'rect'); for (const [k, v] of Object.entries(o)) r.setAttribute(k, String(v)); svg.appendChild(r); };
    rect({ class: 'bg', x: 0, y: 3, width: 100, height: 4 });
    if (Number.isFinite(score)) rect({ class: 'fill', x: 0, y: 3, width: Math.max(0, Math.min(100, score)), height: 4 });
    if (bar !== null) rect({ class: 'thr', x: bar, y: 0, width: 1, height: 10 });
    return svg;
  };
  return h('details', { class: 'mk-disc', 'data-k': 'pv:hooks' }, h('summary', null, ic('right', 's12'), `Kết quả thử câu mở đầu · ${hooks.length} câu`),
    h('div', null, h('ul', { class: 'mk-hooks' }, ...hooks.map((/** @type {any} */ x) =>
      h('li', { class: x.chosen ? 'on' : '' }, h('span', { class: 'id' }, x.id), h('span', { class: 'tx', title: x.text ?? '' }, `${x.chosen ? '✓ ' : ''}${x.text ?? ''}`),
        h('span', { class: 'sc' }, x.score != null ? `${x.score}%` : x.rank ? `#${x.rank}` : ''), meter(x.score))))));
}

// ---------- the sheet pieces app.js asks for ----------

/** The top of a video item's sheet: its state, the player beside the post card, the facts and the opening lines. */
export function videoTop(/** @type {any} */ d, /** @type {any} */ u) {
  const { h } = u;
  const job = jobOf(d, u);
  const kind = kindOf(d, job);
  const f = frameFor(d, u, kind, job);
  const v = d.video ?? {}, pictures = V.gallery(d, u);
  const caption = v.tiktok?.caption ?? d.posts?.[0]?.text ?? null;
  const waiting = kind === 'making' || kind === 'failed';
  const tt = E.owns(d) && String((d.plan ?? [])[0]?.channel ?? '').startsWith('tiktok');
  const post = card(u, { who: v.account ?? '', via: M.CH[String((d.plan ?? [])[0]?.channel ?? 'tiktok').split('-')[0]] ?? 'TikTok', text: waiting ? null : caption, len: caption ? [...caption].length : null, max: tt || !E.owns(d) ? T.CAPTION_LIMIT.tiktok : v.max ?? null, copy: caption, copyK: 'pv:copycap', empty: 'Chú thích có khi video xong.', link: tt ? v.link ?? null : null, pinned: tt && v.link ? E.pinNote(d) : null, edit: E.caption(d, u) });
  return [stateLine(d, f, u), E.heldNotice(d, u), E.refusedNotice(d, u),
    h('div', { class: 'mk-pv' }, h('div', { class: 'mk-pvmedia' }, ...(pictures ? [pictures] : [f.box, f.vfacts]), E.covers(d, u)), h('div', { class: 'mk-pvside' }, post, videoFacts(d, f, u))),
    E.ownPicker(d, u), hooksBlock(d, f, u)].filter(Boolean);
}
/** The reason a video cannot be previewed or approved, if any: 'missing', 'refused', 'big', 'down', or null. The foot and hand-off steps follow it. */
export const problemOf = (/** @type {any} */ d) => (frames.get(d.ref)?.problem ?? (d.video && !d.video.media && !d.video.pictures?.length && !d.video.remote && d.state !== 'drafting' ? 'missing' : null));

/**
 * Nguyên văn of an item's posts. Several channels stay side by side; one post is shown as the post card, with its state
 * and the time it goes out.
 */
export function postsBlock(/** @type {any} */ d, /** @type {any} */ u) {
  const { h, ic, cm, kv } = u;
  if (!d.posts.length) return null;
  if (d.posts.length === 1 && d.format === 'social') {
    const p = d.posts[0];
    const plan = (d.plan ?? []).find((/** @type {any} */ x) => x.channel === p.channel) ?? (d.plan ?? [])[0];
    const st = M.itemState(d, Date.now());
    const view = h('div', { class: 'mk-sec' },
      E.stateLine(d, u) ?? h('div', { class: `mk-pvstate ${st.tone === 'run' || st.tone === 'idle' ? '' : st.tone}`, role: 'status' }, ic(st.icon, 's14'), h('b', null, st.tag || 'Bài chữ')),
      E.heldNotice(d, u), E.refusedNotice(d, u),
      card(u, { who: plan?.account ?? '', via: M.CH[p.channel] ?? p.channel, text: p.text ?? null, len: p.len ?? null, max: p.max ?? null, copy: p.text ?? null, copyK: 'pv:copy', empty: 'Chưa đọc được nội dung.', link: p.link ?? null, edit: E.caption(d, u) }),
      p.note ? h('div', { class: 'cnt' }, p.note) : null,
      kv([['Lịch đăng', E.when(d, u) ?? (plan?.at ? M.when(plan.at, Date.now()) : null)]]));
    return view;
  }
  return h('div', { class: 'mk-sec' }, h('h3', null, ic('file', 's12'), d.posts.length > 1 ? 'Nguyên văn từng kênh' : 'Nguyên văn'),
    h('div', { class: d.posts.length > 1 ? 'mk-langs' : 'mk-langs one' }, ...d.posts.map((/** @type {any} */ p) => h('div', { class: 'mk-lang' },
      h('div', { class: 'lh' }, cm(p.channel), h('b', null, String(p.lang ?? '').toUpperCase()), M.CH[p.channel] ?? p.channel),
      h('div', { class: 'body' }, p.text ?? 'Chưa đọc được nội dung.'),
      p.note ? h('div', { class: 'cnt' }, p.note) : null,
      p.len !== null ? h('div', { class: 'cnt' }, `${M.num(p.len)}${p.max ? `/${M.num(p.max)}` : ''} ký tự`) : null))));
}

/** A row's cover: the video's own picture at 9:16 with its length; null for a row without one (the row keeps its icon tile). */
export function thumb(/** @type {any} */ it, /** @type {any} */ u) {
  if (it.format !== 'video' || !it.poster) return null;
  const { h, ic } = u;
  const el = h('span', { class: 'mk-thumb' }, ic('video', 's14'));
  u.media.cover(it.poster, (/** @type {string | null} */ url) => {
    if (!url) return;
    el.replaceChildren(...[h('img', { src: url, alt: '' }), it.duration_s ? h('span', { class: 'd' }, T.clock(it.duration_s)) : null].filter(Boolean));
  });
  return el;
}

// ---------- Gửi lại sửa ----------

/** Whether an item can be sent back for a fix from its sheet. */
const sendable = (/** @type {any} */ d) => (d.video ? !['posted', 'stopped', 'granted'].includes(d.state) : d.state === 'approval' || (d.format === 'social' && d.posts?.length === 1 && d.state === 'scheduled'));

function noteForm(/** @type {any} */ s, /** @type {any} */ d, /** @type {any} */ u) {
  const { h, ic, btn } = u;
  const pend = d.state === 'approval' && d.approval?.id;
  const who = 'đội';
  const b = s.form.back;
  const ta = h('textarea', { id: 'back-note', rows: '3', maxlength: String(NOTE_MAX), placeholder: 'Ví dụ: cắt 3 giây đầu, đổi câu mở đầu', 'data-k': 'back:note' });
  ta.value = b.text ?? '';
  ta.addEventListener('input', () => { b.text = ta.value; });
  const close = () => { s.form.back = null; s.form.editing = false; u.redraw(); };
  const send = btn(pend ? 'Gửi lại sửa…' : 'Gửi', () => {
    const note = String(ta.value ?? '').trim().slice(0, NOTE_MAX);
    if (!note) { u.toast('Ghi điều cần sửa trước đã.', 'err'); return; }
    if (pend) {
      u.soot.open(`soot://needs/approve/${d.approval.id}?decision=reject&note=${encodeURIComponent(note)}`);
      close();
      return;
    }
    u.ask({ text: `Sửa ${M.piece(d.title)}: ${note}`, data: { ref: d.ref, instruction: `Gửi lại ${who} sửa bài ${d.ref} (${d.title}): ${note}` } }, `Đã nhắn ${who} sửa bài này.`, { request_id: `back-${d.ref}-${Date.now() % 1e6}` }).then(close).catch(() => {});
  }, { cls: 'primary', icon: pend ? undefined : 'send', k: 'back:send' });
  return h('div', { class: 'mk-notefoot' },
    h('div', { class: 'mk-field' }, h('label', { for: 'back-note' }, 'Đội cần sửa gì?'), ta),
    h('div', { class: 'row2' }, h('span', { class: 'note' }, pend ? `Máy mở thẻ duyệt với ghi chú này; bạn bấm Gửi lại sửa ở đó để trả bài cho ${who}.` : `Gửi cho ${who}, kèm bài này.`),
      btn('Hủy', close, { cls: 'quiet', k: 'back:cancel' }), send));
}

/**
 * The sheet's foot with "Gửi lại sửa" in it. `foot` is what the sheet already has (note first, then its own buttons);
 * with the note open it is replaced by the note field. An item that cannot be sent back keeps its foot.
 */
export function footFor(/** @type {any} */ s, /** @type {any} */ d, /** @type {any[]} */ foot, /** @type {any} */ u) {
  const { h, btn } = u;
  const ed = E.foot(d, foot, u);
  if (ed.final) return ed.foot;
  foot = ed.foot;
  // A text post in its review window is edited in place, so the words have one way to change.
  if (!sendable(d) || (E.owns(d) && !d.video)) return foot.length ? foot : null;
  if (s.form.back?.open) return [noteForm(s, d, u)];
  const problem = problemOf(d);
  const open = () => {
    const place = T.rootWords(d.root);
    s.form.back = { open: true, text: problem === 'missing' ? `Không thấy tệp video trong ${place}, nhập lại giúp.` : problem === 'refused' ? `Máy không mở được tệp video (ngoài ${place}), nhập lại giúp.` : '' };
    s.form.editing = true;
    u.redraw();
    document.getElementById('back-note')?.focus();
  };
  const alone = !!problem || ['failed', 'weak'].includes(kindOf(d, jobOf(d, u)));
  const back = btn('Gửi lại sửa', open, { cls: alone ? 'primary' : '', k: 'pv:back' });
  const out = foot.filter(x => x !== null && x !== undefined && x !== false);
  if (!out.length) return [h('span', { class: 'note' }), back];
  if (d.video && d.state === 'approval') out[0] = h('span', { class: 'note' }, problem ? 'Đội nhập lại tệp, bài quay về Chờ duyệt.' : 'Duyệt trong thẻ duyệt, cùng các bài khác của bộ này.');
  out.splice(1, 0, back);
  // A video that cannot be read is not approved from here: the one way on is back to its maker.
  if (d.state === 'approval' && problem) return out.filter(x => x?.getAttribute?.('data-k') !== 'approve');
  return out;
}
