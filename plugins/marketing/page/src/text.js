// @ts-check
// Small pure helpers the desk's words and layout share: a title without
// markdown, how long something has waited, and which parts of the page would
// only repeat another. No DOM, no kit: the page tests run them in node.

const DAY = 86_400_000;
/** A list of hand-offs whose oldest has waited this many days reads as stale. */
export const STALE_DAYS = 7;

/**
 * A title as text: inline markdown dropped (`code`, **bold**, *em*, _em_, [label](url), images), whitespace collapsed.
 * Underscores inside a word (snake_case) stay.
 */
export function plainTitle(v) {
  if (typeof v !== 'string') return '';
  return v
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`+([^`]*)`+/g, '$1')
    .replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, '$2')
    .replace(/(^|[^\w*])\*(?=\S)([^*]+?)(?<=\S)\*(?![\w*])/g, '$1$2')
    .replace(/(^|[^\w])_(?=\S)([^_]+?)(?<=\S)_(?!\w)/g, '$1$2')
    .replace(/^#{1,6}\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Whole days from `v` to `now`, never negative; null when `v` is not a time. */
export function waitDays(v, now) {
  const ms = typeof v === 'number' ? v : typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isFinite(ms) ? Math.max(0, Math.floor((now - ms) / DAY)) : null;
}

/**
 * A hand-off line (videos or posts the founder carries out) whose oldest has waited STALE_DAYS or more:
 * {days, n}; null when it is fresh or not a hand-off.
 */
export function staleHandoff(b, now) {
  if (!/^handoff(_social|_community)?$/.test(b?.kind ?? '')) return null;
  const days = waitDays(b.meta_args?.at ?? b.at, now);
  return days !== null && days >= STALE_DAYS ? { days, n: b.count ?? 1 } : null;
}

/**
 * Whether the header's status line says something the page does not already show below it: a signed-out
 * channel is the first row of Vì sao bài chưa lên on Hôm nay; a pause is the notice on every tab but Thư viện.
 */
export function statusShown(code, tab) {
  if (code === 'signed_out' || code === 'x_returns') return tab !== 'today';
  if (code === 'paused') return tab === 'library';
  return true;
}

/** The KPI tiles count things: before the first product or item, when each would only say "Chưa có", they are hidden. */
export function showTiles(summary) {
  if (!summary) return true;
  if (['setup', 'empty'].includes(summary.status?.code)) return false;
  const tiles = Array.isArray(summary.tiles) ? summary.tiles : [];
  return tiles.some(t => !((t.value === null || t.value === undefined) && t.why === 'no_posts_yet'));
}

// ---------- video and job words (the preview, the job rows, where the data lives) ----------

/** Minutes as the desk says them: "Vừa bắt đầu", "14 phút", "2 giờ", "2 giờ 14 phút". */
export function elapsed(min) {
  if (!Number.isFinite(min) || min < 0) return '';
  const m = Math.round(min);
  if (m < 1) return 'Vừa bắt đầu';
  const hours = Math.floor(m / 60), rest = m % 60;
  return hours ? `${hours} giờ${rest ? ` ${rest} phút` : ''}` : `${m} phút`;
}
/** A file size the way Finder says it: "165 MB", "1,4 GB" (decimal comma, base 1000). */
export function bytes(n) {
  if (!Number.isFinite(n) || n < 0) return '';
  const unit = (v, u) => `${(v >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toString().replace('.', ',')} ${u}`;
  if (n >= 1e9) return unit(n / 1e9, 'GB');
  if (n >= 1e6) return unit(n / 1e6, 'MB');
  return unit(Math.max(1, n / 1e3), 'KB');
}
/** A play time: 143 -> "2:23". */
export const clock = (s) => (Number.isFinite(s) && s >= 0 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');
/** A length in words: 143 -> "2 phút 23 giây". */
export function span(s) {
  if (!Number.isFinite(s) || s <= 0) return '';
  const m = Math.floor(s / 60), r = Math.round(s % 60);
  return m ? `${m} phút${r ? ` ${r} giây` : ''}` : `${r} giây`;
}
/**
 * Where the team's marketing folder is, in words. The team folder names the team from the data (`root.team`), a chosen
 * folder names its own folder (`root.label`): no name is written in code.
 */
export function rootWords(root) {
  const team = typeof root?.team === 'string' && root.team ? root.team.charAt(0).toUpperCase() + root.team.slice(1) : '';
  return root?.kind === 'chosen' ? `thư mục${root.label ? ` ${root.label}` : ''} bạn chọn` : `thư mục dữ liệu của đội${team ? ` ${team}` : ''}`;
}
/** The caption's hashtags, split out so a card can set them bold: [{text, tag}]. */
export function captionParts(caption) {
  const out = [];
  let at = 0;
  for (const m of String(caption ?? '').matchAll(/#[\p{L}\p{N}_]+/gu)) {
    if (m.index > at) out.push({ text: caption.slice(at, m.index), tag: false });
    out.push({ text: m[0], tag: true });
    at = m.index + m[0].length;
  }
  if (at < String(caption ?? '').length) out.push({ text: caption.slice(at), tag: false });
  return out;
}
/** A platform's caption limit when the desk is not told one (a fact of the platform, not of the team). */
export const CAPTION_LIMIT = { tiktok: 2200 };
