// @ts-check
// The review window of a scheduled post, as words and states: when it can still be changed (until `lock_at`, which the
// plugin sets `lock_min` before the slot), what the owner's draft changed, and what the Poster did with it once it went
// out. Pure: no DOM, no kit, so the page tests run it in node. The server owns every decision (the lock, the guard,
// the slots); the page only says them and keeps the owner's draft until Lưu.
import * as M from './model.js';
import * as T from './text.js';

const MIN = 60_000;
/** The desk's defaults, the same numbers the plugin uses when the owner set none. */
export const WINDOW = { lead_h: 12, lock_min: 15 };
/** What the owner may set: lead 0–72 hours, lock 5–120 minutes. */
export const WINDOW_LIMITS = { lead_h: [0, 72], lock_min: [5, 120] };
export const MUSIC = [
  { id: 'auto', label: 'Soot chọn', hint: 'Máy đăng chọn một bài đang thịnh hành hợp video, để nhỏ dưới lời thoại.' },
  { id: 'original', label: 'Nhạc gốc', hint: 'Giữ nguyên âm thanh của video.' },
  { id: 'track', label: 'Bài cụ thể', hint: 'Không tìm thấy bài này thì máy đăng giữ nhạc gốc và ghi lại.' },
];
/** The longest track name the owner may type (the plugin's own limit). */
export const TRACK_MAX = 80;

const ms = (/** @type {any} */ v) => (typeof v === 'string' ? Date.parse(v) : typeof v === 'number' ? v : NaN);
const isTikTok = (/** @type {any} */ d) => String((d.plan ?? [])[0]?.channel ?? d.channels?.[0] ?? '').startsWith('tiktok');

/**
 * Where a post is in its window: `open` (editable until lock_at), `locked` (frozen, the Poster takes it next),
 * `publishing`, `posted`, `held` (the guard or a channel stopped it; editable again with a new time), or `none` (not a
 * scheduled post, or a plugin without the window). `left` is whole minutes to the lock while open.
 * @param {any} d an item row or an item view
 * @param {number} now
 */
export function phaseOf(d, now) {
  const r = d?.review;
  if (!r) return { phase: 'none' };
  const plan = (d.plan ?? [])[0] ?? {};
  if (d.state === 'posted' || plan.state === 'posted') return { phase: 'posted', r };
  if (plan.state === 'publishing') return { phase: 'publishing', r };
  if (d.state === 'held' && r.refusal) return { phase: 'held', r };
  if (d.state !== 'scheduled') return { phase: 'none' };
  const lock = ms(r.lock_at);
  if (!Number.isFinite(lock)) return { phase: 'none' };
  // The server's word wins over this clock: a post it locked (the Poster took it early) is locked here too.
  return now < lock && r.state !== 'locked' ? { phase: 'open', r, left: Math.max(0, Math.ceil((lock - now) / MIN)) } : { phase: 'locked', r };
}

/** The post's slot: the queue time the server names (the post this sheet edits), else the plan row's. A held post has no slot, only the time it was stopped. */
export const slotOf = (/** @type {any} */ d) => d?.review?.slot_at ?? (d?.plan ?? [])[0]?.at ?? null;

/** "đến 19:45", "đến 19:45 mai", "đến 07:45 16/12": the lock as the desk says it. */
const until = (/** @type {any} */ v, /** @type {number} */ now) => {
  const d = M.dayDiff(v, now);
  return `đến ${M.hm(v)}${d === 0 ? '' : ` ${M.day(v, now)}`}`;
};

/**
 * The quiet line a row (Sắp lên, Lịch hôm nay) shows: {text, icon, tone}; null when the post has no window.
 * @param {any} it
 * @param {number} now
 */
export function rowLock(it, now) {
  const x = phaseOf(it, now);
  if (x.phase === 'open') return { text: `Còn sửa được ${until(x.r.lock_at, now)}${x.left <= 60 ? ` · còn ${x.left} phút` : ''}`, icon: 'pen', tone: x.left <= 60 ? 'wait' : 'idle' };
  if (x.phase === 'locked') return { text: 'Đã khóa · Soot sắp đăng', icon: 'lock', tone: 'idle' };
  if (x.phase === 'held') return { text: 'Máy đăng chặn · sửa rồi chọn giờ mới', icon: 'alert', tone: 'err' };
  return null;
}
/** The short form for a Lịch hôm nay row, where the time is already the row's first column. */
export function tlLock(it, now) {
  const x = phaseOf(it, now);
  if (x.phase === 'open') return [`sửa được ${until(x.r.lock_at, now)}`, x.left <= 60 ? 'wait' : 'idle', 'pen', ''];
  if (x.phase === 'locked') return ['đã khóa, Soot sắp đăng', 'idle', 'lock', ''];
  return null;
}

/**
 * The sheet's state line for a post in its window: {tone, icon, head, rest}; null for `none` (preview.js keeps its own).
 * @param {any} d
 * @param {number} now
 */
export function stateWords(d, now) {
  const x = phaseOf(d, now);
  const plan = (d.plan ?? [])[0] ?? {};
  const at = slotOf(d);
  const about = plan.about ? 'khoảng ' : '';
  const mine = x.r?.edited?.at ? ` · bạn sửa lúc ${M.hm(x.r.edited.at)}` : '';
  switch (x.phase) {
    case 'open': return { tone: x.left <= 60 ? 'wait' : '', icon: 'cal', head: `Lên ${about}${M.when(at, now)}`, rest: `còn sửa được ${until(x.r.lock_at, now)}${x.left <= 60 ? ` (còn ${x.left} phút)` : ''}${mine}` };
    case 'locked': return { tone: '', icon: 'lock', head: 'Đã khóa', rest: `Soot sắp đăng lúc ${M.hm(at)}${mine}` };
    case 'publishing': return { tone: '', icon: 'send', head: 'Đang đăng', rest: plan.account ?? '' };
    case 'held': return { tone: 'err', icon: 'alert', head: 'Chưa đăng', rest: at ? `bị chặn lúc ${M.hm(at)}` : 'bị chặn' };
    case 'posted': return { tone: 'ok', icon: 'check_circle', head: `Đã lên ${M.when(plan.at ?? d.at, now)}`, rest: [M.CH[String(plan.channel).split('-')[0]] ?? '', plan.account ?? ''].filter(Boolean).join(' ') };
  }
  return null;
}

// ---------- the owner's draft ----------

/** The post the sheet edits: {text, max, link, channel, kind}. A video's caption, or the item's one social post. */
export function postOf(d) {
  const ch = String((d.plan ?? [])[0]?.channel ?? d.posts?.[0]?.channel ?? '');
  if (d.video) return { kind: 'video', channel: ch, text: d.video.tiktok?.caption ?? d.posts?.[0]?.text ?? '', max: d.video.max ?? (isTikTok(d) ? T.CAPTION_LIMIT.tiktok : null), link: d.video.link ?? null, tiktok: isTikTok(d) };
  const p = d.posts?.[0] ?? {};
  return { kind: 'text', channel: p.channel ?? ch, text: p.text ?? '', max: p.max ?? null, link: p.link ?? null, tiktok: false };
}
/** A fresh draft: what is saved now. */
export function draftOf(d) {
  const p = postOf(d);
  return { text: p.text, cover: d.video?.cover?.path ?? null, music: { mode: d.video?.music?.mode ?? 'auto', track: d.video?.music?.track ?? '' }, at: null, editing: false, picking: false, timing: false, error: null };
}
/** Which parts of the draft differ from what is saved: ['text', 'cover', 'music', 'at']. */
export function changes(draft, d) {
  if (!draft) return [];
  const saved = draftOf(d);
  const out = [];
  if (draft.text !== saved.text) out.push('text');
  if (d.video && draft.cover !== saved.cover) out.push('cover');
  if (d.video && isTikTok(d) && (draft.music.mode !== saved.music.mode || (draft.music.mode === 'track' && draft.music.track.trim() !== saved.music.track))) out.push('music');
  if (draft.at) out.push('at');
  return out;
}
/** The page_action `edit` fields for a draft: only what changed, with the revision the owner saw. */
export function editFields(draft, d) {
  const c = changes(draft, d);
  return {
    // A video item's own revision is the library's: the post's goes with its ref (`review.post`, `review.revision`).
    ref: d.ref, ...(d.review?.post && d.review.post !== d.ref ? { post: d.review.post } : {}), revision: d.review?.revision ?? d.revision ?? null,
    ...(c.includes('text') ? { text: draft.text } : {}),
    ...(c.includes('cover') ? { cover: { root: 'MARKETING_ROOT', path: draft.cover } } : {}),
    ...(c.includes('music') ? { music: draft.music.mode === 'track' ? { mode: 'track', track: draft.music.track.trim() } : { mode: draft.music.mode } } : {}),
    ...(c.includes('at') ? { at: draft.at } : {}),
  };
}

/**
 * What the draft's text would break before it is sent: {len, max, over, link} — `over` the characters past the
 * channel's limit, `link` true when a TikTok caption carries a link (not clickable there; the link goes in the pinned
 * comment). The guard on the server decides the rest (prices, personal data, duplicates).
 */
export function textCheck(text, post) {
  const len = [...String(text ?? '')].length;
  const max = post.max ?? null;
  return { len, max, over: max ? Math.max(0, len - max) : 0, link: post.tiktok && /https?:\/\/|www\.|\.com\b|\.vn\b/i.test(String(text ?? '')) };
}
/** A time the owner may pick: at least lock_min + 1 minute from now. Returns the earliest allowed moment. */
export const earliest = (/** @type {any} */ d, /** @type {number} */ now) => now + ((d.review?.lock_min ?? WINDOW.lock_min) + 1) * MIN;

// ---------- after it went out ----------

/** The Poster's choice of sound, as the desk says it; null before it went out. */
export function musicResult(v) {
  const r = v?.result;
  // A report may carry only some fields (the pin, the cover): say nothing about the sound it did not report.
  if (!r || (!r.mode && !r.track && !r.wanted && r.found === undefined)) return null;
  if (r.found === false && r.mode !== 'original') return r.wanted ? `Nhạc gốc · không thấy “${r.wanted}” trên TikTok` : 'Nhạc gốc · không thấy bài đã chọn trên TikTok';
  if (!r.track) return r.mode === 'original' ? 'Nhạc gốc · bạn chọn' : 'Nhạc gốc · máy đăng không thấy bài nào hợp';
  return `“${r.track}”${r.artist ? ` – ${r.artist}` : ''} · ${r.mode === 'auto' ? 'máy đăng chọn' : 'bạn chọn'}`;
}
/** Where the link went on TikTok: in the pinned comment, or a comment TikTok would not pin. */
export function linkResult(v) {
  const c = v?.result?.link_comment;
  if (!c) return null;
  return c === 'pinned' ? 'đã ghim ở bình luận' : c === 'comment' ? 'ở bình luận đầu, TikTok không cho ghim' : 'không đăng được bình luận';
}

// ---------- refusals the edit can meet ----------

const ERR = {
  locked: 'Đã quá giờ khóa nên chưa lưu. Soot đăng bản trước đó.',
  guard_refused: 'Máy đăng sẽ chặn bản này nên chưa lưu.',
  bad_time: 'Giờ này chưa được.',
  cover_refused: 'Không dùng được ảnh này.',
  conflict: 'Bài vừa đổi ở nơi khác. Tải lại để xem bản mới; chữ bạn sửa vẫn còn ở đây.',
};
/** The words for a refused edit, the desk's general words otherwise. */
export const errorWords = (/** @type {any} */ e) => ERR[e?.code] ?? M.errorText(e);

/** A window the owner typed, checked: {ok, value, problem}. */
export function windowInput(lead, lock) {
  const a = Number.parseInt(String(lead), 10), b = Number.parseInt(String(lock), 10);
  const [la, lb] = WINDOW_LIMITS.lead_h, [ka, kb] = WINDOW_LIMITS.lock_min;
  if (!(a >= la && a <= lb)) return { ok: false, field: 'lead', problem: `Xếp lịch sớm ${la}–${lb} tiếng.` };
  if (!(b >= ka && b <= kb)) return { ok: false, field: 'lock', problem: `Khóa trước ${ka}–${kb} phút.` };
  if (a * 60 && a * 60 <= b) return { ok: false, field: 'lead', problem: 'Mốc xếp lịch phải sớm hơn giờ khóa.' };
  return { ok: true, value: { lead_h: a, lock_min: b } };
}
