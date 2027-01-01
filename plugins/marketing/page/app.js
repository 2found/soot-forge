// Built from src/ by tests/build.mjs; do not edit.
'use strict';
(() => {
// ---- src/icons.js ----
const __icons = (() => {
// Lucide icon shapes (ISC), as data: the page builds each SVG with createElementNS,
// never from an HTML string. icon(name, cls) returns an aria-hidden <svg class="i">.

/** @type {Record<string, string>} */
const PATHS = {
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  message: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  flask: '<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>',
  rocket: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
  trend: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  sparkle: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
  megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  hourglass: '<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
  x_circle: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
  check_circle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  radio: '<path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" x2="3" y1="12" y2="12"/>',
  pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  video: '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  ext: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  cal: '<path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h5"/><path d="M17.5 17.5 16 16.3V14"/><circle cx="16" cy="16" r="6"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  pen: '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>',
  stop: '<path d="M10 15V9"/><path d="M14 15V9"/><path d="M7.714 2h8.572L22 7.714v8.572L16.286 22H7.714L2 16.286V7.714z"/>',
  table: '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
  radar: '<path d="M19.07 4.93A10 10 0 0 0 6.99 3.34"/><path d="M4 6h.01"/><path d="M2.29 9.62A10 10 0 1 0 21.31 8.35"/><path d="M16.24 7.76A6 6 0 1 0 8.23 16.67"/><path d="M12 18h.01"/><path d="M17.99 11.66A6 6 0 0 1 15.77 16.67"/><circle cx="12" cy="12" r="2"/><path d="m13.41 10.59 5.66-5.66"/>',
  clapper: '<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  server: '<rect width="20" height="8" x="2" y="2" rx="2" ry="2"/><rect width="20" height="8" x="2" y="14" rx="2" ry="2"/><line x1="6" x2="6.01" y1="6" y2="6"/><line x1="6" x2="6.01" y1="18" y2="18"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  volume: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/>',
  mute: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
  cc: '<rect width="18" height="14" x="3" y="5" rx="2" ry="2"/><path d="M7 15h4M15 15h2M7 11h2M13 11h4"/>',
  expand: '<path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/><path d="M9 21H3v-6"/>',
  file_x: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m14.5 12.5-5 5"/><path d="m9.5 12.5 5 5"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  key: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  image_plus: '<path d="M16 5h6"/><path d="M19 2v6"/><path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/><circle cx="9" cy="9" r="2"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
};

const SVG = 'http://www.w3.org/2000/svg';
const SHAPE = /<(path|circle|rect|line|polyline|polygon)\b([^>]*)\/>/g;
const ATTR = /([a-z][a-z0-9-]*)="([^"]*)"/g;

/** The shapes of one icon: [[tag, {attr: value}]]. Unknown names have none. @param {string} name */
function shapes(name) {
  const out = [];
  for (const m of (PATHS[name] ?? '').matchAll(SHAPE)) out.push([m[1], Object.fromEntries([...m[2].matchAll(ATTR)].map(a => [a[1], a[2]]))]);
  return out;
}
const ICONS = Object.keys(PATHS);

/** @param {string} name @param {string} [cls] */
function icon(name, cls) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', cls ? `i ${cls}` : 'i');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const [tag, attrs] of shapes(name)) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    svg.appendChild(node);
  }
  return svg;
}
return { shapes, ICONS, icon };
})();

// ---- src/text.js ----
const __text = (() => {
// Small pure helpers the desk's words and layout share: a title without
// markdown, how long something has waited, and which parts of the page would
// only repeat another. No DOM, no kit: the page tests run them in node.

const DAY = 86_400_000;
/** A list of hand-offs whose oldest has waited this many days reads as stale. */
const STALE_DAYS = 7;

/**
 * A title as text: inline markdown dropped (`code`, **bold**, *em*, _em_, [label](url), images), whitespace collapsed.
 * Underscores inside a word (snake_case) stay.
 */
function plainTitle(v) {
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
function waitDays(v, now) {
  const ms = typeof v === 'number' ? v : typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isFinite(ms) ? Math.max(0, Math.floor((now - ms) / DAY)) : null;
}

/**
 * A hand-off line (videos or posts the founder carries out) whose oldest has waited STALE_DAYS or more:
 * {days, n}; null when it is fresh or not a hand-off.
 */
function staleHandoff(b, now) {
  if (!/^handoff(_social|_community)?$/.test(b?.kind ?? '')) return null;
  const days = waitDays(b.meta_args?.at ?? b.at, now);
  return days !== null && days >= STALE_DAYS ? { days, n: b.count ?? 1 } : null;
}

/**
 * Whether the header's status line says something the page does not already show below it: a signed-out
 * channel is the first row of Vì sao bài chưa lên on Hôm nay; a pause is the notice on every tab but Thư viện.
 */
function statusShown(code, tab) {
  if (code === 'signed_out' || code === 'x_returns') return tab !== 'today';
  if (code === 'paused') return tab === 'library';
  return true;
}

/** The KPI tiles count things: before the first item, when each would only say "Chưa có", they are hidden. */
function showTiles(summary) {
  if (!summary) return true;
  if (['setup', 'empty'].includes(summary.status?.code)) return false;
  const tiles = Array.isArray(summary.tiles) ? summary.tiles : [];
  return tiles.some(t => !((t.value === null || t.value === undefined) && t.why === 'no_posts_yet'));
}

// ---------- video and job words (the preview, the job rows, where the data lives) ----------

/** Minutes as the desk says them: "Vừa bắt đầu", "14 phút", "2 giờ", "2 giờ 14 phút". */
function elapsed(min) {
  if (!Number.isFinite(min) || min < 0) return '';
  const m = Math.round(min);
  if (m < 1) return 'Vừa bắt đầu';
  const hours = Math.floor(m / 60), rest = m % 60;
  return hours ? `${hours} giờ${rest ? ` ${rest} phút` : ''}` : `${m} phút`;
}
/** A file size the way Finder says it: "165 MB", "1,4 GB" (decimal comma, base 1000). */
function bytes(n) {
  if (!Number.isFinite(n) || n < 0) return '';
  const unit = (v, u) => `${(v >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toString().replace('.', ',')} ${u}`;
  if (n >= 1e9) return unit(n / 1e9, 'GB');
  if (n >= 1e6) return unit(n / 1e6, 'MB');
  return unit(Math.max(1, n / 1e3), 'KB');
}
/** A play time: 143 -> "2:23". */
const clock = (s) => (Number.isFinite(s) && s >= 0 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');
/** A length in words: 143 -> "2 phút 23 giây". */
function span(s) {
  if (!Number.isFinite(s) || s <= 0) return '';
  const m = Math.floor(s / 60), r = Math.round(s % 60);
  return m ? `${m} phút${r ? ` ${r} giây` : ''}` : `${r} giây`;
}
/**
 * Where the team's marketing folder is, in words. The team folder names the team from the data (`root.team`), a chosen
 * folder names its own folder (`root.label`): no name is written in code.
 */
function rootWords(root) {
  const team = typeof root?.team === 'string' && root.team ? root.team.charAt(0).toUpperCase() + root.team.slice(1) : '';
  return root?.kind === 'chosen' ? `thư mục${root.label ? ` ${root.label}` : ''} bạn chọn` : `thư mục dữ liệu của đội${team ? ` ${team}` : ''}`;
}
/** The caption's hashtags, split out so a card can set them bold: [{text, tag}]. */
function captionParts(caption) {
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
const CAPTION_LIMIT = { tiktok: 2200 };
return { STALE_DAYS, plainTitle, waitDays, staleHandoff, statusShown, showTiles, elapsed, bytes, clock, span, rootWords, captionParts, CAPTION_LIMIT };
})();

// ---- src/model.js ----
const __model = (() => {
// The desk's words and the bodies it sends. Pure: no DOM, no kit, so the page
// tests run it in node. page_view answers with codes and arguments only
// (tools/lib/desk.mjs); every sentence the founder reads is made here, in
// Vietnamese. A number the desk could not read is null and reads "—" (or
// "Chưa đo được" on a tile), never 0.
const { plainTitle, waitDays, STALE_DAYS } = __text;

const TZ = 'Asia/Ho_Chi_Minh';
// Reddit is no longer a column of its own: it is one target of Cộng đồng (with Hacker News, dev.to).
const CHANNELS = ['blog', 'x', 'facebook', 'tiktok', 'community', 'newsletter'];
const CH = { blog: 'Blog', x: 'X', facebook: 'Facebook', tiktok: 'TikTok', community: 'Cộng đồng', newsletter: 'Bản tin', reddit: 'Reddit' };
const CHM = { blog: 'B', x: 'X', facebook: 'f', tiktok: 'T', community: 'C', newsletter: '@', reddit: 'R' };
/** Where a community post goes. */
function targetText(t) {
  if (!t) return 'Cộng đồng';
  if (t.kind === 'reddit') return t.sub ? `r/${t.sub}` : 'Reddit';
  if (t.kind === 'hn') return 'Hacker News';
  if (t.kind === 'devto') return 'dev.to';
  return t.name || 'Nơi khác';
}
/** The page where the founder submits a community post (https only), or null. */
function submitUrl(t) {
  if (t?.kind === 'reddit' && /^[A-Za-z0-9_]{2,21}$/.test(t.sub ?? '')) return `https://www.reddit.com/r/${t.sub}/submit`;
  if (t?.kind === 'hn') return 'https://news.ycombinator.com/submit';
  if (t?.kind === 'devto') return 'https://dev.to/new';
  return null;
}
const STAGES = [
  { id: 'idea', label: 'Ý tưởng', icon: 'bulb' },
  { id: 'making', label: 'Đang làm', icon: 'pen' },
  { id: 'approval', label: 'Chờ duyệt', icon: 'hourglass' },
  { id: 'scheduled', label: 'Sắp lên', icon: 'cal' },
  { id: 'live', label: 'Đã lên', icon: 'check_circle' },
];
const TABS = [
  { id: 'today', label: 'Hôm nay', icon: 'activity' },
  { id: 'content', label: 'Nội dung', icon: 'layers' },
  { id: 'videos', label: 'Video', icon: 'video' },
  { id: 'campaigns', label: 'Chiến dịch', icon: 'megaphone' },
  { id: 'channels', label: 'Kênh đăng', icon: 'radio' },
  { id: 'library', label: 'Thư viện', icon: 'folder' },
  { id: 'numbers', label: 'Số liệu', icon: 'chart' },
];
const FORMAT = { blog: 'Bài blog', social: 'Bài mạng xã hội', video: 'Tập video', community: 'Bài cộng đồng', newsletter: 'Bản tin', launch: 'Gói ra mắt' };
// Plain words (glossary, spec §G): the founder reads the team, never internal role names (one general Soot does the work).
const WHO = { writer: 'Đội', editor: 'Đội', poster: 'Máy đăng', builder: 'Đội', producer: 'Đội', desk: 'Marketing', founder: 'Bạn' };
/** Who made an item, in words: a Soot by any other id is the team. */
const whoText = (/** @type {string | null | undefined} */ by) => (by ? WHO[by] ?? 'Đội' : null);
/** A piece as the person names it in an ask: its title, never its ref or an address. */
const piece = (/** @type {string | null | undefined} */ title, noun = 'bài') => {
  const t = plainTitle(title).replace(/https?:\/\/\S+/g, '').trim();
  return t ? `${noun} “${t}”` : `${noun} này`;
};
const LANG = { vi: 'Tiếng Việt', en: 'English' };
const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;
const ITEM_REF = /^MK-[0-9A-Z]{6}$/;
const HOUR = 3_600_000;

// ---------- time and numbers ----------
const FMT = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** The local (Việt Nam) parts of a moment, or null. @param {string | number | null | undefined} v */
function local(v) {
  const ms = typeof v === 'number' ? v : typeof v === 'string' ? Date.parse(v) : NaN;
  if (!Number.isFinite(ms)) return null;
  /** @type {Record<string, string>} */
  const p = {};
  for (const x of FMT.formatToParts(new Date(ms))) p[x.type] = x.value;
  return { y: +p.year, m: +p.month, d: +p.day, hm: `${p.hour === '24' ? '00' : p.hour}:${p.minute}`, dm: `${p.day}/${p.month}`, ms };
}
const dayNo = (/** @type {{y:number,m:number,d:number}} */ p) => Date.UTC(p.y, p.m - 1, p.d) / 86_400_000;
/** Whole local days from `v` to now: 0 today, 1 yesterday, -1 tomorrow. */
function dayDiff(v, now) {
  const a = local(v), b = local(now);
  return a && b ? dayNo(b) - dayNo(a) : null;
}
/** "09:00 hôm nay", "21:30 hôm qua", "07:00 mai", "09:00 24/11"; "" without a time. */
function when(v, now) {
  const p = local(v);
  if (!p) return '';
  const d = dayDiff(v, now);
  return d === 0 ? `${p.hm} hôm nay` : d === 1 ? `${p.hm} hôm qua` : d === -1 ? `${p.hm} mai` : `${p.hm} ${p.dm}`;
}
/** "hôm nay", "hôm qua", "mai" or "24/11". */
function day(v, now) {
  const p = local(v);
  if (!p) return '';
  const d = dayDiff(v, now);
  return d === 0 ? 'hôm nay' : d === 1 ? 'hôm qua' : d === -1 ? 'mai' : p.dm;
}
const hm = (v) => local(v)?.hm ?? '';
const hoursSince = (v, now) => (local(v) ? Math.max(0, Math.floor((now - Date.parse(v)) / HOUR)) : null);
/** vi-VN thousands with a dot; null (not read) is "—", a read zero stays "0". */
function num(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
/** "23/11 – 29/11" of a numbers view's week. */
function weekLabel(week) {
  const a = local(week?.from), b = local(week?.to);
  return a && b ? `${a.dm} – ${b.dm}` : '';
}

// ---------- requests ----------

/** A request id from getRandomValues (an opaque-origin frame may lack randomUUID). */
function requestId(prefix = 'mk', random = globalThis.crypto) {
  const b = random.getRandomValues(new Uint8Array(12));
  return `${prefix}-${Array.from(b, x => x.toString(16).padStart(2, '0')).join('')}`;
}
const APPROVAL_KEYS = ['id', 'state', 'ref', 'created_at', 'decided_at', 'expires_at', 'reason'];
/** The team_waits query's answer as the count page_view takes: its total, clamped; null when it could not be read. */
function cardCount(out) {
  const n = out?.total;
  return Number.isInteger(n) && n >= 0 ? Math.min(n, 10000) : null;
}
/** The approvals query's answer, cut to what page_view takes back: rows that name an item, at most 100. */
function compactApprovals(out) {
  const list = Array.isArray(out?.approvals) ? out.approvals : [];
  return list.filter(a => a && typeof a.id === 'string' && typeof a.ref === 'string' && a.ref).slice(0, 100).map(a => {
    /** @type {Record<string, any>} */
    const row = {};
    for (const k of APPROVAL_KEYS) if (a[k] !== undefined) row[k] = k === 'reason' && typeof a[k] === 'string' ? a[k].slice(0, 500) : a[k];
    return row;
  });
}
const VIEW_KEYS = ['stage', 'cursor', 'ref', 'key', 'node', 'week', 'live', 'with_summary', 'cards', 'with_path'];
/** A page_view body: the view, its own keys when set, and the approvals when they were read. */
function viewBody(view, opts = {}, approvals = null) {
  /** @type {Record<string, any>} */
  const body = { view };
  for (const k of VIEW_KEYS) if (opts[k] !== undefined && opts[k] !== null && opts[k] !== '') body[k] = opts[k];
  if (Array.isArray(approvals)) body.approvals = approvals;
  return body;
}
/**
 * Hôm nay and the header as the app kept them from the last read, or null. That read carried the approvals and the card
 * count of its moment (`load`), so it is looked up with the ones kept beside it; an answer to another question is not this desk.
 * @param {(name: string, input?: object) => any} cached `soot.cached`
 */
function keptDesk(cached) {
  const asked = cached('approvals');
  const approvals = asked ? compactApprovals(asked) : null, cards = cardCount(cached('team_waits'));
  const kept = cached('view', { args: viewBody('today', { cards: cards ?? undefined, with_summary: true }, approvals) });
  if (!kept?.summary || kept.error) return null;
  const { summary, ...view } = kept;
  return { view, summary, approvals, cards };
}
/** A page_action body: the op, its fields (undefined dropped) and the request id the receipt is kept under. */
function actionBody(op, fields, rid) {
  /** @type {Record<string, any>} */
  const body = { op };
  for (const [k, v] of Object.entries(fields ?? {})) if (v !== undefined) body[k] = v;
  body.request_id = rid;
  return body;
}
/** One stable key per intent: a retry after an unknown outcome sends the same request id. */
const intentKey = (op, fields) => JSON.stringify([op, fields ?? {}]);

/** A tool answer: its error is thrown with its code. */
function output(out) {
  if (out && typeof out === 'object' && out.error && typeof out.error === 'object') {
    const e = /** @type {Error & {code?: string}} */ (new Error(String(out.error.message ?? '')));
    e.code = String(out.error.code ?? 'failed');
    throw e;
  }
  return out;
}
/** An outcome the page cannot know: the same request id is sent again, never a new one. */
const unknownOutcome = (e) => ['timeout', 'result_unknown', 'request_in_flight', 'no_response'].includes(e?.code);
const ERRORS = {
  invalid_request: 'Yêu cầu chưa đúng. Tải lại màn hình rồi thử lại.',
  not_found: 'Không còn thấy mục này. Có thể nó vừa đổi; tải lại để xem bản mới.',
  conflict: 'Mục này vừa đổi ở nơi khác. Tải lại để xem bản mới.',
  bad_url: 'Link chưa đúng dạng.',
  needs_credential: 'Marketing còn thiếu một khoá. Mở Kho khóa để nhập.',
  credential_missing: 'Marketing còn thiếu một khoá. Mở Kho khóa để nhập.',
  hub_refused: 'Máy chủ đăng bài không nhận thay đổi này.',
  hub_unreachable: 'Máy chủ đăng bài không trả lời. Thử lại sau ít phút.',
  hub_timeout: 'Máy chủ đăng bài không trả lời kịp. Thử lại sau ít phút.',
  hub_rate_limited: 'Máy chủ đăng bài đang hết lượt đọc trong phút này. Chờ một phút rồi thử lại.',
  hub_unauthorized: 'Máy chủ đăng bài từ chối khoá của đội.',
  folder_refused: 'Không ghi được vào thư mục site. Kiểm lại thư mục ở Bắt đầu marketing.',
  no_root: 'Chưa chọn thư mục marketing. Chọn ở Kho khóa rồi thử lại.',
  path_refused: 'Thư mục marketing không cho ghi vào đường dẫn này.',
  approval_required: 'Việc này cần bạn duyệt trong Cần bạn.',
  rate_limited: 'Bấm hơi nhanh. Chờ vài giây rồi thử lại.',
  busy: 'Đội đang bận. Thử lại sau vài giây.',
  owner_unavailable: 'Đội đang không nhận việc. Thử lại sau.',
  not_authorized: 'Bạn không có quyền làm việc này.',
  unsupported: 'Soot trên máy này chưa hỗ trợ việc này. Cập nhật Soot rồi thử lại.',
  no_host: 'Màn hình này chỉ chạy trong app Soot.',
  timeout: 'Máy chưa trả lời. Bấm lại để hỏi kết quả; việc không làm hai lần.',
  result_unknown: 'Chưa biết việc đã xong chưa. Bấm lại để hỏi; việc không làm hai lần.',
  request_in_flight: 'Việc này đang chạy. Chờ một chút rồi bấm lại.',
  input_too_large: 'Nội dung quá dài.',
  gesture_required: 'Màn hình chỉ gửi được khi bạn bấm nút trên đó. Bấm lại nút.',
  tool_refused: 'Đội chưa nhận việc này. Thử lại sau ít phút.',
  ask_failed: 'Đội chưa nhận được tin. Thử lại sau ít phút.',
  profile_in_use: 'Hồ sơ này đang dùng cho một tài khoản TikTok khác. Mỗi tài khoản một hồ sơ.',
  browser_profile_unknown: 'Máy không còn hồ sơ trình duyệt này. Tải lại rồi chọn hồ sơ khác.',
  profiles_unread: 'Marketing chưa được cấp quyền đọc hồ sơ trình duyệt.',
  handle_invalid: 'Tên tài khoản chỉ gồm chữ, số, dấu chấm và gạch dưới, 2–24 ký tự.',
  account_exists: 'Đội đã có tài khoản TikTok này.',
};
/** What a failed call says to the founder. */
const errorText = (e) => ERRORS[e?.code] ?? 'Chưa làm được. Thử lại sau ít phút.';

// ---------- links the page checks before it sends ----------

const URLS = {
  x: /^https:\/\/(x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/status\/\d{5,25}(\?.*)?$/,
  facebook: /^https:\/\/(www\.|m\.)?facebook\.com\/\S+$/,
  tiktok: /^https:\/\/(www\.)?tiktok\.com\/@[A-Za-z0-9._]{1,30}\/(video|photo)\/\d{5,25}(\?.*)?$/,
  reddit: /^https:\/\/(www\.|old\.)?reddit\.com\/r\/[A-Za-z0-9_]{2,21}\/comments\/[a-z0-9]{4,12}(\/\S*)?$/,
  hn: /^https:\/\/news\.ycombinator\.com\/item\?id=\d{4,12}$/,
  devto: /^https:\/\/dev\.to\/[A-Za-z0-9_-]{1,40}\/[a-z0-9-]{3,200}$/,
  other: /^https:\/\/[^\s/]+\.[^\s]{2,}$/,
  blog: /^https:\/\/[^\s/]+\.[^\s]{2,}$/,
};
const validUrl = (channel, url) => !!URLS[channel]?.test(String(url ?? '').trim());
const URL_HINT = {
  x: 'Link có dạng https://x.com/<tài khoản>/status/<số>.',
  facebook: 'Bấm vào giờ đăng của bài trên Facebook, rồi chép địa chỉ facebook.com của nó.',
  tiktok: 'Link có dạng https://www.tiktok.com/@<kênh>/video/<số>.',
  reddit: 'Link bài trên Reddit, có dạng https://www.reddit.com/r/<nhóm>/comments/….',
  hn: 'Link có dạng https://news.ycombinator.com/item?id=<số>.',
  devto: 'Link bài trên dev.to.',
  other: 'Link bài đã đăng, bắt đầu bằng https://.',
  blog: 'Link bài trên trang của bạn, khi trang đã lên.',
};
/** The link rule of a community post: its target's kind. */
const communityKind = (t) => (['reddit', 'hn', 'devto'].includes(t?.kind) ? t.kind : 'other');
/** A profile page to look for a post on, from an account like "@acme". */
function profileUrl(channel, account) {
  const handle = /^@?([A-Za-z0-9_]{1,15})$/.exec(String(account ?? ''))?.[1];
  if (channel === 'x' && handle) return `https://x.com/${handle}`;
  return null;
}
/** Only https links reach soot.open from data. */
const safeLink = (v) => (typeof v === 'string' && /^https:\/\/[^\s/]+\.[^\s]*$/.test(v) && v.length <= 2048 ? v : null);

// ---------- headline ----------

/** The one line under the title: what matters now. */
function statusText(status, ctx) {
  const a = status?.args ?? {};
  const now = ctx.now;
  const next = (n) => (n?.at ? ` Bài kế tiếp ${n.about ? 'khoảng ' : ''}${when(n.at, now)} trên ${CH[n.channel] ?? n.channel}.` : '');
  switch (status?.code) {
    case 'hub_busy': return { tone: 'wait', icon: 'clock', text: 'Máy chủ đăng bài đang hết lượt đọc trong phút này. Chờ một phút rồi tải lại; bài trên máy vẫn đủ.' };
    case 'hub_down': return { tone: 'err', icon: 'x_circle', text: 'Không đọc được máy chủ đăng bài. Bài trên đó chưa hiện; bài trên máy vẫn đủ.' };
    case 'x_returns': return { tone: 'err', icon: 'x_circle', text: `${a.account ?? 'Tài khoản'} đã đăng xuất: ${a.n} bài về nháp ${when(a.time, now) || 'sớm'} nếu chưa đăng nhập lại.` };
    case 'signed_out': return { tone: 'err', icon: 'x_circle', text: `${a.account ?? CH[a.channel] ?? 'Một kênh'} đã đăng xuất. Bài lên kênh này đang đứng.` };
    case 'paused': return { tone: 'warn', icon: 'pause', text: `Bạn đang tạm dừng mọi lượt đăng${a.since ? ` từ ${when(a.since, now)}` : ''}. Bài đã duyệt nằm chờ.` };
    case 'setup': return { tone: '', icon: 'activity', text: 'Đội chưa biết bạn làm gì.' };
    case 'empty': return { tone: '', icon: 'activity', text: 'Chưa có bài nào. Tạo bài đầu tiên, xong thì nó nằm ở đây chờ bạn duyệt.' };
    case 'approvals': return { tone: 'warn', icon: 'hourglass', text: `${a.n} bài chờ bạn duyệt${a.asks ? `, ${a.asks} câu hỏi chờ bạn trả lời` : ''}${a.cards ? `, ${a.cards} việc của đội chờ bạn trong Cần bạn` : ''}${a.replies ? `, ${a.replies} bình luận cần bạn trả lời` : ''}.${a.posted_today ? ` Hôm nay đã lên ${a.posted_today} bài.` : ''}${next(a.next)}` };
    case 'waits': {
      const bits = [a.asks ? `${a.asks} câu hỏi chờ bạn trả lời` : null, a.handoffs ? `${a.handoffs} bài chờ bạn đăng hoặc gửi` : null, a.other ? `${a.other} bài đang đứng cần bạn xem` : null, a.replies ? `${a.replies} bình luận cần bạn trả lời` : null, a.cards ? `${a.cards} việc của đội chờ bạn trong Cần bạn` : null].filter(Boolean);
      return { tone: 'warn', icon: 'hourglass', text: `Đang chờ bạn: ${bits.join(', ')}.${a.posted_today ? ` Hôm nay đã lên ${a.posted_today} bài.` : ''}${next(a.next)}` };
    }
    case 'replies': return { tone: 'warn', icon: 'message', text: `${a.n} bình luận cần bạn trả lời.${next(a.next)}` };
    case 'healthy': return { tone: 'ok', icon: 'check_circle', text: `${a.n ? `Hôm nay đã lên ${a.n} bài.` : 'Không có gì giữ bài lại.'}${next(a.next)}` };
  }
  return { tone: '', icon: 'activity', text: '' };
}

// ---------- tiles ----------

const TILE = {
  published: { label: 'Đã lên, 7 ngày', icon: 'check_circle', tab: 'content', stage: 'live' },
  approval: { label: 'Chờ duyệt', icon: 'hourglass', tab: 'content', stage: 'approval' },
  scheduled: { label: 'Sắp lên', icon: 'cal', tab: 'content', stage: 'scheduled' },
  channels: { label: 'Kênh cần sửa', icon: 'radio', tab: 'channels', stage: null },
  reads: { label: 'Lượt đọc, 7 ngày', icon: 'chart', tab: 'numbers', stage: null },
};
const BLIND = {
  hub: ['Không lấy được', 'Chưa đọc được máy chủ đăng bài'],
  approvals_unread: ['Chưa đọc được', 'Máy chưa cho đọc thẻ duyệt'],
  search_console_not_connected: ['Chưa đo được', 'Chưa nối Search Console'],
  no_posts_yet: ['Chưa có', 'Chưa có bài nào lên'],
  // Hubless is a way of working: no máy đăng posts by itself, so no channel can stall.
  hubless: ['Không có', 'Chưa có máy đăng'],
};
/** A tile's words. A null value is blind: it says why, never 0. */
function tileText(tile, ctx) {
  const base = TILE[tile.id] ?? { label: tile.id, icon: 'info', tab: 'today', stage: null };
  if (tile.value === null || tile.value === undefined) {
    const [value, sub] = BLIND[tile.why] ?? ['Chưa đo được', 'Chưa có nguồn số'];
    return { ...base, value, sub, tone: 'blind' };
  }
  const a = tile.sub_args ?? {};
  const tone = tile.tone === 'err' ? 'err' : tile.tone === 'wait' ? 'warn' : '';
  let sub = '';
  switch (tile.sub_code) {
    // The tile counts bài (items), as the Đã lên stage does; the line under it says how many lượt đăng they made.
    case 'published_posts': sub = a.posts ? `${num(a.posts)} lượt đăng trên ${a.channels} kênh` : 'Chưa có lượt đăng nào'; break;
    case 'oldest_wait': sub = `Lâu nhất ${a.hours} giờ`; break;
    case 'next': sub = ctx.hubless && a.handoff ? 'Bạn tự đăng' : a.at ? `Kế tiếp lúc ${when(a.at, ctx.now).replace(/ hôm nay$/, '')}` : a.handoff ? 'Bạn tự đăng' : tile.value ? 'Chờ máy đăng hoặc chờ bạn' : 'Chưa có lịch'; break;
    case 'first_fix': sub = `${CH[a.channel] ?? a.channel} ${a.state === 'signed_out' ? 'đăng xuất' : 'tạm dừng'}`; break;
    case 'not_connected': sub = `Chưa nối ${(a.channels ?? []).map(c => CH[c] ?? c).join(', ')}`; break;
    case 'search_clicks': sub = 'Lượt bấm từ Google'; break;
    // P2: before Search Console, the desk's own UTM links still count clicks; say which number it is.
    case 'link_clicks': sub = 'Lượt bấm vào link Marketing gắn mã; chưa có số Google'; break;
    case 'none': sub = { approval: 'Không có bài chờ', channels: 'Kênh đã nối đều chạy' }[tile.id] ?? ''; break;
  }
  return { ...base, value: num(tile.value), sub, tone };
}

// ---------- blockers ----------

const BK_ICON = { returns_to_draft: 'x_circle', signed_out: 'login', paused: 'pause', approval: 'hourglass', approval_late: 'alert', uncertain: 'help', changed: 'pen', missed: 'clock', handoff: 'video', handoff_community: 'users', handoff_newsletter: 'mail', handoff_newsletter_exported: 'mail', handoff_social: 'send', ask: 'message' };
const DO = { fix_channel: 'Sửa kênh', resume: 'Bật lại', read_approve: 'Đọc và duyệt', check_channel: 'Kiểm tra', open_item: 'Xem bài', post_by_hand: 'Đăng tay', send_newsletter: 'Gửi bản tin', answer: 'Xem câu hỏi' };
/** One "Vì sao bài chưa lên" line: what holds and the one button that fixes it. */
function blockerText(b, ctx) {
  const a = b.title_args ?? {}, m = b.meta_args ?? {}, now = ctx.now;
  const ch = CH[a.channel] ?? a.channel ?? '';
  const t = a.title ? `: ${plainTitle(a.title)}` : '';
  const titles = {
    returns: `${a.n} bài ${ch} về nháp ${when(a.time, now) || 'sớm'} nếu chưa đăng nhập lại`,
    signed_out: `${a.account ?? ch} trên ${ch} đã đăng xuất`,
    paused_all: 'Bạn đang tạm dừng mọi lượt đăng',
    approve: `${b.kind === 'approval_late' ? 'Duyệt gấp' : 'Chờ bạn duyệt'}${t}`,
    uncertain: `Chưa rõ bài ${ch} đã lên chưa${t}`,
    held_changed: `Bài đổi sau khi duyệt, chưa lên ${ch}${t}`,
    held_missed: `Lỡ giờ đăng ${ch}${t}`,
    held_failed: `Đăng ${ch} không được${t}`,
    held_returned_to_draft: `Bài ${ch} về nháp, cần duyệt lại${t}`,
    held_no_bundle: `Bài ${ch} chưa có bản duyệt${t}`,
    held_blog_not_live: `Bài ${ch} chờ blog lên trước${t}`,
    handoff: `${a.n} video chờ bạn đăng TikTok`,
    handoff_community: `${a.n} bài cộng đồng chờ bạn đăng${a.target ? ` lên ${a.target}` : ''}`,
    handoff_newsletter: `Bản tin chờ bạn gửi${t}`,
    handoff_newsletter_exported: `Bản tin đã xuất ra file, chờ bạn gửi${t}`,
    handoff_social: `${a.n} bài ${ch} chờ bạn đăng tay`,
    ask: `Chờ bạn trả lời${t}`,
  };
  const waited = () => {
    const bits = [m.hours ? `Chờ ${m.hours} giờ` : 'Vừa gửi duyệt'];
    if (m.first_at) bits.push(`lên sớm nhất ${when(m.first_at, now)}`);
    if (m.expires_at) bits.push(`thẻ duyệt hết hạn ${when(m.expires_at, now)}`);
    return bits.join(', ');
  };
  const metas = {
    signed_out_since: `${a.account ?? 'Tài khoản'} đăng xuất${m.since ? ` từ ${when(m.since, now)}` : ''}. Máy đăng không tự đăng nhập.`,
    paused_since: `Từ ${when(m.since, now) || 'trước đó'}. Bài đã duyệt nằm chờ.`,
    waiting: waited(),
    uncertain_since: `Máy đăng dừng giữa chừng ${when(m.at, now)}. Soot không tự đăng lại.`,
    slot: b.kind === 'missed' ? `Lẽ ra lên ${when(m.at, now)}. Không đăng trễ.` : m.at ? `Giờ đăng ${when(m.at, now)}` : '',
    asked: [a.question, m.at ? `Hỏi ${when(m.at, now)}` : null].filter(Boolean).join(' · '),
    oldest: `${b.kind === 'handoff' ? 'Video' : 'Bài'} cũ nhất ${waitDays(m.at, now) ? `đã chờ ${waitDays(m.at, now)} ngày, ` : ''}từ ${when(m.at, now)}${m.title ? `: ${plainTitle(m.title)}` : ''}`,
    approved: m.at ? `Duyệt ${when(m.at, now)}` : 'Đã duyệt',
  };
  const tone = b.tone === 'err' || b.kind === 'approval_late' ? 'err' : b.tone === 'wait' ? 'wait' : '';
  return { title: titles[b.title_code] ?? (plainTitle(a.title) || b.kind), meta: metas[b.meta_code] ?? '', label: DO[b.do?.label_code] ?? 'Xem', icon: BK_ICON[b.kind] ?? 'info', tone };
}

// ---------- items ----------

/** The small tag at the end of an item row, and the square icon at its start. */
function itemState(row, now) {
  const about = (row.plan ?? []).some(p => p.about && p.state === 'scheduled');
  switch (row.state) {
    case 'approval': {
      const h = hoursSince(row.waiting_since, now) ?? 0;
      return { tag: h < 1 ? 'Chờ duyệt' : `Chờ ${h} giờ`, tone: h >= 24 ? 'err' : 'wait', icon: 'hourglass' };
    }
    case 'granted': return { tag: 'Đã duyệt, đội đang xếp lịch', tone: 'run', icon: 'check_circle' };
    case 'held': return { tag: HELD[row.note] ?? 'Đang đứng', tone: 'wait', icon: 'hourglass' };
    case 'uncertain': return { tag: 'Chưa rõ đã lên chưa', tone: 'wait', icon: 'help' };
    case 'handoff': return row.format === 'newsletter' ? { tag: 'Chờ bạn gửi', tone: 'idle', icon: 'mail' } : { tag: waitDays(row.waiting_since, now) ? `Bạn đăng tay · chờ ${waitDays(row.waiting_since, now)} ngày` : 'Bạn đăng tay', tone: (waitDays(row.waiting_since, now) ?? 0) >= STALE_DAYS ? 'wait' : 'idle', icon: row.format === 'video' ? 'video' : row.format === 'community' ? 'users' : 'send' };
    case 'exported': return { tag: 'Đã xuất, chờ bạn gửi', tone: 'idle', icon: 'mail' };
    case 'sending': return { tag: 'Đội đang gửi', tone: 'run', icon: 'send' };
    case 'written': return { tag: row.at ? `Đã ghi vào site ${day(row.at, now)}` : 'Đã ghi vào site', tone: 'ok', icon: 'check_circle' };
    case 'scheduled': return { tag: row.at ? `${about ? 'Khoảng ' : ''}${when(row.at, now)}` : 'Chờ máy đăng nhận', tone: 'idle', icon: 'cal' };
    case 'asked': return { tag: 'Đã giao', tone: 'run', icon: 'activity' };
    case 'waiting': return { tag: 'Chờ bạn trả lời', tone: 'wait', icon: 'message' };
    case 'no_channel': return { tag: 'Chưa có kênh', tone: 'wait', icon: 'alert' };
    case 'revising': return { tag: 'Đội đang sửa', tone: 'run', icon: 'pen' };
    case 'stopped': return { tag: 'Bạn đã dừng', tone: 'idle', icon: 'stop' };
    case 'posted': return { tag: row.format === 'newsletter' ? (row.at ? `Đã gửi ${day(row.at, now)}` : 'Đã gửi') : row.at ? `Đã lên ${day(row.at, now)}` : 'Đã lên', tone: 'ok', icon: 'check_circle' };
    case 'idea': return { tag: '', tone: 'idle', icon: 'bulb' };
    case 'drafting': return row.note === 'approval_expired' ? { tag: 'Thẻ duyệt hết hạn', tone: 'wait', icon: 'pen' } : { tag: 'Nháp', tone: 'idle', icon: 'pen' };
  }
  return { tag: '', tone: 'idle', icon: 'file' };
}
const HELD = { missed: 'Lỡ giờ', changed: 'Đổi sau khi duyệt', returned_to_draft: 'Về nháp', failed: 'Đăng không được', signed_out: 'Đứng: đăng xuất', paused: 'Bạn tạm dừng', no_bundle: 'Chưa có bản duyệt', blog_not_live: 'Chờ blog lên' };
/** The second line of an item row. */
function itemSub(row, ctx) {
  if (row.format === 'video') return [row.series ? `Series ${row.series}` : 'Video', row.channel_dir].filter(Boolean).join(' · ');
  if (row.state === 'revising' && row.note) return `Ghi chú của bạn: ${row.note}`;
  if (row.state === 'waiting' && row.note) return `Đội hỏi: ${row.note}`;
  if (row.state === 'asked') return `Đã giao${row.waiting_since ? ` ${when(row.waiting_since, ctx.now)}` : ''}${row.by ? ` · ${whoText(row.by)}` : ''}`;
  if (row.state === 'no_channel') return 'Chưa có kênh nào để đăng bài này';
  const bits = [FORMAT[row.format] ?? row.format];
  if (row.format === 'community' && row.target) bits[0] = `${bits[0]} · ${targetText(row.target)}`;
  if (row.format === 'newsletter' && row.subscribers !== undefined) bits.push(row.subscribers === null ? 'chưa có danh sách người nhận' : `${num(row.subscribers)} người nhận`);
  if (row.files === false) bits.push('chưa có tệp');
  if (row.by) bits.push(whoText(row.by));
  return bits.join(' · ');
}

/** A plan row ("Lên ở đâu, lúc nào"): where, when and its tag. */
function planText(p, ctx, itemStateCode) {
  const now = ctx.now, ch = CH[p.channel] ?? p.channel;
  const at = (s) => (p.at ? `${s} ${p.about ? 'khoảng ' : ''}${when(p.at, now)}` : '');
  switch (p.state) {
    case 'after_approval':
      if (itemStateCode === 'granted') return { line: 'Bạn đã duyệt; đội đang xếp giờ lên', tag: 'Đã duyệt', tone: 'run' };
      if (itemStateCode !== 'approval') return { line: 'Chưa gửi duyệt', tag: 'Nháp', tone: 'idle' };
      // With no hub nothing posts itself: the founder posts by hand and pastes the link.
      if (p.via === 'hand') return { line: 'Duyệt xong thì bạn đăng tay rồi dán link', tag: 'Chờ duyệt', tone: 'wait' };
      if (p.via === 'folder') return { line: 'Duyệt xong thì đội ghi bài vào thư mục site', tag: 'Chờ duyệt', tone: 'wait' };
      if (p.via === 'send') return { line: 'Duyệt xong thì bạn bấm gửi', tag: 'Chờ duyệt', tone: 'wait' };
      if (p.via === 'export') return { line: 'Duyệt xong thì bạn xuất ra file rồi gửi bằng công cụ của bạn', tag: 'Chờ duyệt', tone: 'wait' };
      return { line: 'Lên theo nhịp sau khi bạn duyệt', tag: 'Chờ duyệt', tone: 'wait' };
    case 'scheduled': return p.reason === 'paused' ? { line: 'Bạn đang tạm dừng kênh này', tag: 'Tạm dừng', tone: 'wait' } : { line: p.waiting === 'poster' ? 'Chờ máy đăng nhận bài' : at('Lên') || 'Đã duyệt, chờ giờ đăng', tag: 'Đã lên lịch', tone: 'idle' };
    case 'publishing': return { line: 'Đang đăng', tag: 'Đang đăng', tone: 'run' };
    case 'posted': return { line: at('Đã lên') || 'Đã lên', tag: 'Đã lên', tone: 'ok' };
    case 'uncertain': return { line: `Máy đăng dừng giữa chừng${p.at ? ` ${when(p.at, now)}` : ''}`, tag: 'Chưa rõ', tone: 'wait' };
    case 'stopped': return { line: 'Bạn đã dừng, bài không lên', tag: 'Đã dừng', tone: 'idle' };
    case 'sending': return { line: 'Đội gửi khi bạn duyệt lần gửi trong Cần bạn', tag: 'Chờ duyệt lần gửi', tone: 'wait' };
    case 'exported': return { line: 'Đã xuất ra file; bạn gửi bằng công cụ của bạn', tag: 'Đã xuất', tone: 'idle' };
    case 'handoff': return { line: p.channel === 'tiktok' ? 'TikTok do bạn đăng tay' : p.channel === 'newsletter' ? 'Bạn bấm gửi hoặc xuất ra file' : p.channel === 'community' ? 'Bạn đăng rồi dán link' : 'Bạn đăng tay rồi dán link', tag: p.channel === 'newsletter' ? 'Chờ bạn gửi' : p.channel === 'community' ? 'Bạn đăng' : 'Bạn đăng tay', tone: 'idle' };
    case 'written': return { line: at('Đã ghi vào thư mục site') || 'Đã ghi vào thư mục site', tag: 'Đã ghi', tone: 'ok' };
    case 'no_account': return { line: p.channel === 'blog' ? 'Chưa có blog, bài này không lên' : `Chưa có tài khoản ${ch}, bài này không lên`, tag: 'Bỏ qua', tone: 'wait' };
    case 'channel_not_connected': return { line: `Có tài khoản ${p.account ?? ''} nhưng chưa nối, bài này không lên`, tag: 'Bỏ qua', tone: 'wait' };
    case 'held': {
      const why = {
        missed: `Lỡ giờ ${when(p.at, now)}; không đăng trễ`,
        changed: 'Bài đổi sau khi duyệt; duyệt lại bản mới thì lên',
        returned_to_draft: 'Về nháp; cần duyệt lại',
        failed: 'Đăng không được',
        signed_out: `Tài khoản đăng xuất${p.returns_at ? `; về nháp ${when(p.returns_at, now)}` : ''}`,
        paused: 'Bạn đang tạm dừng kênh này',
        no_bundle: 'Chưa có bản duyệt',
        blog_not_live: 'Chờ bài blog lên trước',
      }[p.reason];
      return { line: why ?? 'Đang đứng', tag: 'Đang đứng', tone: 'wait' };
    }
  }
  return { line: '', tag: '', tone: 'idle' };
}

// ---------- channels ----------

/** A channel's cell: tone, state line and detail line. */
function cellText(c) {
  const acc = c.account ?? '';
  switch (c.state) {
    case 'ok': return { tone: 'ok', l1: 'Đang chạy', l2: [acc, c.posted_7d === null || c.posted_7d === undefined ? null : `${c.posted_7d} lượt đăng, 7 ngày`].filter(Boolean).join(' · ') };
    case 'folder': return { tone: c.dir_ok === false ? 'err' : 'ok', l1: c.dir_ok === false ? 'Không ghi được' : 'Ghi vào thư mục', l2: c.dir_ok === false ? 'Thư mục site nằm ngoài thư mục marketing' : [c.dir, c.dir_ok === 'new' ? 'tạo khi ghi bài đầu' : null, c.posted_7d ? `${c.posted_7d} bài, 7 ngày` : null].filter(Boolean).join(' · ') };
    case 'by_hand': return { tone: '', l1: 'Bạn đăng', l2: c.channel === 'community' ? (c.targets ?? []).map(t => t.label ?? targetText(t)).join(', ') : [acc, c.waiting ? `${c.waiting} bài chờ` : null].filter(Boolean).join(' · ') };
    case 'email': return { tone: 'ok', l1: 'Gửi qua email', l2: c.subscribers === null || c.subscribers === undefined ? 'Chưa có danh sách' : `${num(c.subscribers)} người nhận` };
    case 'export': return { tone: '', l1: 'Xuất ra file', l2: c.subscribers === null || c.subscribers === undefined ? 'Chưa có danh sách' : `${num(c.subscribers)} người nhận` };
    case 'no_list': return { tone: 'wait', l1: 'Chưa có danh sách', l2: 'Dán danh sách người nhận' };
    case 'paused': return { tone: 'wait', l1: 'Bạn tạm dừng', l2: [acc, c.waiting ? `${c.waiting} bài chờ` : null].filter(Boolean).join(' · ') };
    case 'signed_out': return { tone: 'err', l1: 'Đã đăng xuất', l2: [acc, `${c.waiting ?? 0} bài đứng`].filter(Boolean).join(' · ') };
    case 'not_connected': return { tone: 'none', l1: 'Có tài khoản, chưa nối', l2: acc };
    case 'no_account': return { tone: c.drafts ? 'wait' : 'none', l1: 'Chưa có tài khoản', l2: c.drafts ? `${c.drafts} nháp chờ` : '' };
    case 'manual': return { tone: '', l1: 'Bạn đăng tay', l2: c.channel === 'tiktok' ? (c.waiting ? `${c.waiting} video chờ đăng` : acc) : [acc, c.waiting ? `${c.waiting} bài chờ` : null].filter(Boolean).join(' · ') };
    case 'unknown': return c.why === 'hubless' ? { tone: '', l1: 'Bạn đăng tay', l2: '' } : { tone: 'none', l1: 'Không lấy được', l2: 'Chưa đọc được máy chủ đăng bài' };
    case 'off': return { tone: 'none', l1: c.why === 'no_blog' ? 'Chưa có blog' : 'Không dùng', l2: '' };
  }
  return { tone: 'none', l1: '—', l2: '' };
}
/**
 * A profile's sign-in, from the app's own state (`sign_in` of a cell or an account line): "Đã đăng nhập · 09:00 hôm nay",
 * "Đã đăng xuất · …", "Chưa đăng nhập", or "—" with why it cannot be told (the plugin is not granted to read it: `grant`
 * is the link that grants it). Null without a profile.
 */
function signInText(si, now) {
  if (!si) return null;
  const at = si.at ? when(si.at, now) : '';
  if (si.state === 'signed_in') return { text: at ? `Đã đăng nhập · ${at}` : 'Đã đăng nhập', tone: 'ok' };
  if (si.state === 'signed_out') return { text: at ? `Đã đăng xuất · ${at}` : 'Đã đăng xuất', tone: 'err' };
  if (si.state === 'never') return { text: 'Chưa đăng nhập', tone: 'wait' };
  const why = si.why === 'no_grant' ? 'Marketing chưa được cấp quyền đọc hồ sơ trình duyệt.'
    : si.why === 'browser_profile_unknown' ? 'Máy này không có hồ sơ trình duyệt này.' : 'Chưa đọc được trạng thái từ máy.';
  return { text: '—', tone: 'idle', why, grant: si.why === 'no_grant' ? si.grant ?? null : null };
}
/**
 * T3: one browser profile in an account's picker, from the channel view's `profiles.list`. `label` is the option's
 * words (its name, then who may open it, or the account it already posts for); `taken` is that other account (the
 * option is disabled: one profile signs in one account).
 */
function profileChoice(p, channel) {
  const taken = p.bound && p.bound.channel !== channel ? p.bound.account ?? 'một tài khoản khác' : null;
  const grant = p.granted === 'team' ? 'đã cấp cho đội' : p.granted === 'soot' ? `đã cấp cho ${num(p.allowed ?? 1)} Soot` : 'chưa cấp cho Soot nào';
  return { label: `${p.name} · ${taken ? `đang dùng cho ${taken}` : grant}`, taken };
}
/** What choosing profile `p` means, under the picker: its TikTok sign-in, then whether a Soot can open it at all. */
function profileHint(p, now) {
  if (!p) return 'Mỗi tài khoản một hồ sơ. Máy đăng mở hồ sơ này để đăng video.';
  const si = signInText({ state: p.sign_in?.state ?? null, at: p.sign_in?.at ?? null }, now);
  const signIn = p.sign_in?.state === 'signed_in' ? `TikTok: ${si.text.toLowerCase()}.` : 'TikTok chưa đăng nhập trên hồ sơ này: tài khoản tạm dừng tới khi bạn đăng nhập.';
  return p.granted === 'none' ? `${signIn} Chưa Soot nào mở được hồ sơ này: cấp trong Kho khóa.` : signIn;
}
/** A TikTok handle as the person types it (with or without @), or null when it is not one. */
function tiktokHandle(v) {
  const h = String(v ?? '').trim().replace(/^@/, '');
  return /^[A-Za-z0-9._]{2,24}$/.test(h) ? h : null;
}
/** The toast after a binding (set_limits {browser_profile}) or an added account (add_account). */
function bindToast(out, name) {
  if (!out) return '';
  const b = out.binding ?? out;
  const use = out.usage?.set && !out.usage.set.ok ? ' Kho khóa chưa ghi được dòng Dùng cho.' : '';
  if (out.op === 'add_account') {
    if (out.signed_in_as) return `Đã thêm ${out.account}. Hồ sơ đang đăng nhập TikTok bằng ${out.signed_in_as}: đăng nhập ${out.account} trên hồ sơ này để tài khoản chạy.${use}`;
    return `Đã thêm ${out.account}. ${out.paused ? `Đăng nhập TikTok trên hồ sơ${name ? ` ${name}` : ''} để tài khoản chạy.` : 'Hồ sơ đã đăng nhập TikTok, tài khoản chạy ngay.'}${use}`;
  }
  if (out.profile === null) return 'Đã bỏ hồ sơ khỏi tài khoản. Máy đăng không đăng cho tài khoản này tới khi bạn chọn hồ sơ.';
  if (b.unchanged) return `Tài khoản vẫn dùng hồ sơ ${name ?? 'này'}.${use}`;
  if (b.signed_in_as) return `Đã đổi hồ sơ. Hồ sơ đang đăng nhập TikTok bằng ${b.signed_in_as}: đăng nhập đúng tài khoản rồi bật lại.${use}`;
  return `Đã đổi sang hồ sơ ${name ?? 'mới'}. ${b.resumed ? 'Hồ sơ đã đăng nhập TikTok, tài khoản chạy lại.' : b.paused && b.paused_reason === 'signed_out' ? 'Đăng nhập TikTok trên hồ sơ này để tài khoản chạy.' : 'Lượt đăng tới dùng hồ sơ này.'}${use}`;
}
/** One account line of a TikTok cell: its state and the one thing to do about it. */
function accountText(a) {
  if (a.state === 'ok') return { label: 'Đang chạy', tone: 'ok', action: { id: 'pause', label: 'Tạm dừng' } };
  if (a.state === 'signed_out') return { label: 'Đã đăng xuất', tone: 'err', action: { id: 'sign_in', label: 'Đăng nhập' } };
  return { label: a.paused_reason === 'signed_in' ? 'Đã đăng nhập, chờ bật lại' : 'Bạn tạm dừng', tone: 'wait', action: { id: 'resume', label: 'Bật lại' } };
}
/** What a channel sheet says first about its state. */
function cellWhat(c) {
  const ch = CH[c.channel] ?? c.channel;
  switch (c.state) {
    case 'ok': return c.via === 'browser' ? 'Máy đăng bài trên Mac này đăng qua trình duyệt, theo nhịp bên dưới.' : c.channel === 'blog' ? 'Máy chủ đăng bài đưa bài blog đã duyệt lên theo nhịp bên dưới.' : 'Máy chủ đăng bài đăng thẳng bài đã duyệt theo nhịp bên dưới.';
    case 'folder': return c.dir_ok === false ? `Thư mục site không ghi được. Sửa ở Bắt đầu marketing rồi bài duyệt xong mới ghi vào được.` : `Duyệt xong, đội ghi bài blog thành file Markdown vào thư mục site. Bạn đưa trang lên như mọi khi; dán link bài khi trang đã lên để có số Google.`;
    case 'by_hand': return c.channel === 'community' ? 'Đội soạn bài, bạn duyệt rồi tự đăng. Soot không đăng lên Reddit, Hacker News hay dev.to. Dán link bài Reddit thì Soot theo dõi bình luận.' : `Bạn tự đăng lên ${ch}: đội viết xong thì bài chờ ở Hôm nay để bạn chép, đăng rồi dán link.`;
    case 'email': return 'Duyệt xong, bạn bấm Gửi bản tin; đội gửi qua email và app Soot hỏi bạn duyệt lần gửi đó một lần nữa. Đội chỉ đếm người nhận, không hiện địa chỉ.';
    case 'export': return 'Đội chưa có cách gửi email, nên duyệt xong đội xuất bản tin ra file để bạn gửi bằng công cụ của bạn. Đội chỉ đếm người nhận, không hiện địa chỉ.';
    case 'no_list': return 'Chưa có danh sách người nhận. Dán danh sách vào đây (mỗi dòng một địa chỉ); đội chỉ đếm số người, không hiện địa chỉ ra đây.';
    case 'paused': return 'Bạn đang tạm dừng kênh này. Bài đã duyệt nằm chờ, không có gì tự lên.';
    case 'signed_out': return `Máy đăng mở ${ch} thì gặp trang đăng nhập. Máy đăng không tự đăng nhập, không gõ mật khẩu. Bài đã duyệt đang đứng; quá 48 giờ thì về nháp và cần duyệt lại.`;
    case 'not_connected': return `Tài khoản ${c.account ?? ''} có rồi nhưng chưa nối vào máy chủ đăng bài, nên chưa có bài nào lên kênh này.`;
    case 'no_account': return `Chưa có tài khoản ${ch}.${c.drafts ? ` ${c.drafts} nháp đang chờ.` : ''}`;
    case 'manual': return c.channel === 'tiktok' ? `Máy đăng chưa có tài khoản TikTok nào. Video xong thì bạn đăng rồi dán link vào đây.` : `Bạn tự đăng lên ${ch}: đội viết xong thì bài chờ ở Hôm nay để bạn chép, đăng rồi dán link.`;
    case 'unknown': return c.why === 'hubless' ? `Bạn tự đăng lên ${ch}: đội viết xong thì bài chờ ở Hôm nay để bạn chép, đăng rồi dán link.` : 'Chưa đọc được máy chủ đăng bài, nên chưa biết kênh này ra sao.';
    case 'off': return c.why === 'no_blog' ? `Chưa có blog: đội chỉ soạn bài mạng xã hội, cộng đồng và bản tin.` : c.channel === 'community' ? 'Chưa đăng lên cộng đồng nào. Thêm nơi đăng ở Sửa phần khai báo.' : c.channel === 'newsletter' ? 'Chưa có bản tin.' : c.why === 'not_chosen' ? `Lúc thiết lập bạn không chọn ${ch}, nên đội không soạn bài cho kênh này.` : 'Chưa dùng kênh này.';
  }
  return '';
}
/** The steps a channel sheet lists to fix it. */
function stepText(s, c) {
  const ch = CH[c.channel] ?? c.channel;
  switch (s.id) {
    case 'sign_in': return { title: `Đăng nhập ${s.args?.account ?? ch}`, hint: s.args?.profile
      ? `Trên hồ sơ trình duyệt ${s.args.profile}: đăng nhập trên trang vừa mở rồi bấm Tôi đã đăng nhập. Máy đăng tự chạy lại sau đó.`
      : 'Ở Kho khóa › Đăng nhập trình duyệt, chọn hồ sơ của tài khoản này rồi đăng nhập.', button: 'Đăng nhập' };
    case 'budget': return { title: 'Cho máy đăng đủ ngân sách', hint: 'Đội chưa đọc được ngân sách của máy đăng. Xem ở Cần bạn nếu nó báo hết.', button: 'Mở Cần bạn' };
    case 'resume': return { title: s.args?.account ? `Bật lại ${s.args.account}` : 'Bật lại kênh', hint: 'Máy đăng nhận bài ở lượt kế tiếp.', button: s.args?.channel ? 'Bật lại' : null };
    case 'connect': return { title: `Nối ${ch} vào máy chủ đăng bài`, hint: 'Đội soạn sẵn các bước cho bạn.', button: 'Nhờ đội' };
    case 'create_account': return { title: `Tạo tài khoản ${ch}`, hint: 'Tài khoản đang có trên máy chủ chỉ đăng cho trang khác.', button: null };
  }
  return { title: s.id, hint: '', button: null };
}
/** The cell states in which the desk itself puts posts out, so a daily cap means something. */
const POSTS = ['ok', 'paused', 'signed_out', 'folder'];
/** "1 bài, 3 X, 3 Facebook mỗi ngày, nghỉ 23:00–07:00" from a channels row's cadence; with the row's cells, only the
 *  channels that can actually post (a cap on a channel nobody posts to is noise). */
function cadenceText(cadence, cells) {
  if (!cadence) return '';
  const can = (ch) => cadence[ch] && (!cells || POSTS.includes(cells[ch]?.state));
  const parts = [];
  if (can('blog')) parts.push(`${cadence.blog.cap_per_day} blog`);
  if (can('x')) parts.push(`${cadence.x.cap_per_day} X`);
  if (can('facebook')) parts.push(`${cadence.facebook.cap_per_day} Facebook`);
  if (!parts.length) return '';
  const q = (can('x') ? cadence.x : can('facebook') ? cadence.facebook : cadence.blog)?.quiet;
  return `${parts.join(', ')} mỗi ngày${q ? `, nghỉ ${q.from}–${q.to}` : ''}`;
}
/** The publishing-server row of Kênh đăng. Unbound is a way of working (hubless), not a fault. */
function hubLine(hub, source, ctx) {
  if (!hub || hub.error === 'not_configured') return { tone: 'idle', text: 'Chưa nối. Có máy chủ thì bài blog tự lên.', fix: 'connect' };
  if (hub.ok) return { tone: 'ok', text: [`Đăng blog cho ${hub.sites?.length ?? 0} trang`, source?.ms ? `trả lời sau ${num(source.ms)} ms` : null].filter(Boolean).join(' · '), fix: null };
  const last = source?.last_ok_at ? ` · lần cuối đọc được ${when(source.last_ok_at, ctx.now)}` : '';
  if (hub.error === 'unauthorized') return { tone: 'err', text: `Từ chối khoá của đội${last}`, fix: 'connect' };
  const why = hub.error === 'timeout' ? 'Không trả lời kịp' : hub.error === 'rate_limited' ? 'Hết lượt đọc trong phút này' : 'Không trả lời';
  return { tone: hub.error === 'rate_limited' ? 'wait' : 'err', text: `${why}${last}`, fix: 'retry' };
}
/** The máy đăng row of Kênh đăng; its budget and skips are not read yet (null + why). */
function posterLine(poster, ctx) {
  if (!poster) return { tone: 'idle', text: 'Chưa nối tài khoản nào. Bài X, Facebook do bạn đăng rồi dán link.' };
  // The poster asks every 15 minutes while an account is signed in: an old moment means it stopped, never that it runs.
  const old = poster.seen_at && !(new Date(ctx.now) - new Date(poster.seen_at) < 2 * 3600e3);
  const seen = !poster.seen_at ? 'Chưa thấy máy đăng hỏi bài' : old ? `Không hỏi bài từ ${when(poster.seen_at, ctx.now)}. Mở X hoặc Facebook ở trên để xem đã đăng nhập chưa` : `Hỏi bài lần cuối ${when(poster.seen_at, ctx.now)} · ngân sách và lượt bỏ qua: chưa đọc được`;
  return { tone: poster.paused || !poster.seen_at || old ? 'wait' : 'ok', text: seen };
}

// ---------- numbers ----------

const WHY = {
  hub: 'Chưa đọc được máy chủ đăng bài',
  by_hand: 'Bạn đăng tay: chưa có nguồn số',
  search_console_not_connected: 'Chưa nối Search Console',
  signed_out: 'Kênh đã đăng xuất',
  not_read_yet: 'Chưa đọc số từ kênh này',
  no_metrics_file: 'Chưa ghi video nào',
  hubless: 'Chưa có máy chủ đăng bài: chưa có nguồn số',
};
function whyText(code, args) {
  if (code === 'no_posted_links') return `${args?.n ?? 0} video chưa ghi link đăng`;
  return WHY[code] ?? '';
}

// ---------- library ----------

function nodeLabel(n) {
  switch (n.kind) {
    case 'posts': return 'Bài viết';
    case 'brand': return 'Giọng văn';
    case 'campaigns': return 'Chiến dịch';
    case 'metrics': return 'Số liệu video';
    case 'radar': { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(n.label ?? ''); return m ? `Radar ${m[3]}/${m[2]}` : `Radar ${n.label}`; }
  }
  return n.label ?? n.id;
}
const NODE_ICON = { posts: 'file', channel: 'clapper', series: 'layers', campaigns: 'folder', radar: 'radar', metrics: 'table', brand: 'pen' };
/** Video stages from the campaign folders ("01-brief" …): label, done. */
function stageLabel(dir) {
  const m = /^(\d\d)-([a-z0-9-]+)$/.exec(dir ?? '');
  const words = { material: 'Tư liệu', product: 'Sản phẩm', audience: 'Người xem', research: 'Tìm hiểu', trends: 'Xu hướng', strategy: 'Hướng làm', scripts: 'Kịch bản', pretest: 'Thử trước', video: 'Dựng video', delivery: 'Bàn giao' };
  return m ? words[m[2]] ?? m[2].replace(/-/g, ' ') : String(dir ?? '');
}
const DAY_MS = 86_400_000;
/** The id of the ISO week before or after one ("2026-W47"), moving by whole weeks. */
function shiftWeek(id, by) {
  const m = /^(\d{4})-W(\d{2})$/.exec(id ?? '');
  if (!m) return null;
  const jan4 = Date.UTC(+m[1], 0, 4);
  const monday = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * DAY_MS + (+m[2] - 1 + by) * 7 * DAY_MS;
  const thu = new Date(monday + 3 * DAY_MS), y = thu.getUTCFullYear();
  const j4 = Date.UTC(y, 0, 4), mon1 = j4 - ((new Date(j4).getUTCDay() + 6) % 7) * DAY_MS;
  return `${y}-W${String(Math.floor((monday - mon1) / (7 * DAY_MS)) + 1).padStart(2, '0')}`;
}

// ---------- markdown, as text ----------

/** A blog body as blocks, for text nodes only: [{kind: 'h'|'p'|'li', text}]. Markup is dropped, never parsed into HTML. */
function blocks(md, max = 80) {
  const out = [];
  let para = [];
  const flush = () => { if (para.length) out.push({ kind: 'p', text: para.join(' ') }); para = []; };
  for (const raw of String(md ?? '').split('\n')) {
    const line = raw.trim();
    const plain = (s) => s.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]{1,3}/g, '').trim();
    if (!line) { flush(); continue; }
    const h = /^#{1,6}\s+(.*)$/.exec(line);
    const li = /^([-*+]|\d+\.)\s+(.*)$/.exec(line);
    if (h) { flush(); out.push({ kind: 'h', text: plain(h[1]) }); } else if (li) { flush(); out.push({ kind: 'li', text: plain(li[2]) }); } else para.push(plain(line));
    if (out.length >= max) break;
  }
  flush();
  return out.filter(b => b.text).slice(0, max);
}

// ---------- phase 2: learning, replies, pretest, setup (spec §3–§9) ----------

/** Where a top post's number came from: Google (Search Console) or the site's own UTM links. */
function topLine(p) {
  if (p.basis === 'gsc') return [p.clicks === null || p.clicks === undefined ? null : `${num(p.clicks)} lượt bấm`, p.impressions ? `${num(p.impressions)} lượt hiện trên Google` : null].filter(Boolean).join(' · ');
  if (p.basis === 'utm') return `${num(p.clicks)} lượt bấm vào link Marketing gắn mã`;
  return 'Chưa đo được';
}
/** A search query worth a post: what people typed, how often Google showed the site, where it ranked. */
function queryLine(q) {
  return [`${num(q.impressions)} lượt hiện`, q.position ? `hạng ${Math.round(q.position)}` : null, q.covered ? 'đã có bài' : 'chưa có bài nào'].filter(Boolean).join(' · ');
}
/** The one missing input of the learning block, as its title, hint and fix. */
function inputText(code, ctx = {}) {
  switch (code) {
    case 'gsc_not_connected': return { title: 'Chưa có số Google', hint: 'Nối Search Console để biết bài nào được tìm thấy và người ta gõ gì.', fix: 'ask_gsc', button: 'Nhờ đội nối' };
    case 'gsc_sign_in': return { title: 'Search Console chờ bạn đăng nhập Google', hint: ctx.at ? `Đội hỏi ${when(ctx.at, ctx.now)}. Đăng nhập xong thì số về sau lượt đọc tới.` : 'Đăng nhập xong thì số về sau lượt đọc tới.', fix: 'needs', button: 'Mở Cần bạn' };
    case 'gsc_stale': return { title: 'Số Google đã cũ', hint: ctx.at ? `Đọc lần cuối ${when(ctx.at, ctx.now)}.` : 'Chưa đọc lại được.', fix: 'ask_gsc', button: 'Nhờ đội đọc lại' };
    case 'no_signals': return { title: 'Radar tuần này trống', hint: 'Không có tín hiệu mới để gợi ý đề tài.', fix: null, button: null };
    case 'video_links': return { title: `${ctx.n ?? 0} video chưa có link`, hint: 'Dán link thì có lượt xem 48 giờ và 7 ngày.', fix: 'video_links', button: 'Dán link' };
  }
  return { title: code, hint: '', fix: null, button: null };
}
const AWARE = { unaware: 'người chưa biết mình có vấn đề này', problem: 'người đã thấy vấn đề, chưa biết cách giải', choosing: 'người đang chọn giữa các lựa chọn' };
/** Why the plan suggests this topic next: the server sends a code and its numbers; the words are made here. */
function nextWhy(n) {
  const a = n?.why_args ?? {};
  switch (n?.why) {
    case 'plan_topic': return `Đề tài kế hoạch tuần này đã chọn${AWARE[a.awareness] ? `, viết cho ${AWARE[a.awareness]}` : ''}.`;
    case 'uncovered_query': return `${num(a.impressions)} lượt hiện trên Google${a.position ? `, hạng ${Math.round(a.position)}` : ''}, chưa có bài nào.`;
  }
  // An older server sent the sentence itself.
  return typeof n?.why === 'string' && n.why.includes(' ') ? n.why : '';
}
const NEED_LABEL = { complaint: 'Phàn nàn', money: 'Tiền', account: 'Chuyển Hỗ trợ', flagged: 'Cần xem' };
const NEED_HINT = {
  // complaint and money: the tag says it; the card header says Soot does not answer them.
  account: 'Hỏi về tài khoản. Chuyển cho Hỗ trợ hoặc trả lời riêng.',
  flagged: 'Đội thấy lạ nên để bạn xem.',
};
/** One "Cần trả lời" row: the comment, where it is, why it waits for the founder. */
function replyText(r, ctx) {
  return {
    tag: NEED_LABEL[r.class] ?? 'Cần xem',
    tone: r.class === 'complaint' || r.class === 'money' ? 'wait' : 'idle',
    where: [CH[r.channel] ?? r.channel, r.thread_title ? `dưới “${r.thread_title}”` : null, r.at ? when(r.at, ctx.now) : null].filter(Boolean).join(' · '),
    hint: r.class in NEED_LABEL ? (NEED_HINT[r.class] ?? null) : NEED_HINT.flagged,
  };
}
/** What a pre-test needs: Micro Fish runs its readers in a simulation workspace of their own, which Soot 0.32 cannot create. */
const PRETEST_NEEDS = 'Người đọc giả lập cần một chỗ chạy riêng, và bản Soot này chưa lập mới được.';
/** The Micro Fish verdict on an item, in plain words. */
function pretestText(p, ctx) {
  if (!p) return { state: 'none' };
  switch (p.state) {
    case 'asked': return { state: 'running', title: 'Đang cho người đọc giả lập đọc', hint: `Đội nhận việc ${when(p.at, ctx.now)}. Thường mất 5–10 phút; bạn duyệt lúc nào cũng được.` };
    case 'failed': return p.reason === 'no_workspace'
      ? { state: 'unavailable', title: 'Chưa có chỗ chạy người đọc giả lập', hint: PRETEST_NEEDS }
      : { state: 'failed', title: 'Chưa thử được', hint: p.reason === 'budget' ? 'Đội hết ngân sách AI cho hôm nay.' : 'Đội báo lỗi khi chạy. Thử lại, hoặc duyệt mà không thử.' };
    case 'unavailable': return { state: 'unavailable', title: 'Đội chưa có Micro Fish', hint: `Micro Fish cho một nhóm người đọc giả lập đọc bài và nói thật trước khi bạn duyệt. ${PRETEST_NEEDS}` };
    case 'done': {
      const v = { go: ['Nên đăng', 'ok'], fix: ['Nên sửa trước', 'wait'], stop: ['Chưa nên đăng', 'err'] }[p.verdict] ?? ['Đã thử', 'idle'];
      return { state: 'done', title: v[0], tone: v[1], line: [p.n ? `${num(p.n)} người đọc giả lập` : null, p.score !== undefined && p.score !== null ? `${Math.round(p.score)}/10 muốn đọc tiếp` : null, p.at ? when(p.at, ctx.now) : null].filter(Boolean).join(' · '), reasons: (p.reasons ?? []).slice(0, 3), stale: !!p.stale };
    }
  }
  return { state: 'none' };
}
// ---------- phase 2: what a sheet refuses before it sends (spec §6, §8.2) ----------

/** The kinds grid of Tạo nội dung: six kinds, one choice. */
const KINDS = [
  { id: 'blog', icon: 'file', label: 'Blog', sub: 'Bài trên trang, kèm bài X, Facebook' },
  { id: 'social', icon: 'send', label: 'Bài ngắn', sub: 'X, Facebook' },
  { id: 'video', icon: 'video', label: 'Video', sub: 'TikTok, kịch bản trước' },
  { id: 'community', icon: 'users', label: 'Bài cộng đồng', sub: 'Reddit, HN, dev.to; bạn đăng' },
  { id: 'newsletter', icon: 'mail', label: 'Bản tin', sub: 'Thư gửi người đăng ký' },
  { id: 'launch', icon: 'rocket', label: 'Gói ra mắt', sub: 'Blog, X, Show HN cho bản mới' },
];
/** What Tạo nội dung opens on: the kind for a place the team uses; a team with no blog does not start from a blog post. */
function firstFormat(setup, cells) {
  if (setup?.blog && setup.blog !== 'none') return 'blog';
  const on = (c) => !!cells?.[c] && !['off', 'unused', 'none'].includes(cells[c].state);
  return on('x') || on('facebook') ? 'social' : on('tiktok') ? 'video' : on('newsletter') ? 'newsletter' : 'social';
}
/** Giao việc refuses an empty field here, before anything is written: the field to focus and the toast. */
function createProblem(f) {
  const has = (v) => !!String(v ?? '').trim();
  if (f.format === 'community' && f.target === 'other' && !has(f.where)) return { field: 'f-where', text: 'Ghi tên nơi đăng trước đã.' };
  if (f.format === 'launch' && f.source === 'paste' && !has(f.changelog)) return { field: 'f-cl', text: 'Dán nội dung bản thay đổi trước đã.' };
  const needTopic = ['blog', 'social', 'video', 'community'].includes(f.format) || (f.format === 'newsletter' && f.source === 'topic');
  if (needTopic && !has(f.topic)) return { field: 'f-topic', text: 'Ghi đề tài trước đã.' };
  return null;
}
/** The create action's fields from the form (spec §12.2): target for community, source for newsletter and launch. */
function createFields(f) {
  const topic = String(f.topic ?? '').trim();
  const out = { format: f.format, ...(topic ? { topic } : {}) };
  if (!['community', 'newsletter'].includes(f.format) && Array.isArray(f.channels) && f.channels.length) out.channels = [...f.channels];
  if (f.format === 'video' && f.series) out.series = f.series;
  if (f.format === 'community') out.target = f.target === 'other' ? { kind: 'other', name: String(f.where ?? '').trim().slice(0, 80) } : f.target;
  if (f.format === 'newsletter') out.source = f.source === 'topic' ? 'topic' : 'week';
  if (f.format === 'launch') {
    out.source = f.source === 'changelog' ? 'changelog' : 'paste';
    if (out.source === 'paste') out.changelog = String(f.changelog ?? '').trim();
  }
  return out;
}
/** A site as the founder typed it: a bare domain gets https://; anything that is not an address is null. */
function siteUrl(v) {
  let x = String(v ?? '').trim().replace(/\/+$/, '');
  if (!x) return '';
  if (!/^https?:\/\//i.test(x)) x = `https://${x}`;
  // A host of ASCII labels with a letter TLD; a path may follow. No URL object: the bundle runs where one may be missing.
  const m = /^https?:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})(?::\d{1,5})?(?:[/?#]\S*)?$/i.exec(x);
  return m && !m[1].split('.').some(l => !l || l.startsWith('-') || l.endsWith('-')) ? x : null;
}
/**
 * One part of the setup form's first problem, or null. key names the field (its hint turns
 * red).
 */
function setupProblem(step, f) {
  if (step === 'about') {
    if (!String(f.name ?? '').trim()) return { key: 'name', text: 'Ghi tên.' };
    if (siteUrl(f.site) === null) return { key: 'site', text: 'Chưa phải địa chỉ trang. Ví dụ: tiembanh.vn' };
  }
  if (step === 'blog' && f.blog === 'folder') {
    const dir = String(f.dir ?? '').trim();
    if (!dir || dir.length > 200 || /(^|\/)\.\.(\/|$)/.test(dir)) return { key: 'dir', text: 'Thư mục này nằm ngoài thư mục marketing.' };
  }
  if (step === 'channels') {
    for (const c of ['x', 'facebook', 'tiktok', 'community']) {
      const st = f.ch?.[c];
      if (st?.on && !String(st.value ?? '').trim()) return { key: `ch-${c}`, text: c === 'community' ? 'Ghi nơi đăng, hoặc bỏ chọn Cộng đồng.' : `Ghi tài khoản ${CH[c]}, hoặc bỏ chọn kênh này.` };
    }
  }
  return null;
}
/** The setup action's fields from the form (spec §12.2). */
function setupFields(f) {
  const name = String(f.name ?? '').trim();
  const site = siteUrl(f.site);
  const about = String(f.about ?? '').trim();
  const channels = {};
  for (const c of ['x', 'facebook', 'tiktok', 'community']) if (f.ch?.[c]?.on && String(f.ch[c].value ?? '').trim()) channels[c] = String(f.ch[c].value).trim();
  if (f.ch?.newsletter?.on) channels.newsletter = true;
  return {
    name, ...(site ? { site } : {}), langs: String(f.langs ?? 'vi').split(','), ...(about ? { about } : {}),
    blog: f.blog === 'folder' ? { dir: String(f.dir ?? '').trim() || 'site/posts' } : f.blog === 'hub' ? 'hub' : 'none',
    channels,
  };
}
return { TZ, CHANNELS, CH, CHM, targetText, submitUrl, STAGES, TABS, FORMAT, WHO, whoText, piece, LANG, REQUEST_ID, ITEM_REF, local, dayDiff, when, day, hm, hoursSince, num, weekLabel, requestId, cardCount, compactApprovals, viewBody, keptDesk, actionBody, intentKey, output, unknownOutcome, errorText, validUrl, URL_HINT, communityKind, profileUrl, safeLink, statusText, tileText, blockerText, itemState, itemSub, planText, cellText, signInText, profileChoice, profileHint, tiktokHandle, bindToast, accountText, cellWhat, stepText, cadenceText, hubLine, posterLine, whyText, nodeLabel, NODE_ICON, stageLabel, shiftWeek, blocks, topLine, queryLine, inputText, nextWhy, NEED_LABEL, replyText, PRETEST_NEEDS, pretestText, KINDS, firstFormat, createProblem, createFields, siteUrl, setupProblem, setupFields };
})();

// ---- src/campaign-model.js ----
const __campaign_model = (() => {
// Chiến dịch: the words, checks and bodies of the desk's campaign tab. Pure, like model.js. The rules are the tool's
// (tools/lib/campaign.mjs); a number nobody read is "—", never 0.
const { local, dayDiff, hm, num } = __model;

/** The goal as picked, and as it reads after its numbers. */
const GOAL_FORM = { signups: 'người đăng ký mới', first_topups: 'người trả tiền lần đầu', clicks: 'lượt bấm', published: 'bài đã đăng' };
const GOAL_UNIT = { signups: 'người đăng ký', first_topups: 'người trả tiền lần đầu', clicks: 'lượt bấm', published: 'bài đã đăng' };
/** The list's groups, in the server's order. */
const PHASES = [
  { id: 'running', label: 'Đang chạy', icon: 'play' },
  { id: 'planned', label: 'Sắp chạy', icon: 'clock' },
  { id: 'done', label: 'Đã xong', icon: 'check_circle' },
  { id: 'stopped', label: 'Đã dừng', icon: 'stop' },
];
const DONE_SHOWN = 5;
/** A campaign is one season; the tool refuses a longer one. */
const MAX_DAYS = 62;

const DAY = 86_400_000;

/** The goals to pick from: where nobody counts clicks and sign-ups, only what the desk counts by itself. @param {boolean} counts */
function goalsFor(counts) { return Object.entries(GOAL_FORM).filter(([k]) => counts || k === 'published'); }
/** x-acme → x. @param {string} key */
function platformOf(key) { return String(key).startsWith('blog') ? 'blog' : String(key).split('-')[0]; }
/** The campaign code the server makes from a name. @param {string} name */
function slugOf(name) {
  return String(name ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 64).replace(/-+$/, '');
}
/** "2.000.000" or "2000000" → 2000000; empty → null. @param {string} s */
function digits(s) { const d = String(s ?? '').replace(/\D/g, ''); return d ? Number(d) : null; }
/** A page as people write it, with https:// put before a bare name. @param {string} s */
function pageOf(s) { const t = String(s ?? '').trim(); return !t || /^[a-z]+:\/\//i.test(t) ? t : `https://${t}`; }
/** The Việt Nam calendar day, as a date field holds it. @param {string | number} v */
function localDate(v) {
  const p = local(v);
  return p ? `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}` : '';
}
/** "31/12 – 29/1". @param {string} starts @param {string} ends */
function dayRange(starts, ends) {
  const at = (/** @type {string} */ v) => { const p = local(v); return p ? `${p.d}/${p.m}` : ''; };
  return `${at(starts)} – ${at(ends)}`;
}

/** A new one runs from today for 30 days on the channels already in use. @param {any[]} choices */
function newCampaign(choices, { counts = true, landing = '', now = Date.now() } = {}) {
  return { name: '', metric: goalsFor(counts)[0][0], target: '', channels: choices.filter(c => c.known !== false).map(c => c.id), starts: localDate(now), ends: localDate(now + 29 * DAY), budget: '', landing };
}
/** What still stops "Tạo chiến dịch": {field, text}, or null when it can be sent. @param {any} f */
function campaignProblem(f) {
  const bad = (/** @type {string} */ field, /** @type {string} */ text) => ({ field, text });
  if (!f.name.trim()) return bad('c-name', 'Đặt tên cho chiến dịch.');
  if (slugOf(f.name).length < 2) return bad('c-name', 'Tên cần ít nhất 2 chữ hoặc số.');
  if (!((digits(f.target) ?? 0) >= 1)) return bad('c-target', 'Đặt mục tiêu, một số lớn hơn 0.');
  if (!f.channels.length) return bad('c-channels', 'Chọn ít nhất một kênh.');
  if (!f.starts) return bad('c-starts', 'Chọn ngày bắt đầu và kết thúc.');
  if (!f.ends) return bad('c-ends', 'Chọn ngày bắt đầu và kết thúc.');
  if (f.ends < f.starts) return bad('c-ends', 'Ngày kết thúc phải từ ngày bắt đầu trở đi.');
  if ((Date.parse(f.ends) - Date.parse(f.starts)) / DAY + 1 > MAX_DAYS) return bad('c-ends', `Một chiến dịch dài tối đa ${MAX_DAYS} ngày.`);
  if (f.landing.trim() && !/^https:\/\/[^\s]+\.[^\s]+$/.test(pageOf(f.landing))) return bad('c-landing', 'Trang khách sẽ tới cần một địa chỉ như tiembanh.vn.');
  return null;
}
/** The campaign_save body of the create sheet. @param {any} f */
function campaignBody(f) {
  return { name: f.name.trim(), goal: { metric: f.metric, target: digits(f.target) ?? 0 }, channels: [...f.channels], starts: f.starts, ends: f.ends, token_budget: digits(f.budget) ?? 0, ...(f.landing.trim() ? { landing: pageOf(f.landing) } : {}) };
}
/** A saved campaign sent back whole, so a change (stop, resume) loses nothing. @param {any} c */
function campaignAgain(c, changes = {}) {
  return { id: c.id, name: c.name, goal: { metric: c.goal.metric, target: c.goal.target }, channels: [...c.channel_ids], starts: localDate(c.starts), ends: localDate(c.ends), token_budget: c.token_budget, ...(c.landing ? { landing: c.landing } : {}), state: c.state, ...changes };
}

/** "3 / 12"; "— / 300" before the first read. @param {any} goal */
function goalValue(goal) { return `${goal.value === null || goal.value === undefined ? '—' : num(goal.value)} / ${num(goal.target)}`; }
/** Progress toward the goal, 0–100; null when not read. @param {any} goal */
function goalPct(goal) { return goal.value === null || goal.value === undefined || !goal.target ? null : Math.min(100, Math.round((goal.value / goal.target) * 100)); }
/** A list row's second line. @param {any} c */
function rowSub(c) {
  const unit = GOAL_UNIT[c.goal.metric];
  return `${dayRange(c.starts, c.ends)} · ${c.phase === 'planned' ? `mục tiêu ${num(c.goal.target)}` : goalValue(c.goal)} ${unit}`;
}
/** Under the goal's bar: what went out (when the goal counts something else), its views and the days left. */
function goalFine(/** @type {any} */ c, /** @type {any} */ totals, now = Date.now()) {
  const left = c.phase === 'running' ? dayDiff(now, c.ends) : null;
  return [c.goal.metric === 'published' ? null : `${num(totals.published)} bài đã đăng`, `${num(totals.reach)} lượt xem`,
    left === null ? null : left > 0 ? `còn ${left} ngày` : 'ngày cuối'].filter(Boolean).join(' · ');
}
/** A channel's numbers on its link row; the counted ones only where somebody counts them. @param {any} r @param {boolean} counts */
function channelSub(r, counts) {
  return [`${num(r.published)} bài`, `${num(r.reach)} lượt xem`,
    ...(counts ? [`${num(r.clicks)} lượt bấm`, `${num(r.signups)} đăng ký`, `${num(r.first_topups)} trả tiền lần đầu`] : [])].join(' · ');
}
/** Why the sign-ups and clicks were not read, and when. @param {any} read */
function readWhy(read) {
  return `${String(read.message ?? 'Không đọc được').replace(/\.$/, '')} lúc ${hm(read.at) || '—'}. Số bài và lượt xem vẫn đúng.`;
}
/** The AI the campaign has used, against its limit. @param {any} c */
function tokenLine(c) {
  return c.token_budget > 0 ? `${num(c.tokens_used)} / ${num(c.token_budget)} token. Đội báo bạn khi tới 80%.` : `${num(c.tokens_used)} token. Chưa đặt giới hạn.`;
}

/** "Nhờ đội viết bài": the person's short words, and the whole instruction for the team. @param {any} c @param {any[]} links */
function writeAsk(c, links) {
  const where = links.length ? `. Dùng liên kết của từng kênh: ${links.map(l => `${l.label} ${l.url}`).join('; ')}` : `, kênh ${c.channels.join(', ')}`;
  return { text: `Viết bài cho chiến dịch ${c.name}`, data: { campaign: c.id, instruction: `Viết bài cho chiến dịch "${c.name}" (mã ${c.id})${where}.` } };
}
return { GOAL_FORM, GOAL_UNIT, PHASES, DONE_SHOWN, MAX_DAYS, goalsFor, platformOf, slugOf, digits, pageOf, localDate, dayRange, newCampaign, campaignProblem, campaignBody, campaignAgain, goalValue, goalPct, rowSub, goalFine, channelSub, readWhy, tokenLine, writeAsk };
})();

// ---- src/media.js ----
const __media = (() => {
// Reading a file of the team's folder for the page. The host's `soot.media` reads it in ranges (chunks of at most 8 MiB,
// through the app, never a path the page chooses) and hands back one Blob; this keeps what was read as blob URLs: small
// covers in a bounded cache, and one video at a time, released when the sheet closes. Nothing here draws or fetches, so
// the page tests run it in node with a fake `soot.media`.

/** The app previews a video of at most 1 GB; a larger one is never asked for (the host refuses it too). */
const VIDEO_CAP = 1024 ** 3;
/** Covers kept as blob URLs (each is small); the oldest is let go past this. */
const COVERS = 80;
/** Covers read at once: a list of rows must not queue the host's one bridge behind many small reads. */
const AT_ONCE = 2;

/** What the host's refusal code means for the frame the sheet draws. */
const FRAME = { not_found: 'missing', outside_root: 'refused', type_refused: 'refused', too_large: 'big' };
/** The frame state for a media error code: a refusal has its own words, anything else is "could not read". */
const frameOf = (/** @type {any} */ code) => FRAME[code] ?? 'down';

const keyOf = (/** @type {any} */ ref) => `${ref?.root}/${ref?.path}`;
const usable = (/** @type {any} */ ref) => !!ref && typeof ref.root === 'string' && ref.root !== '' && typeof ref.path === 'string' && ref.path !== '';
const fail = (/** @type {string} */ code) => Object.assign(new Error(code), { code });

/**
 * The page's reader. `soot` is the kit's object; one without `media` (an app below bridge level 3, the page opened
 * alone) answers every read `unsupported`, and the page keeps its icon tiles and its covers-less sheet.
 * @param {any} soot
 */
function createMedia(soot) {
  /** @type {Map<string, {state: string, url: string | null, waiters: Array<(url: string | null) => void>}>} */
  const covers = new Map();
  /** @type {Array<() => Promise<void>>} */
  const queue = [];
  let busy = 0;
  /** @type {{key: string, url: string | null, promise: Promise<any>} | null} */
  let video = null;

  const release = () => {
    if (video?.url) URL.revokeObjectURL(video.url);
    video = null;
  };
  const pump = () => {
    while (busy < AT_ONCE && queue.length) {
      busy++;
      /** @type {() => Promise<void>} */ (queue.shift())().finally(() => { busy--; pump(); });
    }
  };

  return {
    /** Whether this page's host can read files at all. */
    available: () => typeof soot?.media === 'function',
    /**
     * The cover of a row or a sheet, as a blob URL given to `done` (null when it cannot be read: the caller keeps its
     * tile). Read once per file; a repeat is answered from the cache, in the same turn.
     * @param {any} ref {root, path}
     * @param {(url: string | null) => void} done
     */
    cover(ref, done) {
      if (!usable(ref) || typeof soot?.media !== 'function') { done(null); return; }
      const key = keyOf(ref);
      const hit = covers.get(key);
      if (hit) { if (hit.state === 'wait') hit.waiters.push(done); else done(hit.url); return; }
      const entry = { state: 'wait', url: /** @type {string | null} */ (null), waiters: [done] };
      covers.set(key, entry);
      queue.push(async () => {
        try {
          const r = await soot.media(ref.path, { root: ref.root });
          entry.url = URL.createObjectURL(r.blob);
          entry.state = 'ready';
        } catch (e) {
          // A file that is not there (or never will be) stays answered; a busy host is asked again on the next draw.
          if (/** @type {any} */ (e)?.code in FRAME) entry.state = 'failed'; else covers.delete(key);
        }
        for (const fn of entry.waiters.splice(0)) fn(entry.url);
        for (const [k, c] of covers) {
          if (covers.size <= COVERS) break;
          if (c.state === 'wait') continue;
          if (c.url) URL.revokeObjectURL(c.url);
          covers.delete(k);
        }
      });
      pump();
    },
    /**
     * Read a video for playback: {url, size, type}. Rejects with `{code}`: the host's (not_found, outside_root,
     * type_refused, too_large, unavailable), `too_large` before any byte is asked for when the size is already known to
     * pass the cap, or `unsupported`. Asking for a different file lets the previous one go.
     * @param {any} ref {root, path, size?}
     * @param {(p: {loaded: number, total: number}) => void} [onprogress]
     * @returns {Promise<{url: string, size: number, type: string}>}
     */
    load(ref, onprogress) {
      if (!usable(ref)) return Promise.reject(fail('not_found'));
      const key = keyOf(ref);
      if (video?.key === key) return video.promise;
      release();
      if (typeof soot?.media !== 'function') return Promise.reject(fail('unsupported'));
      if (Number.isFinite(ref.size) && ref.size > VIDEO_CAP) return Promise.reject(fail('too_large'));
      /** @type {{key: string, url: string | null, promise: Promise<any>}} */
      const mine = { key, url: null, promise: /** @type {any} */ (null) };
      mine.promise = soot.media(ref.path, { root: ref.root, onprogress }).then((/** @type {any} */ r) => {
        if (video !== mine) throw fail('released');
        mine.url = URL.createObjectURL(r.blob);
        return { url: mine.url, size: r.size, type: r.type };
      });
      video = mine;
      mine.promise.catch(() => { if (video === mine) video = null; });
      return mine.promise;
    },
    /** Let the video go (the sheet closed, or another opened): its blob URL is revoked, the memory is the browser's again. */
    release,
  };
}
return { VIDEO_CAP, frameOf, createMedia };
})();

// ---- src/jobs-ui.js ----
const __jobs_ui = (() => {
// The background jobs that make videos, as the desk draws them: a row in Đang làm (Hôm nay and Nội dung), a job that
// stopped as a blocker, and the block's own states (loading, could not read, none). Nothing here knows a
// channel. A video the factory makes says where it stands (phase, from the runtime) and opens the task it was sent as
// (soot://task/<id>); one that waits for the person shows the question and opens Cần bạn (soot://needs), the only place it can be
// answered: a page's word is never the person's. A claude-code one its own
// conversation (soot://conversation/<id>), where the log is.
// `u` is the desk's small parts (h, ic, btn, row, sq, tag, notice, skRow, soot): this file builds, app.js wires.
const T = __text;

/** Why a job stopped, in a person's words, by the runtime's reason code. */
const REASON = {
  timed_out: 'Quá thời gian cho phép một lần dựng.',
  stopped: 'Phiên bị dừng trước khi xong.',
  failed: 'Phiên báo lỗi.',
  no_grant: 'Chưa đọc được phiên này.',
};
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/;

/** Open a job's session: its own chat in the app, where the log and the question to the person are. */
const openJob = (/** @type {any} */ u, /** @type {any} */ id) => { if (typeof id === 'string' && SAFE_ID.test(id)) u.soot.open(`soot://conversation/${encodeURIComponent(id)}`); };

/** Open the task a video was sent to the factory as. */
const openTask = (/** @type {any} */ u, /** @type {any} */ id) => { if (typeof id === 'string' && SAFE_ID.test(id)) u.soot.open(`soot://task/${encodeURIComponent(id)}`); };
/** Open where a video is being made: its task, else its session. */
const openMaker = (/** @type {any} */ u, /** @type {any} */ j) => (j?.task_id ? openTask(u, j.task_id) : openJob(u, j?.conversation_id));
/** Where the person answers a question or lets held work go. */
const openNeeds = (/** @type {any} */ u) => u.soot.open('soot://needs');
/** Why how the factory's work goes is not on the desk, by code. */
const UNREAD = {
  no_grant: 'Chưa xem được tiến độ: plugin Marketing chưa có quyền theo dõi việc đã gửi (tasks.read). Mở quyền này trong phần plugin của đội.',
  sent_by_soot: 'Soot gửi tay việc này nên tiến độ chỉ xem được trong việc.',
  not_found: 'Không còn thấy việc này. Có thể nó đã bị xóa.',
};
const unreadText = (/** @type {string} */ code) => UNREAD[/** @type {keyof typeof UNREAD} */ (code)] ?? 'Chưa đọc được tiến độ lúc này. Tải lại trang để thử lại.';
/** Why nobody works on it yet, by the runtime's reason. */
const QUEUE = {
  factory_busy_machine: 'Máy đang bận việc khác',
  factory_disk_low: 'Máy sắp hết chỗ trống',
  engine_limit: 'Gói AI của xưởng hết hạn mức',
  engine_offline: 'Máy của xưởng mất mạng',
  machine_held: 'Máy của xưởng chưa được cho chạy lại',
  machine_silent: 'Máy của xưởng đang tắt',
  team_paused: 'Đội xưởng đang tạm dừng',
  ai_not_configured: 'Xưởng chưa nối AI',
  run_paused_budget: 'Xưởng hết ngân sách hôm nay',
  recipient_budget_exhausted: 'Xưởng hết ngân sách hôm nay',
  mail_rate_limited: 'Đã đủ số việc gửi trong ngày',
};
/** Why it waits for the person when it asks no question. */
const NEEDS = {
  factory_access: 'Xưởng chờ bạn chọn mức quyền làm việc',
  engine_missing: 'Máy chưa cài công cụ dựng của xưởng',
  engine_signed_out: 'Công cụ dựng của xưởng đã đăng xuất',
  engine_version: 'Công cụ dựng của xưởng cần cập nhật',
  team_empty: 'Đội xưởng chưa có ai nhận việc',
  guest_work: 'Việc có lời của người ngoài, chờ bạn xem rồi cho chạy',
  mail_request_limit: 'Một yêu cầu đã gửi quá nhiều việc, chờ bạn cho chạy tiếp',
  task_review: 'Xưởng làm xong một phần, chờ bạn xem',
  run_waiting: 'Xưởng chờ bạn duyệt một bước',
  task_human: 'Việc đang giao cho bạn',
};
/** Why a brief is not with the factory yet. */
const UNSENT = {
  no_grant: 'Plugin chưa có quyền gửi việc (tasks.send), Soot gửi thay',
  mail_conflict: 'Mã việc đã dùng cho việc khác, plugin dừng gửi',
  mail_unknown_target: 'Không tìm thấy đội xưởng',
  address_unknown: 'Không tìm thấy đội xưởng',
  team_empty: 'Đội xưởng chưa có ai nhận việc, sẽ tự gửi lại',
  inbox_team: 'Đội xưởng không nhận việc từ đội khác',
  outbox_team: 'Đội không được gửi việc ra ngoài đội',
};
const wordsOf = (/** @type {Record<string, string>} */ map, /** @type {any} */ code) => (typeof code === 'string' && Object.hasOwn(map, code) ? map[code] : null);

/** A video at the factory, in the state the runtime says it is in. */
function factoryRow(/** @type {any} */ j, /** @type {any} */ u, /** @type {string} */ title) {
  const { h, ic, btn, row, tag, sq } = u;
  const line = (/** @type {any[]} */ ...parts) => [h('span', null, ...parts)];
  const task = j.task_id ? btn('Mở việc', () => openTask(u, j.task_id), { cls: 'quiet', aria: `Mở việc ${title}`, k: `job:open:${j.key}` }) : null;
  const end = (/** @type {any[]} */ ...parts) => h('span', { class: 'mk-jobend' }, ...parts);
  const still = (/** @type {string} */ tone) => sq(tone, 'clapper');
  if (j.canceled) return row({ lead: still(''), title, wrap: true, sub: line('Việc đã bị đóng, không làm lại'), end: end(tag('Đã hủy', 'idle'), task) });
  if (j.state === 'waiting') {
    const why = wordsOf(UNSENT, j.send_error);
    return row({ lead: still(why && j.send_error !== 'no_grant' ? 'wait' : ''), title, wrap: true, sub: line(why ?? (j.send_error ? 'Chưa gửi được cho xưởng, sẽ tự gửi lại' : j.sending ? 'Đang gửi cho xưởng' : 'Đã có đề bài, đội chưa gửi cho xưởng')), end: tag('Chưa gửi xưởng', 'idle') });
  }
  if (j.phase === 'queue') {
    const until = Number.isFinite(Date.parse(j.until ?? '')) ? `, chạy lại lúc ${new Date(j.until).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}` : '';
    return row({ lead: still(''), title, wrap: true, sub: line(`${wordsOf(QUEUE, j.reason) ?? 'Đang xếp hàng ở xưởng'}${until}`), end: end(tag('Chờ máy', 'idle'), task) });
  }
  if (j.phase === 'needs_you') {
    const q = j.question ?? {}, options = Array.isArray(q.options) ? q.options : [];
    const ask = [q.title, q.missing].filter(Boolean);
    return row({
      lead: still('wait'), title, wrap: true, cls: 'mk-asks',
      sub: [h('span', { class: 'mk-ask' }, h('span', null, ask.length ? `Xưởng hỏi: ${ask.join('. ')}` : wordsOf(NEEDS, j.reason) ?? 'Xưởng dừng lại, chờ bạn xem'),
        options.length ? h('span', { class: 'opts' }, `Lựa chọn: ${options.join(' · ')}`) : null)],
      end: end(tag('Chờ bạn', 'wait'), btn('Mở Cần bạn', () => openNeeds(u), { aria: `Mở Cần bạn để trả lời việc ${title}`, k: `job:needs:${j.key}` }), task),
    });
  }
  if (j.phase === 'done') return row({ lead: still('ok'), title, wrap: true, sub: line('Xưởng làm xong, đội đang lấy video về'), end: end(tag('Xong', 'ok'), task) });
  return row({
    lead: h('span', { class: `mk-sq job${j.unread ? ' stale' : ''}`, title: j.unread ? 'Đã gửi xưởng' : 'Xưởng đang làm' }, ic('clapper', 's14')), title, wrap: true,
    sub: line(j.unread ? unreadText(j.unread) : 'Xưởng đang dựng video'),
    end: end(j.unread ? tag('Đã gửi xưởng', 'idle') : tag('Đang làm', 'run'), h('span', { class: 'el' }, T.elapsed(j.minutes)), task),
  });
}

/** The words of a failed-job blocker (kind job_failed): a title, what the runtime said, and the one press. Null for any other blocker. */
function blockerText(/** @type {any} */ b) {
  if (b?.title_code !== 'job_failed') return null;
  const why = b.meta_args?.error || REASON[b.meta_args?.reason] || REASON.failed;
  return { tone: 'err', icon: 'clapper', title: `Video dựng lỗi: ${T.plainTitle(b.title_args?.title) || ''}`.trim(), meta: why, label: b.do?.task_id ? 'Mở việc' : 'Mở phiên', conversation_id: b.do?.conversation_id ?? null };
}

/** One running or waiting job. `stale` is the runtime saying it has heard nothing from the job for a while. */
function jobRow(/** @type {any} */ j, /** @type {any} */ u) {
  const { h, ic, btn, row, tag } = u;
  const title = T.plainTitle(j.title) || j.key;
  if (j.maker === 'factory') return factoryRow(j, u, title);
  if (j.state === 'waiting') {
    return row({ lead: u.sq('', 'clapper'), title, wrap: true, sub: [h('span', null, j.step || 'Chờ máy rảnh: mỗi lần dựng một video')], end: tag('Chờ máy rảnh', 'idle') });
  }
  const stale = j.runtime_state === 'stale';
  const quiet = Number.isFinite(j.quiet_minutes) ? ` · ${T.elapsed(j.quiet_minutes)}` : '';
  const step = j.step || 'Đang dựng video';
  const open = j.conversation_id ? btn('Mở phiên', () => openJob(u, j.conversation_id), { cls: 'quiet', aria: `Mở phiên của việc ${title}`, k: `job:open:${j.key}` }) : null;
  return row({
    lead: h('span', { class: `mk-sq job${stale ? ' stale' : ''}`, title: 'Claude Code đang dựng' }, ic('clapper', 's14')),
    title, wrap: true,
    // A quiet job that never said a step is not given one it did not say.
    sub: [h('span', null, stale ? (j.step ? `Lần cuối: ${j.step}` : 'Chưa báo bước nào') : step)],
    end: h('span', { class: 'mk-jobend' }, stale ? tag(`Không thấy tin${quiet}`, 'wait') : h('span', { class: 'el' }, T.elapsed(j.minutes)), open),
  });
}

/** The jobs that are on now: what waits for the person first, then running, then waiting. Rows from Hôm nay (jobs.rows) and Nội dung (claude_code.rows) have one shape. */
const rank = (/** @type {any} */ j) => (j.phase === 'needs_you' ? 0 : j.canceled ? 3 : j.state === 'running' ? 1 : 2);
/** A video whose work a person closed is said for a day, so it does not just vanish. */
const justClosed = (/** @type {any} */ j) => j.canceled === true && Date.now() - Date.parse(j.ended_at ?? '') < 86_400_000;
const live = (/** @type {any[] | undefined} */ rows) => (rows ?? []).filter(j => j.state === 'running' || j.state === 'waiting' || justClosed(j)).sort((a, b) => rank(a) - rank(b));

/**
 * The rows of Hôm nay › Đang làm that are jobs, in whichever state the read is in: two skeleton rows while it is read
 * again, a "could not read" line with Thử lại, the jobs, or nothing. `retry` re-reads the desk.
 */
function todayRows(/** @type {any} */ v, /** @type {any} */ u, /** @type {{loading: boolean, retry: () => void}} */ o) {
  const { h, ic, btn, skRow } = u;
  if (o.loading) return [skRow(), skRow()];
  if (v?.partial || v?.jobs?.partial) {
    return [h('div', { class: 'mk-row' }, h('div', { class: 'mk-partial grow', role: 'alert' }, ic('x_circle'),
      h('div', { class: 'grow' }, h('b', null, 'Chưa đọc được việc dựng video'), h('span', null, 'Đội vẫn hiện bài đang viết; video đang dựng sẽ hiện khi đọc lại được.')),
      btn('Thử lại', o.retry, { k: 'jobs:retry' })))];
  }
  return live(v?.jobs?.rows).map(j => jobRow(j, u));
}

/** Nội dung: the jobs that are on, as the head of the Đang làm group. */
const contentRows = (/** @type {any} */ cc, /** @type {any} */ u) => live(cc?.rows).map(j => jobRow(j, u));
/** Nội dung with no item yet: the jobs on their own, in a card. */
function jobsCard(/** @type {any} */ cc, /** @type {any} */ u) {
  const rows = contentRows(cc, u);
  return rows.length ? u.card('Đang làm', null, ...rows) : null;
}
return { openJob, openTask, openMaker, blockerText, jobRow, live, todayRows, contentRows, jobsCard };
})();

// ---- src/root-ui.js ----
const __root_ui = (() => {
// Where the team's marketing data lives, drawn under the Thư viện tree ("Nơi lưu"). The desk is told a block from the
// tool ({ok, kind: team|chosen, team, label}); the absolute path is never in that block. It is fetched only when the
// person asks for it (Chép đường dẫn, or opening Đường dẫn), so a path is never drawn unasked. No folder is named in code.
// `u` is the desk's small parts (h, ic, btn, toast, read, soot).
const T = __text;

const KEY = 'soot://settings/setup?key=MARKETING_ROOT';

/** The words of a root block: its heading and the one line under it. */
function rootText(/** @type {any} */ root, /** @type {string | undefined} */ name = undefined) {
  const team = name ? ` ${name}` : '';
  if (!root?.ok) return { head: root?.kind === 'chosen' ? 'Thư mục marketing' : `Thư mục của đội${team}`, line: 'Không đọc được thư mục này.', bad: true };
  if (root.kind === 'chosen') return { head: 'Thư mục bạn chọn', line: `${root.label ? `${root.label}. ` : ''}Máy không sao lưu thư mục này.`, bad: false };
  return { head: `Thư mục của đội${team}`, line: 'Nằm trong dữ liệu máy.', bad: false };
}

/** The "Nơi lưu" block. Null when the tool did not send a root (an older tool): the tree then says nothing about it. */
function rootBlock(/** @type {any} */ root, /** @type {any} */ u) {
  if (!root) return null;
  const { h, ic, btn } = u;
  const x = rootText(root, u.soot?.team?.name);
  /** @type {string | null} */
  let path = typeof root.path === 'string' ? root.path : null;
  const getPath = async () => {
    if (path) return path;
    const v = await u.read('library', { with_path: true });
    path = typeof v?.root?.path === 'string' ? v.root.path : null;
    return path;
  };
  const code = h('code', null, '');
  const disc = h('details', { class: 'mk-disc sup' }, h('summary', null, ic('right', 's12'), 'Đường dẫn'), h('div', null, code));
  const show = async () => {
    try { code.textContent = (await getPath()) ?? 'Chưa đọc được đường dẫn.'; } catch (e) { code.textContent = 'Chưa đọc được đường dẫn.'; }
  };
  disc.addEventListener('toggle', () => { if (disc.open && !code.textContent) show(); });
  const copy = btn('Chép đường dẫn', async () => {
    let p = null;
    try { p = await getPath(); } catch { p = null; }
    if (!p) { u.toast('Chưa đọc được đường dẫn.', 'err'); return; }
    try { await navigator.clipboard.writeText(p); u.toast('Đã chép.'); return; } catch { /* a sandboxed frame: show it instead */ }
    disc.open = true;
    code.textContent = p;
    u.toast('Chưa chép được. Đường dẫn hiện ở dưới: chọn rồi bấm ⌘C.', 'err');
  }, { cls: 'link', icon: 'copy', k: 'root:copy' });
  const change = btn(x.bad ? 'Mở Kho khóa' : 'Đổi thư mục ở Kho khóa', () => u.soot.open(KEY), { cls: 'link', icon: 'key', k: 'root:set' });
  return h('div', { class: 'mk-root', 'data-k': 'root:block' },
    h('div', { class: 'h' }, ic('folder', 's14'), x.head),
    h('span', { class: x.bad ? 'p err' : 'p' }, x.line),
    h('div', { class: 'a' }, x.bad ? null : copy, change),
    x.bad ? null : disc);
}

/** The same place in a sentence, for the sheet's own messages: "thư mục dữ liệu marketing của đội". */
const where = (/** @type {any} */ root) => T.rootWords(root);
return { rootText, rootBlock, where };
})();

// ---- src/review.js ----
const __review = (() => {
// The review window of a scheduled post, as words and states: when it can still be changed (until `lock_at`, which the
// plugin sets `lock_min` before the slot), what the owner's draft changed, and what the Poster did with it once it went
// out. Pure: no DOM, no kit, so the page tests run it in node. The server owns every decision (the lock, the guard,
// the slots); the page only says them and keeps the owner's draft until Lưu.
const M = __model;
const T = __text;

const MIN = 60_000;
/** The desk's defaults, the same numbers the plugin uses when the owner set none. */
const WINDOW = { lead_h: 12, lock_min: 15 };
/** What the owner may set: lead 0–72 hours, lock 5–120 minutes. */
const WINDOW_LIMITS = { lead_h: [0, 72], lock_min: [5, 120] };
const MUSIC = [
  { id: 'auto', label: 'Soot chọn', hint: 'Máy đăng chọn một bài đang thịnh hành hợp video, để nhỏ dưới lời thoại.' },
  { id: 'original', label: 'Nhạc gốc', hint: 'Giữ nguyên âm thanh của video.' },
  { id: 'track', label: 'Bài cụ thể', hint: 'Không tìm thấy bài này thì máy đăng giữ nhạc gốc và ghi lại.' },
];
/** The longest track name the owner may type (the plugin's own limit). */
const TRACK_MAX = 80;

const ms = (/** @type {any} */ v) => (typeof v === 'string' ? Date.parse(v) : typeof v === 'number' ? v : NaN);
const isTikTok = (/** @type {any} */ d) => String((d.plan ?? [])[0]?.channel ?? d.channels?.[0] ?? '').startsWith('tiktok');

/**
 * Where a post is in its window: `open` (editable until lock_at), `locked` (frozen, the Poster takes it next),
 * `publishing`, `posted`, `held` (the guard or a channel stopped it; editable again with a new time), or `none` (not a
 * scheduled post, or a plugin without the window). `left` is whole minutes to the lock while open.
 * @param {any} d an item row or an item view
 * @param {number} now
 */
function phaseOf(d, now) {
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
const slotOf = (/** @type {any} */ d) => d?.review?.slot_at ?? (d?.plan ?? [])[0]?.at ?? null;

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
function rowLock(it, now) {
  const x = phaseOf(it, now);
  if (x.phase === 'open') return { text: `Còn sửa được ${until(x.r.lock_at, now)}${x.left <= 60 ? ` · còn ${x.left} phút` : ''}`, icon: 'pen', tone: x.left <= 60 ? 'wait' : 'idle' };
  if (x.phase === 'locked') return { text: 'Đã khóa · Soot sắp đăng', icon: 'lock', tone: 'idle' };
  if (x.phase === 'held') return { text: 'Máy đăng chặn · sửa rồi chọn giờ mới', icon: 'alert', tone: 'err' };
  return null;
}
/** The short form for a Lịch hôm nay row, where the time is already the row's first column. */
function tlLock(it, now) {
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
function stateWords(d, now) {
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
function postOf(d) {
  const ch = String((d.plan ?? [])[0]?.channel ?? d.posts?.[0]?.channel ?? '');
  if (d.video) return { kind: 'video', channel: ch, text: d.video.tiktok?.caption ?? d.posts?.[0]?.text ?? '', max: d.video.max ?? (isTikTok(d) ? T.CAPTION_LIMIT.tiktok : null), link: d.video.link ?? null, tiktok: isTikTok(d) };
  const p = d.posts?.[0] ?? {};
  return { kind: 'text', channel: p.channel ?? ch, text: p.text ?? '', max: p.max ?? null, link: p.link ?? null, tiktok: false };
}
/** A fresh draft: what is saved now. */
function draftOf(d) {
  const p = postOf(d);
  return { text: p.text, cover: d.video?.cover?.path ?? null, music: { mode: d.video?.music?.mode ?? 'auto', track: d.video?.music?.track ?? '' }, at: null, editing: false, picking: false, timing: false, error: null };
}
/** Which parts of the draft differ from what is saved: ['text', 'cover', 'music', 'at']. */
function changes(draft, d) {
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
function editFields(draft, d) {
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
function textCheck(text, post) {
  const len = [...String(text ?? '')].length;
  const max = post.max ?? null;
  return { len, max, over: max ? Math.max(0, len - max) : 0, link: post.tiktok && /https?:\/\/|www\.|\.com\b|\.vn\b/i.test(String(text ?? '')) };
}
/** A time the owner may pick: at least lock_min + 1 minute from now. Returns the earliest allowed moment. */
const earliest = (/** @type {any} */ d, /** @type {number} */ now) => now + ((d.review?.lock_min ?? WINDOW.lock_min) + 1) * MIN;

// ---------- after it went out ----------

/** The Poster's choice of sound, as the desk says it; null before it went out. */
function musicResult(v) {
  const r = v?.result;
  // A report may carry only some fields (the pin, the cover): say nothing about the sound it did not report.
  if (!r || (!r.mode && !r.track && !r.wanted && r.found === undefined)) return null;
  if (r.found === false && r.mode !== 'original') return r.wanted ? `Nhạc gốc · không thấy “${r.wanted}” trên TikTok` : 'Nhạc gốc · không thấy bài đã chọn trên TikTok';
  if (!r.track) return r.mode === 'original' ? 'Nhạc gốc · bạn chọn' : 'Nhạc gốc · máy đăng không thấy bài nào hợp';
  return `“${r.track}”${r.artist ? ` – ${r.artist}` : ''} · ${r.mode === 'auto' ? 'máy đăng chọn' : 'bạn chọn'}`;
}
/** Where the link went on TikTok: in the pinned comment, or a comment TikTok would not pin. */
function linkResult(v) {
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
const errorWords = (/** @type {any} */ e) => ERR[e?.code] ?? M.errorText(e);

/** A window the owner typed, checked: {ok, value, problem}. */
function windowInput(lead, lock) {
  const a = Number.parseInt(String(lead), 10), b = Number.parseInt(String(lock), 10);
  const [la, lb] = WINDOW_LIMITS.lead_h, [ka, kb] = WINDOW_LIMITS.lock_min;
  if (!(a >= la && a <= lb)) return { ok: false, field: 'lead', problem: `Xếp lịch sớm ${la}–${lb} tiếng.` };
  if (!(b >= ka && b <= kb)) return { ok: false, field: 'lock', problem: `Khóa trước ${ka}–${kb} phút.` };
  if (a * 60 && a * 60 <= b) return { ok: false, field: 'lead', problem: 'Mốc xếp lịch phải sớm hơn giờ khóa.' };
  return { ok: true, value: { lead_h: a, lock_min: b } };
}
return { WINDOW, WINDOW_LIMITS, MUSIC, TRACK_MAX, phaseOf, slotOf, rowLock, tlLock, stateWords, postOf, draftOf, changes, editFields, textCheck, earliest, musicResult, linkResult, errorWords, windowInput };
})();

// ---- src/edit.js ----
const __edit = (() => {
// A scheduled post's review window on its sheet: the caption edited in place on the post card, the cover picked from
// the frames the video was delivered with (or an image of the owner's under the marketing folder), the sound for a
// TikTok video, a new time, and one Lưu that is the owner's approval of that version. After the lock the same places
// read back what goes out; after posting they say which sound the Poster used and where the link went.
// The owner's draft lives on the sheet (s.form.edit) until Lưu or Bỏ thay đổi; a live refresh leaves a dirty sheet
// alone. `u` is the desk's small parts (h, ic, btn, kv, notice, copyBtn, toast, act, load, media, S, redraw): this
// file builds, preview.js and app.js place it.
const M = __model;
const R = __review;
const T = __text;

const now = () => Date.now();
const base = (/** @type {any} */ p) => String(p ?? '').split('/').pop() ?? '';

/** Whether the sheet's item has a review window to draw (any phase but none). */
const owns = (/** @type {any} */ d) => R.phaseOf(d, now()).phase !== 'none';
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
function refocus(/** @type {any} */ was, /** @type {any} */ root) {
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
function stateLine(/** @type {any} */ d, /** @type {any} */ u) {
  const x = R.stateWords(d, now());
  if (!x) return null;
  const { h, ic } = u;
  return h('div', { class: `mk-pvstate ${x.tone}`, role: 'status' }, ic(x.icon, 's14'), h('b', null, x.head), x.rest ? h('span', { class: 'muted' }, `· ${x.rest}`) : null);
}
/** The quiet lock line of a row in Sắp lên: null when the item has no window (the row keeps its own line). */
function rowLine(/** @type {any} */ it, /** @type {any} */ u) {
  const x = R.rowLock(it, now());
  return x ? u.h('span', { class: `mk-lock ${x.tone}` }, u.ic(x.icon, 's12'), x.text) : null;
}
/** A Lịch hôm nay row's tag for a post in its window, or null. */
const tlLabel = (/** @type {any} */ t) => R.tlLock(t, now());

/** Why the post is held, at the top of its sheet, with what to do. */
function heldNotice(/** @type {any} */ d, /** @type {any} */ u) {
  if (phase(d) !== 'held') return null;
  return u.notice('partial', 'x_circle', 'Máy đăng chặn bài này', `${d.review.refusal.reason} Sửa chỗ đó và chọn giờ mới.`);
}

// ---------- the caption on the post card ----------

/**
 * The card's edit parts: null when the post cannot change now; otherwise {editing, area, count, onEdit}. While
 * editing, `area` takes the caption's place on the card, the count follows the typing, and a refusal sits under it.
 */
function caption(/** @type {any} */ d, /** @type {any} */ u) {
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
function coverName(/** @type {any} */ d, /** @type {any} */ path) {
  if (!path) return 'Khung đầu (TikTok tự lấy)';
  const c = (d.video?.covers ?? []).find((/** @type {any} */ x) => x.path === path);
  return c ? label(c) : `Ảnh của bạn · ${base(path)}`;
}
/** The cover the player stands in with: the draft's choice while the window is open. */
function posterOf(/** @type {any} */ d, /** @type {any} */ u) {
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
function covers(/** @type {any} */ d, /** @type {any} */ u) {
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
 * "Ảnh của bạn": images already in the post's folder of the marketing folder, or a path typed there. The app has no file
 * upload for a piece, so the owner puts the image in the folder and picks it here.
 */
function ownPicker(/** @type {any} */ d, /** @type {any} */ u) {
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
function music(/** @type {any} */ d, /** @type {any} */ u) {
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
function when(/** @type {any} */ d, /** @type {any} */ u) {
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
function pinNote(/** @type {any} */ d) {
  if (phase(d) === 'none') return null;
  return phase(d) === 'posted' ? R.linkResult(d.video) : 'sẽ ghim ở bình luận';
}

/** The facts a sheet adds for a post in its window: the cover, once it cannot change. */
function facts(/** @type {any} */ d, /** @type {any} */ u) {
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
function refusedNotice(/** @type {any} */ d, /** @type {any} */ u) {
  const s = u.S.sheet;
  const x = s?.form.edit;
  // The lock can also pass on this clock while the owner types: the draft is not saved, and the sheet says so.
  const late = !!x && s.form.dirty && phase(d) === 'locked';
  if (x?.error?.where !== 'sheet' && !late) return null;
  const { btn } = u;
  const keep = x.text !== R.postOf(d).text ? u.copyBtn(x.text, 'Chép chữ mới', 'ed:keep', '') : null;
  if (late || x.error.code === 'locked') return u.notice('warn', 'lock', 'Chưa lưu: bài đã khóa', `Soot đăng bản đã duyệt trước đó lúc ${M.hm(R.slotOf(d))}. Không muốn bản đó lên thì bấm Dừng, không đăng.`, keep);
  return u.notice('warn', 'refresh', 'Chưa lưu: bài vừa đổi', 'Đội vừa sửa bài này. Tải lại để xem bản mới rồi sửa tiếp.', [keep, btn('Tải lại', () => { u.S.sheet.form = {}; u.redraw(); u.load({ quiet: true }); }, { k: 'ed:reloadpost' })].filter(Boolean));
}

/**
 * The sheet's foot for a post in its window. Clean: the foot the sheet already has, with a note that says what Lưu
 * means. Dirty: Bỏ thay đổi and Lưu bản này take its place (nothing else moves). Locked: the reason, and Dừng stays
 * until the Poster takes the post.
 */
function foot(/** @type {any} */ d, /** @type {any[]} */ rows, /** @type {any} */ u) {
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
return { owns, refocus, stateLine, rowLine, tlLabel, heldNotice, caption, coverName, posterOf, covers, ownPicker, music, when, pinNote, facts, refusedNotice, foot };
})();

// ---- src/remote-video.js ----
const __remote_video = (() => {
// A video another machine's factory made: its file is not here, so the player and the hand-off say where it is and open the
// factory's work, and the comment to post under it is there to copy. `u` is the desk's small parts (app.js). What the
// factory said (path, comment) is its text: shown, never followed.
const J = __jobs_ui;

const openBtn = (/** @type {any} */ r, /** @type {any} */ u, /** @type {string} */ k) => (r.task ? u.btn('Mở việc của xưởng', () => J.openTask(u, r.task), { icon: 'right', k }) : null);

/** Where the file is, in words. */
const whereText = (/** @type {any} */ r) => `File ở máy ${r.machine}, nơi xưởng dựng video. Soot không chép file giữa hai máy.`;

/** The player's place. */
const inFrame = (/** @type {any} */ r, /** @type {any} */ u, /** @type {any} */ why) => why(u.ic('video'), `Video nằm ở máy ${r.machine}`, 'Xem và lấy file trên máy đó.', openBtn(r, u, 'pv:remote'));

/** The step "Chọn file video" of the hand-off. */
function fileStep(/** @type {any} */ r, /** @type {any} */ u) {
  const { h, copyBtn } = u;
  return h('li', null, h('div', { class: 'grow' }, h('b', null, `Lấy file video ở máy ${r.machine}`),
    h('span', null, r.file ? `${whereText(r)} Đường dẫn trên máy đó: ${r.file}` : `${whereText(r)} ${r.unread ? 'Xưởng không ghi rõ chú thích và chỗ để file: mở việc để xem.' : 'Mở việc để xem file nằm ở đâu.'}`),
    h('div', { class: 'row' }, r.file ? copyBtn(r.file, 'Chép đường dẫn', 'cp:video') : null, openBtn(r, u, 'tk:task'))));
}

/** The comment to post under the video (the campaign's link), when the factory wrote one. */
const commentStep = (/** @type {any} */ r, /** @type {any} */ u) => (r?.first_comment ? u.h('li', null, u.h('div', { class: 'grow' }, u.h('b', null, 'Ghim bình luận đầu'), u.h('span', null, r.first_comment), u.h('div', null, u.copyBtn(r.first_comment, 'Chép bình luận', 'cp:comment')))) : null);
return { whereText, inFrame, fileStep, commentStep };
})();

// ---- src/videos.js ----
const __videos = (() => {
// The Video tab and what a picture post adds to a video's sheet. The tab answers two things at a glance: which videos wait
// for the person to post, and how the posted ones did. Each episode is its own cover; the bytes come through soot.media.
// `u` is the desk's small parts (app.js). `v` is page_view {view: "videos"}.
const M = __model;
const T = __text;
const J = __jobs_ui;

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
function cardLine(/** @type {any} */ it, /** @type {number} */ now) {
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

function view(/** @type {any} */ v, /** @type {any} */ u) {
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
function gallery(/** @type {any} */ d, /** @type {any} */ u) {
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
function orderBlock(/** @type {any} */ d, /** @type {any} */ u) {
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
function deleteButton(/** @type {any} */ d, /** @type {any} */ u) {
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
return { cardLine, view, gallery, orderBlock, deleteButton };
})();

// ---- src/preview.js ----
const __preview = (() => {
// The preview of a post as it will go out: for a video, the player beside the post card (caption, account, facts), the
// opening-line test and one way back ("Gửi lại sửa"); for a text post, the post card. Bytes are asked for only when the
// person presses play (soot.media, read in ranges by the host, 1 GB at most); until then the cover stands in. A frame
// outlives the sheet's redraws (a redraw would stop the video), so one controller per open video keeps its own element.
// `u` is the desk's small parts (h, ic, btn, kv, cm, link, copyBtn, toast, ask, soot, media, S, ctx, redraw): this
// file builds, app.js wires. No account or channel is named here: every name comes from the item.
const M = __model;
const T = __text;
const J = __jobs_ui;
const { frameOf } = __media;
const E = __edit;
const Far = __remote_video;
const V = __videos;

const SVG = 'http://www.w3.org/2000/svg';
const KEY = 'soot://settings/setup?key=MARKETING_ROOT';
/** Frames with no playable video: the cover dims and the reason sits on it. */
const OFF = new Set(['failed', 'missing', 'refused', 'big', 'down', 'loading', 'remote']);
/** The notes sent back: the most the app's card takes. */
const NOTE_MAX = 500;

/** @type {Map<string, any>} */
const frames = new Map();

/** Whether a video is playing now: the desk then leaves the sheet alone on a live refresh. */
const playing = () => [...frames.values()].some(f => f.playing());
/** The sheet closed (or went to another item): stop and let the video's memory go. */
function release(/** @type {any} */ u) {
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
function jobOf(/** @type {any} */ d, /** @type {any} */ u) {
  const rows = [...(u.S.views?.today?.jobs?.rows ?? []), ...(u.S.views?.content?.claude_code?.rows ?? [])];
  return rows.find((/** @type {any} */ j) => (j.posts ?? []).includes(d.ref)) ?? null;
}
/** approval | handoff | making | failed | weak | other, from the item and its job. */
function kindOf(/** @type {any} */ d, /** @type {any} */ job) {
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
function card(/** @type {any} */ u, /** @type {{who: string, via: string, text: string | null, len: number | null, max: number | null, copy: string | null, copyK: string, empty?: string, link?: string | null, pinned?: string | null, edit?: any}} */ c) {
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
function videoTop(/** @type {any} */ d, /** @type {any} */ u) {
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
const problemOf = (/** @type {any} */ d) => (frames.get(d.ref)?.problem ?? (d.video && !d.video.media && !d.video.pictures?.length && !d.video.remote && d.state !== 'drafting' ? 'missing' : null));

/**
 * Nguyên văn of an item's posts. Several channels stay side by side; one post is shown as the post card, with its state
 * and the time it goes out.
 */
function postsBlock(/** @type {any} */ d, /** @type {any} */ u) {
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
function thumb(/** @type {any} */ it, /** @type {any} */ u) {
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
function footFor(/** @type {any} */ s, /** @type {any} */ d, /** @type {any[]} */ foot, /** @type {any} */ u) {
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
return { playing, release, jobOf, kindOf, card, videoTop, problemOf, postsBlock, thumb, footFor };
})();

// ---- src/settings-ui.js ----
const __settings_ui = (() => {
// The desk's posting settings: a channel's rhythm (Nhịp đăng, in the channel's sheet) and the review window every
// scheduled post has (Trước giờ đăng, on Kênh đăng): how long before its slot a post is scheduled, and how many minutes
// before the slot it stops taking changes. Both are saved by the plugin (page_action rules / review_window), which says
// what was kept. `u` is the desk's small parts (h, ic, btn, kv, card, row, sq, toast, act, load, redraw): this file
// builds, app.js places it. Moved out of app.js as is (Nhịp đăng) so app.js does not grow.
const M = __model;
const R = __review;

/** Nhịp đăng of a blog, X or Facebook channel: what it is, and Sửa opens the fields in place. */
function rulesBlock(/** @type {any} */ s, /** @type {any} */ d, /** @type {any} */ u) {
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
function windowCard(/** @type {any} */ v, /** @type {any} */ u) {
  const w = v.publishers?.window;
  if (!w) return null;
  const { h, ic, btn, kv, card } = u;
  const lead = w.lead_h ?? R.WINDOW.lead_h, lock = w.lock_min ?? R.WINDOW.lock_min;
  const say = h('p', { class: 'mk-fine' }, 'Tới giờ khóa, bài không đổi nữa để Soot đăng đúng bản bạn thấy.');
  if (!W.open) {
    return card('Trước giờ đăng', btn('Sửa', () => { Object.assign(W, { open: true, lead: String(lead), lock: String(lock), bad: null, problem: '' }); u.redraw(); document.getElementById('w-lead')?.focus(); }, { cls: 'link', k: 'window:edit' }),
      h('div', { class: 'mk-wbody' }, kv([['Xếp lịch', lead ? `sớm ${lead} tiếng trước giờ đăng` : 'Ngay khi duyệt'], ['Khóa sửa', `${lock} phút trước giờ đăng`]]), say));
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
return { rulesBlock, windowCard };
})();

// ---- src/campaigns.js ----
const __campaigns = (() => {
// The desk's Chiến dịch tab: the list, a campaign's sheet and "Tạo chiến dịch", drawn with the desk's parts (u). Reads
// are page_view {page: 'campaigns'}; the one write is the campaign_save op.
const M = __model;
const C = __campaign_model;

/** The list, or one campaign with its links and numbers. */
function read(/** @type {any} */ u, /** @type {string} */ campaign = '') {
  return u.soot.view('view', { args: campaign ? { page: 'campaigns', campaign } : { page: 'campaigns' } }).then(M.output);
}

function view(/** @type {any} */ v, /** @type {any} */ u) {
  const { h, ic, btn, row, S } = u;
  if (v.empty) {
    return h('section', null, h('div', { class: 'mk-emptystate' },
      h('h2', null, 'Chưa có chiến dịch nào'),
      h('p', null, 'Chiến dịch gom các bài có chung một mục tiêu, như bán bánh Tết. Đội viết bài, bạn thấy đã đi tới đâu.'),
      btn('Tạo chiến dịch', () => u.openSheet('campaign-new', null), { cls: 'primary', icon: 'plus', k: 'campaign:first' })));
  }
  const kids = [];
  for (const p of C.PHASES) {
    const items = v.items.filter(c => c.phase === p.id);
    if (!items.length) continue;
    const shown = p.id === 'done' && !S.more.campaigns ? items.slice(0, C.DONE_SHOWN) : items;
    kids.push(h('div', { class: 'mk-group' }, ic(p.icon, 's12'), `${p.label} · ${items.length}`),
      ...shown.map(c => row({ title: c.name, sub: C.rowSub(c), wrap: true, k: `campaign:${c.id}`, onClick: () => u.openSheet('campaign', c.id) })));
    if (items.length > shown.length) kids.push(h('div', { class: 'mk-more' }, btn(`Xem ${items.length - shown.length} chiến dịch nữa`, () => { S.more.campaigns = true; u.renderMain(); }, { cls: 'link', k: 'campaign:more' })));
  }
  return h('section', { class: 'mk-card' }, ...kids);
}

function loading(/** @type {any} */ u) {
  const { h, skRow } = u;
  return h('section', { class: 'mk-card', 'aria-busy': 'true', 'aria-label': 'Đang mở chiến dịch' },
    h('div', { class: 'mk-group' }, h('span', { class: 'mk-sk w20 h10' })), skRow(), skRow(), skRow());
}

/** A campaign_save from the sheet of a saved campaign: true once the tool answered. */
async function save(/** @type {any} */ s, /** @type {any} */ campaign, /** @type {any} */ button, /** @type {any} */ u) {
  return u.act('campaign_save', { campaign }, button);
}

function sheet(/** @type {any} */ s, /** @type {any} */ u) {
  const { h, ic, btn, row, cm, tag, notice } = u;
  const d = s.data, c = d.campaign, f = s.form;
  const failed = d.read && !d.read.ok;
  const pct = C.goalPct(c.goal);
  const unit = C.GOAL_UNIT[c.goal.metric];
  const body = [h('div', { class: 'mk-sec' }, h('h3', null, 'Mục tiêu'),
    h('div', { class: 'mk-goal' }, h('div', { class: 'v num' }, `${C.goalValue(c.goal)} `, h('small', null, unit)),
      // A <progress>, not a sized box: the frame's CSP allows no style from the page.
      pct === null ? null : h('progress', { max: '100', value: String(pct), 'aria-label': `${C.goalValue(c.goal)} ${unit}` }),
      h('p', { class: 'mk-fine' }, C.goalFine(c, d.totals))))];
  if (failed) body.push(notice('partial', 'x_circle', 'Chưa đọc được số đăng ký và lượt bấm', C.readWhy(d.read)));
  else if (d.counts && !d.read && c.phase !== 'planned') body.push(notice('plain', 'info', 'Chưa có số đăng ký và lượt bấm', 'Số tự về sau lần đếm tới.'));
  // One row per channel: its link, and its own numbers once there is more than one channel to compare.
  const rows = d.rows.map(r => {
    const url = d.links.find(l => l.channel === r.channel)?.url;
    const copy = url ? u.copyBtn(url, 'Chép link', `campaign:copy:${r.channel}`) : null;
    copy?.setAttribute('aria-label', `Chép link ${r.label}`);
    return row({ lead: cm(C.platformOf(r.channel)), title: r.label, sub: d.rows.length > 1 ? C.channelSub(r, d.counts) : null, wrap: true,
      end: url ? [copy, btn('', () => u.soot.open(url), { cls: 'ico', icon: 'ext', aria: `Mở link ${r.label}`, title: 'Mở link', k: `campaign:open:${r.channel}` })] : null });
  });
  body.push(h('div', { class: 'mk-sec' }, h('h3', null, ic('link', 's12'), d.links.length ? 'Link của chiến dịch' : 'Kênh'), h('div', { class: 'mk-plan' }, ...rows),
    d.links.length ? h('p', { class: 'mk-fine' }, 'Đội tự gắn link vào bài. Bạn tự đăng thì chép link của kênh đó.') : null));
  if (d.counts) {
    body.push(h('details', { class: 'mk-support', open: f.tokensOpen ? '' : null, ontoggle: (/** @type {any} */ e) => { f.tokensOpen = e.target.open; } },
      h('summary', null, 'Lượng AI đã dùng'), h('p', { class: 'mk-fine' }, C.tokenLine(c))));
  }
  return { title: c.name, sub: [tag(c.phase_label, c.phase === 'running' ? 'ok' : 'idle'), h('span', null, '·'), h('span', null, C.dayRange(c.starts, c.ends))], body, foot: foot(s, u), w: 'w520' };
}

/** Stop or ask while it runs, resume once stopped, nothing once done. */
function foot(/** @type {any} */ s, /** @type {any} */ u) {
  const { h, btn, S } = u;
  const d = s.data, c = d.campaign, f = s.form;
  if (c.phase === 'done') return null;
  if (c.phase === 'stopped') {
    const resume = btn('Chạy lại', async () => {
      if (!(await save(s, C.campaignAgain(c, { state: 'active' }), resume, u))) return;
      u.toast('Chiến dịch chạy lại.');
      u.load({ quiet: true });
    }, { cls: 'primary', icon: 'play', k: 'campaign:resume' });
    return [h('span', { class: 'note' }), resume];
  }
  const stop = btn('Dừng chiến dịch', () => u.armed(`campaign:${c.id}`, stop, 'Dừng chiến dịch', async () => {
    if (!(await save(s, C.campaignAgain(c, { state: 'stopped' }), stop, u))) return;
    u.toast('Đã dừng chiến dịch. Bài đã đăng hoặc đã lên lịch vẫn giữ nguyên.');
    u.load({ quiet: true });
  }), { cls: 'quiet mk-sf-left', icon: 'stop', k: 'campaign:stop' });
  const key = `ask-campaign:${c.id}`;
  const write = btn(f.asked ? 'Đã nhờ đội' : 'Nhờ đội viết bài', async () => {
    if (S.busy[key]) return;
    S.busy[key] = true;
    write.disabled = true;
    // One id until the app has taken the ask (or refused it): a retry after a lost answer is the same request.
    const rid = S.rids[key] ?? (S.rids[key] = M.requestId('camp'));
    let taken = false;
    try {
      await u.ask(C.writeAsk(c, d.links), 'Đã nhờ đội viết. Bài xong nằm ở Nội dung, chờ bạn duyệt.', {
        request_id: rid,
        started: () => { taken = true; delete S.rids[key]; delete S.busy[key]; f.asked = true; if (S.sheet === s) u.redraw(); },
      });
    } catch (e) {
      // A run that failed after the app took it is told in the team's talk; the button has nothing left to say.
      if (taken) return;
      if (!M.unknownOutcome(e)) delete S.rids[key];
      delete S.busy[key];
      if (S.sheet === s) u.redraw();
    }
  }, { cls: 'primary', icon: 'send', disabled: f.asked || S.busy[key], k: 'campaign:write' });
  return [stop, write];
}

function createSheet(/** @type {any} */ s, /** @type {any} */ u) {
  const { h, btn, S } = u;
  const d = s.data, f = s.form;
  if (!f.metric) Object.assign(f, C.newCampaign(d.choices, { counts: d.counts, landing: u.soot.team?.site || '' }));
  const field = (/** @type {string} */ id, /** @type {string} */ label, /** @type {any} */ control, /** @type {string | null} */ hint = null) =>
    h('div', { class: 'mk-field' }, h('label', { for: id }, label), control, hint ? h('span', { class: 'hint' }, hint) : null);
  const input = (/** @type {string} */ id, /** @type {string} */ key, /** @type {any} */ o = {}) => {
    const el = h('input', { id, type: o.type ?? 'text', maxlength: o.max, inputmode: o.mode, placeholder: o.ph, 'aria-label': o.aria, autocomplete: 'off' });
    el.value = f[key];
    el.addEventListener('input', () => { f[key] = el.value; });
    return el;
  };
  let unit = h('span', null, C.GOAL_UNIT.published);
  if (d.counts) {
    unit = h('select', { id: 'c-metric', 'aria-label': 'Đơn vị mục tiêu' }, ...C.goalsFor(true).map(([v, l]) => h('option', { value: v, selected: f.metric === v }, l)));
    unit.value = f.metric;
    unit.addEventListener('change', () => { f.metric = unit.value; });
  }
  const channels = h('div', { class: 'mk-checks', role: 'group', 'aria-label': 'Lên kênh nào' }, ...d.choices.map((c, i) => {
    const b = btn(c.label, () => {
      f.channels = f.channels.includes(c.id) ? f.channels.filter(x => x !== c.id) : [...f.channels, c.id];
      u.redraw();
    }, { pressed: f.channels.includes(c.id), k: `campaign:ch:${c.id}` });
    if (i === 0) b.setAttribute('id', 'c-channels');
    return b;
  }));
  const body = [
    field('c-name', 'Tên', input('c-name', 'name', { max: '120', ph: 'Bánh Tết 2027' })),
    field('c-target', 'Mục tiêu', h('div', { class: 'mk-goalset' }, input('c-target', 'target', { mode: 'numeric', ph: '12' }), unit)),
    h('div', { class: 'mk-field' }, h('span', { class: 'lb' }, 'Lên kênh nào'), channels),
    h('div', { class: 'mk-pair' }, field('c-starts', 'Từ ngày', input('c-starts', 'starts', { type: 'date' })), field('c-ends', 'Đến ngày', input('c-ends', 'ends', { type: 'date' }))),
    field('c-landing', 'Trang khách sẽ tới (không bắt buộc)', input('c-landing', 'landing', { mode: 'url', ph: 'tiembanh.vn' }), 'Mỗi kênh có một link riêng tới trang này.'),
  ];
  if (d.counts) {
    body.push(h('details', { class: 'mk-support', open: f.more ? '' : null, ontoggle: (/** @type {any} */ e) => { f.more = e.target.open; } }, h('summary', null, 'Thêm'),
      field('c-budget', 'Giới hạn AI (token)', input('c-budget', 'budget', { mode: 'numeric', ph: 'Không giới hạn' }), 'Đội báo bạn khi dùng tới 80%.')));
  }
  const send = btn('Tạo chiến dịch', async () => {
    const bad = C.campaignProblem(f);
    if (bad) { u.toast(bad.text, 'err'); u.find(`#${bad.field}`)?.focus(); return; }
    const out = await u.act('campaign_save', { campaign: C.campaignBody(f) }, send, {
      onError: (/** @type {any} */ e) => {
        if (e?.code !== 'conflict') return false;
        u.toast('Đã có chiến dịch tên gần giống. Đặt tên khác.', 'err');
        u.find('#c-name')?.focus();
        return true;
      },
    });
    if (!out) return;
    u.toast('Đã tạo chiến dịch.');
    if (S.sheet === s) u.openSheet('campaign', out.id);
    u.load({ quiet: true });
  }, { cls: 'primary', k: 'campaign:save' });
  return { title: 'Tạo chiến dịch', sub: null, body, foot: [h('span', { class: 'note' }), send], w: 'w520' };
}
return { read, view, loading, sheet, createSheet };
})();

// ---- src/setup-sheet.js ----
const __setup_sheet = (() => {
// "Bắt đầu marketing" (P2): the team's one setup, in a sheet drawn with the desk's parts (u).
const M = __model;

const title = (/** @type {any} */ S) => (S.summary?.setup?.saved ? 'Sửa phần khai báo' : 'Bắt đầu marketing');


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
function sheet(/** @type {any} */ s, /** @type {any} */ u) {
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
return { title, sheet };
})();

// ---- src/app.js ----
const __app = (() => {
// The Marketing desk (the plugin's `desk` rail mini app). Every read is a
// soot.view of page_view; every write is a soot.action of page_action from a
// press; a new piece of work goes to the team's general Soot with soot.ask. Approving is
// never drawn here: "Duyệt…" opens the app's own approval card
// (soot://needs/approve/<id>), and a browser sign-in opens Cài đặt › Trình
// duyệt. The approvals the mini app's query returns are passed back to every
// view, so the desk and Cần bạn agree on what waits. DOM is built with
// soot.el (text stays text); the frame CSP allows no inline script or style.
const M = __model;
const { icon } = __icons;
const T = __text;
const J = __jobs_ui;
const R = __root_ui;
const V = __videos;
const P = __preview;
const Far = __remote_video;
const { createMedia } = __media;
const E = __edit;
const G = __settings_ui;
const Camp = __campaigns;
const Setup = __setup_sheet;

const soot = /** @type {any} */ (window).soot;
const h = soot.el;
const ic = icon;
const root = /** @type {HTMLElement} */ (document.getElementById('app'));
const mainHost = h('div', { class: 'mk-host' });
const sheetHost = h('div', { class: 'mk-sheet-host' });
const toastHost = h('div', { class: 'mk-toast-host', 'aria-live': 'polite' });
root.replaceChildren(mainHost, sheetHost, toastHost);

const S = {
  tab: 'today', stage: /** @type {string | null} */ (null),
  summary: /** @type {any} */ (null), views: /** @type {Record<string, any>} */ ({}), error: /** @type {any} */ (null), tabError: /** @type {any} */ (null),
  approvals: /** @type {any[] | null} */ (null), cards: /** @type {number | null} */ (null), approvalsWhy: /** @type {string | null} */ (null),
  lib: { node: /** @type {string | null} */ (null), pane: 'list', detail: /** @type {any} */ (null), error: /** @type {any} */ (null), loading: false },
  week: /** @type {string | null} */ (null), more: { blockers: false, campaigns: false }, olderLive: false,
  sheet: /** @type {any} */ (null), toast: /** @type {any} */ (null),
  busy: /** @type {Record<string, boolean>} */ ({}), rids: /** @type {Record<string, string>} */ ({}), arm: /** @type {Record<string, number>} */ ({}), seq: 0, sumSeq: 0,
};
const ctx = () => ({ now: Date.now(), hubless: S.summary?.mode === 'hubless' || hubSource()?.error === 'not_configured' });
/** P2: what the team can do, as the desk last learned it (null = not known yet). */
const ability = (k) => S.summary?.abilities?.[k] ?? null;
const toLead = (text) => soot.open(`soot://new?text=${encodeURIComponent(text)}`);
const NOTE_ASKED = 'Đã nhờ đội. Trả lời nằm ở Trò chuyện của đội.';
/** A new item's ask: the person's short words, and the whole instruction for the team. The same input every resend. */
const itemAsk = (o, ref) => ({ text: o.ask_words, data: { ref, instruction: o.ask_text } });
const VIEW_OF = { today: 'today', content: 'content', videos: 'videos', channels: 'channels', library: 'library', numbers: 'numbers' };

// ---------- small parts ----------

/** A button: always type=button (the frame has no forms). */
function btn(label, onclick, o = {}) {
  return h('button', { type: 'button', class: o.cls, onclick, disabled: o.disabled, 'aria-pressed': o.pressed === undefined ? null : String(o.pressed), 'aria-label': o.aria, 'data-k': o.k, title: o.title },
    o.icon ? ic(o.icon, o.iconCls ?? 's14') : null, label);
}
const platforms = (list) => (list ?? []).map(p => ({ ...M.CH, youtube: 'YouTube', instagram: 'Instagram' })[p] ?? p).join(', ') || '—';
const link = (label, href, o = {}) => btn(label, () => soot.open(href), { cls: o.cls ?? 'link', icon: o.icon ?? 'ext', k: o.k });
function cm(ch, off) {
  return h('span', { class: off ? 'mk-cm off' : 'mk-cm', title: M.CH[ch] ?? ch }, ch === 'blog' ? ic('file', 's12') : ch === 'community' ? ic('users', 's12') : ch === 'newsletter' ? ic('mail', 's12') : M.CHM[ch] ?? ch.slice(0, 1).toUpperCase());
}
const sq = (tone, name) => h('span', { class: `mk-sq ${tone ?? ''}` }, ic(name, 's14'));
const tag = (text, tone) => (text ? h('span', { class: `mk-tag ${tone ?? 'idle'}` }, text) : null);
/** A list row; with onClick it is a button-like row (Enter and Space press it). */
function row({ lead, title, sub, end, onClick, wrap = false, cls = '', k }) {
  return h('div', { class: `mk-row ${onClick ? 'click' : ''} ${cls}`, role: onClick ? 'button' : null, tabindex: onClick ? '0' : null, onclick: onClick, 'data-k': k },
    lead,
    h('div', { class: 'main' },
      h('div', { class: wrap ? 'ttl wrap' : 'ttl' }, title),
      sub === null || sub === undefined || sub === '' ? null : h('div', { class: wrap ? 'sub wrap' : 'sub' }, ...(Array.isArray(sub) ? sub : [h('span', null, sub)]))),
    end === undefined ? (onClick ? h('div', { class: 'end' }, ic('right', 's14')) : null) : h('div', { class: 'end' }, end, onClick ? ic('right', 's14') : null));
}
const emptyRow = (text) => h('div', { class: 'mk-row' }, h('div', { class: 'main' }, h('div', { class: 'sub wrap' }, h('span', null, text))));
const card = (title, right, ...kids) => h('section', { class: 'mk-card' }, h('div', { class: 'mk-ch' }, h('span', null, title), h('span', { class: 'sp' }), right), ...kids);
function notice(kind, iconName, title, text, action) {
  return h('div', { class: kind === 'partial' ? 'mk-partial' : kind === 'plain' ? 'mk-notice plain' : kind === 'warn' ? 'mk-notice warn' : 'mk-notice', role: kind === 'partial' ? 'alert' : 'status' },
    ic(iconName), h('div', { class: 'grow' }, title ? h('b', null, title) : null, text ? h('span', null, text) : null), action);
}
const support = (pairs) => h('details', { class: 'mk-support' }, h('summary', null, 'Chi tiết kỹ thuật'),
  h('dl', null, ...pairs.filter(p => p[1] !== null && p[1] !== undefined && p[1] !== '').flatMap(([k, v]) => [h('dt', null, k), h('dd', null, String(v))])));
const kv = (pairs) => h('dl', { class: 'mk-kv' }, ...pairs.filter(p => p[1] !== null && p[1] !== undefined && p[1] !== '').flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)]));
const skRow = () => h('div', { class: 'mk-row' }, h('span', { class: 'mk-sk sq' }), h('div', { class: 'main' }, h('span', { class: 'mk-sk w70 h13' }), h('span', { class: 'mk-sk w45 h10 mt' })));

// ---------- data ----------

async function readApprovals() {
  try {
    const out = await soot.view('approvals');
    S.approvalsWhy = null;
    return M.compactApprovals(out);
  } catch (e) {
    // An older host has no approval query; a member may not read it. The desk then says it could not read them.
    S.approvalsWhy = e?.code ?? 'failed';
    return null;
  }
}
/** The team's open Cần bạn cards, as a count; null on an older host or when it cannot be read (the desk then counts only its own). */
async function readCards() {
  try { return M.cardCount(await soot.view('team_waits')); } catch { return null; }
}
const read = (view, opts = {}) => soot.view('view', { args: M.viewBody(view, { cards: S.cards ?? undefined, ...opts }, S.approvals) }).then(M.output);
/** The desk's small parts, for the modules that build the jobs, root and preview parts (they never reach into this file). */
const U = { soot, h, ic, btn, row, sq, cm, tag, kv, card, notice, skRow, link, copyBtn, toast, ask, read, act, load, close: () => closeSheet(), S, ctx, media: createMedia(soot), redraw: () => renderSheet(), renderMain, openSheet, loadTab: () => loadTab(), armed, libSource, find: (sel) => sheetHost.querySelector(sel) };
function tabOpts(tab) {
  if (tab === 'content') return { stage: S.stage ?? undefined, ...(S.stage === 'live' && S.olderLive ? { live: 'all' } : {}) };
  if (tab === 'numbers') return { week: S.week ?? undefined };
  if (tab === 'videos') return { folder: S.videoFolder ?? undefined };
  return {};
}

/**
 * The open tab's read and, when asked, the header: {view?, summary?, error?}. One read carries both, except Chiến dịch:
 * it is a page read of its own, so its header is a second one.
 */
async function readTab(tab, header) {
  if (tab === 'campaigns') {
    const [view, summary] = await Promise.allSettled([Camp.read(U), header ? read('summary') : null]);
    return { view: view.value, summary: summary.value, error: view.reason ?? summary.reason };
  }
  try {
    const { summary, ...view } = await read(VIEW_OF[tab], header ? { ...tabOpts(tab), with_summary: true } : tabOpts(tab));
    return { view, summary };
  } catch (error) { return { error }; }
}
/** Read the summary and the open tab (and refresh an open sheet); quiet keeps what is drawn while it reads. */
async function load({ quiet = false } = {}) {
  const seq = ++S.seq;
  if (!quiet) { S.error = null; S.tabError = null; renderMain(); }
  [S.approvals, S.cards] = await Promise.all([readApprovals(), readCards()]);
  const tab = S.tab;
  // One read for the header and the open tab: the hub counts every call against the plugin's budget.
  const { view, summary, error } = await readTab(tab, true);
  if (error && seq === S.seq) { S.error = error; if (!view) S.tabError = error; }
  // Another read may have begun meanwhile (a tab pressed, the live refresh after a save): the header of this one still
  // counts unless a later read already drew its own. Dropped, a setup just saved read as never made.
  if (summary && seq > S.sumSeq) { S.summary = summary; S.sumSeq = seq; S.error = null; }
  if (seq !== S.seq) return renderMain();
  if (view) {
    if (!summary) S.error = error ?? { code: 'unsupported' };
    S.views[tab] = view;
    S.tabError = null;
    if (tab === 'library' && S.lib.node) await loadNode(S.lib.node, { quiet: true });
  }
  // Someone is writing in the page itself (a brand sheet): what this read brought is drawn at the next one.
  if (!(quiet && document.activeElement?.tagName === 'TEXTAREA' && mainHost.contains(document.activeElement))) renderMain();
  await refreshSheet();
}
/** Switch tab: draw at once from what was read, then read it again. */
async function loadTab() {
  const seq = ++S.seq;
  const tab = S.tab;
  S.tabError = null;
  renderMain();
  // Pressed before the desk was first read: this read brings the header too.
  const { view, summary, error } = await readTab(tab, !S.summary);
  if (view) S.views[tab] = view;
  if (summary && seq > S.sumSeq) { S.summary = summary; S.sumSeq = seq; S.error = null; }
  if (error && seq === S.seq) { if (!view) S.tabError = error; if (!S.summary) S.error = error; }
  if (seq !== S.seq) return;
  if (tab === 'library' && S.views.library) {
    // Keep the node the founder had open; the first node of the tree otherwise.
    const node = S.lib.node ?? S.views.library.tree?.[0]?.id;
    if (node) await loadNode(node, { quiet: true });
  }
  renderMain();
}
async function loadNode(node, { quiet = false } = {}) {
  S.lib.node = node;
  if (!quiet) { S.lib.loading = true; S.lib.error = null; renderMain(); }
  try {
    const out = await read('library', { node });
    if (S.lib.node !== node) return;
    S.lib.detail = out.detail ?? null;
    S.lib.error = null;
  } catch (e) { if (S.lib.node === node) S.lib.error = e; }
  S.lib.loading = false;
  if (!quiet) renderMain();
}

// ---------- writes ----------

/**
 * One page_action from a press. The request id is kept per intent until the
 * outcome is known, so a retry after a lost answer sends the same id and the
 * runtime replays its receipt instead of acting twice.
 */
async function act(op, fields, button, o = {}) {
  const key = M.intentKey(op, fields);
  if (S.busy[key]) return null;
  const rid = S.rids[key] ?? (S.rids[key] = M.requestId('mk'));
  S.busy[key] = true;
  if (button) { button.setAttribute('aria-busy', 'true'); button.disabled = true; }
  try {
    const r = await soot.run('act', M.actionBody(op, fields, rid), { request_id: rid });
    const out = M.output(r?.output);
    delete S.rids[key];
    return out;
  } catch (e) {
    if (!M.unknownOutcome(e)) delete S.rids[key];
    // A refusal the caller shows in place (a wrong link, a name taken) is not also a toast.
    if (!o.onError?.(e)) toast(M.errorText(e), 'err');
    return null;
  } finally {
    delete S.busy[key];
    if (button && button.isConnected) { button.removeAttribute('aria-busy'); button.disabled = false; }
  }
}
/** A press that needs a second press within 4 s (stopping an item cannot be undone from the desk). */
function armed(key, button, firstLabel, run, again = 'Bấm lần nữa để dừng') {
  if (S.arm[key] && Date.now() - S.arm[key] < 4000) { delete S.arm[key]; run(); return; }
  S.arm[key] = Date.now();
  button.lastChild.textContent = again;
  setTimeout(() => { if (S.arm[key] && button.isConnected) { delete S.arm[key]; button.lastChild.textContent = firstLabel; } }, 4000);
}
function stopButton(ref, label = 'Dừng bài này') {
  const b = btn(label, () => armed(`stop:${ref}`, b, label, async () => {
    const out = await act('stop', { ref }, b);
    if (!out) return;
    closeSheet();
    toast(out.withdrawn ? 'Đã dừng và rút bài khỏi hàng chờ. Bài không lên kênh nào; nó nằm lại ở Đang làm.' : 'Đã dừng. Bài không lên kênh nào; nó nằm lại ở Đang làm.');
    load({ quiet: true });
  }), { icon: 'stop', k: `stop:${ref}` });
  return b;
}
async function pauseAll(paused, b) {
  const out = await act(paused ? 'pause' : 'resume', { scope: 'all' }, b);
  if (!out) return;
  toast(paused ? 'Đã tạm dừng mọi lượt đăng. Bài đã duyệt nằm chờ.' : 'Đã bật lại. Bài lên theo nhịp từ lượt tới.');
  load({ quiet: true });
}
/** Pause or resume one account row (tiktok-<handle>): the row the Publisher reads. */
async function pauseAccount(channel, paused, b) {
  const out = await act(paused ? 'pause' : 'resume', { scope: 'account', channel }, b);
  if (!out) return;
  toast(paused ? 'Đã tạm dừng tài khoản này. Video đã duyệt nằm chờ.' : out.was_signed_out ? 'Đã bật lại. Nếu tài khoản vẫn đăng xuất, máy đăng dừng lại và báo bạn.' : 'Đã bật lại. Máy đăng nhận video ở lượt kế tiếp.');
  load({ quiet: true });
}
/** The one action of an account line: sign in (the profile's sign-in in Kho khóa), resume or pause. */
function accountAction(a) {
  const t = M.accountText(a).action;
  if (t.id === 'sign_in') {
    const sign = btn(t.label, () => soot.open(a.sign_in?.href ?? 'soot://settings/browser'), { icon: 'login', cls: 'primary', k: `acct:signin:${a.channel}` });
    // The app's sign-in resumes the account by itself; when the desk cannot read it, the person says so with Bật lại.
    if (a.sign_in?.state) return sign;
    const b = btn('Bật lại', () => pauseAccount(a.channel, false, b), { cls: 'quiet', icon: 'play', k: `acct:resume:${a.channel}`, title: 'Đã đăng nhập ở ngoài app Soot? Bật lại tài khoản này' });
    return h('span', { class: 'acts' }, b, sign);
  }
  const b = btn(t.label, () => pauseAccount(a.channel, t.id === 'pause', b), { icon: t.id === 'pause' ? 'pause' : 'play', cls: t.id === 'resume' ? 'primary' : undefined, k: `acct:${t.id}:${a.channel}` });
  return b;
}
async function pauseChannel(key, paused, b) {
  const out = await act(paused ? 'pause' : 'resume', { scope: 'channel', channel: key }, b);
  if (!out) return;
  toast(paused ? 'Đã tạm dừng kênh này. Bài đã duyệt nằm chờ.' : out.still_signed_out ? 'Đã bật lại, nhưng tài khoản vẫn đăng xuất. Đăng nhập lại thì bài mới lên.' : 'Đã bật lại kênh. Bài lên theo nhịp từ lượt tới.');
  load({ quiet: true });
}
/**
 * Ask the serving Soot (the Editor) in the viewer's own thread with it.
 * The first state change means the host took it; opts.started runs then.
 */
function ask(body, okText, opts = {}) {
  let told = false;
  return soot.ask(body, {
    request_id: opts.request_id,
    onState: () => {
      if (told) return;
      told = true;
      toast(okText);
      opts.started?.();
    },
  }).catch((e) => {
    // An ask needs the app: a host without it (an older app, a page opened on its own) answers unsupported.
    if (!told) toast(e?.code === 'gesture_required' ? 'Chưa gửi được cho đội. Bấm nút thêm lần nữa.' : e?.code === 'unsupported' ? 'Chỗ này chưa nhắn được đội. Mở Marketing trong app Soot bản mới rồi bấm lại.' : e?.code === 'input_too_large' ? 'Lời nhờ dài quá nên chưa gửi được. Viết ngắn lại rồi gửi.' : M.errorText(e), 'err');
    throw e;
  });
}

// ---------- shell ----------

function head() {
  // Before the setup its card says all of it: the name stands on the tab already.
  if (setupMode()) return h('header', { class: 'mk-head mk-sr' }, h('h1', null, 'Marketing'));
  const st = S.summary ? M.statusText(S.summary.status, ctx()) : null;
  return h('header', { class: 'mk-head' },
    h('div', { class: 't' },
      h('h1', { class: 'mk-sr' }, 'Marketing'),
      st?.text && T.statusShown(S.summary.status.code, S.tab) ? h('div', { class: `mk-status ${st.tone}`, role: 'status' }, ic(st.icon, st.tone === 'ok' ? 's14 ok' : 's14'), h('span', null, st.text),
        S.summary?.status?.args?.cards ? btn('Mở Cần bạn', () => soot.open('soot://needs'), { cls: 'link', k: 'status:needs' }) : null)
        : S.error || st ? null : h('div', { class: 'mk-status' }, h('span', { class: 'mk-sk w320 h14' }))),
    // The empty desk has its own button in the middle.
    headAction());
}
/** The head's one button: what the open tab makes. An empty list has its own button in the middle. */
function headAction() {
  const campaigns = S.tab === 'campaigns';
  if (campaigns ? S.views.campaigns?.empty : S.summary?.status?.code === 'empty' && ['today', 'content'].includes(S.tab)) return null;
  return h('div', { class: 'mk-acts' }, btn(campaigns ? 'Tạo chiến dịch' : 'Tạo nội dung', () => openSheet(campaigns ? 'campaign-new' : 'create', null), { cls: 'primary', icon: 'plus', iconCls: '', k: campaigns ? 'campaign:create' : 'create' }));
}
function setupMode() { return S.summary?.status?.code === 'setup'; }
function tiles() {
  if (!S.summary) {
    return h('div', { class: 'mk-tiles' }, ...[0, 1, 2, 3, 4].map(() => h('div', { class: 'mk-tile' }, h('span', { class: 'mk-sk w60 h12' }), h('span', { class: 'mk-sk w36 h22' }), h('span', { class: 'mk-sk w80 h10' }))));
  }
  return h('div', { class: 'mk-tiles' }, ...S.summary.tiles.map(t => {
    const x = M.tileText(t, ctx());
    return h('button', { type: 'button', class: `mk-tile ${x.tone}`, 'data-k': `tile:${t.id}`, onclick: () => go(x.tab, x.stage) },
      h('span', { class: 'k' }, ic(x.icon, 's14'), x.label),
      h('span', { class: 'v num' }, x.value),
      h('span', { class: 's' }, x.sub));
  }));
}
function go(tab, stage) {
  S.tab = tab;
  S.stage = stage ?? null;
  loadTab();
}
function tabs() {
  const list = h('div', { class: 'mk-tabs', role: 'tablist', 'aria-label': 'Marketing' }, ...M.TABS.map(t =>
    h('button', { type: 'button', role: 'tab', 'aria-selected': String(S.tab === t.id), tabindex: S.tab === t.id ? '0' : '-1', 'data-k': `tab:${t.id}`, onclick: () => { if (S.tab !== t.id) go(t.id, null); } }, t.label)));
  // Arrow keys move between tabs, as a tablist does.
  list.addEventListener('keydown', (ev) => {
    const e = /** @type {KeyboardEvent} */ (ev);
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = M.TABS.findIndex(t => t.id === S.tab);
    const next = M.TABS[(i + (e.key === 'ArrowRight' ? 1 : M.TABS.length - 1)) % M.TABS.length];
    e.preventDefault();
    go(next.id, null);
  });
  return list;
}
function hubSource() { return S.summary?.sources?.find(s => s.id === 'hub') ?? null; }
/** The marketing folder as the last read saw it: {ok} or {ok:false, error: not_configured|invalid|missing}. */
function libSource() { return S.summary?.sources?.find(s => s.id === 'library') ?? null; }
function sourceNotice() {
  const hub = hubSource();
  // P2: no publishing server is a way of working (hubless), not a fault: no notice. Kênh đăng says how bài go out.
  if (hub && !hub.ok && hub.error === 'rate_limited') {
    // The server refused a call for this minute's budget: nothing is broken, so it reads as a wait.
    return notice('info', 'clock', 'Máy chủ đăng bài đang hết lượt đọc trong phút này', 'Bài blog, bài mạng xã hội và kênh trên máy chủ tạm chưa hiện. Chờ một phút rồi bấm Thử lại; video và thư viện trên máy vẫn đủ.',
      btn('Thử lại', () => load(), { icon: 'refresh', k: 'hub:retry' }));
  }
  if (hub && !hub.ok && hub.error !== 'not_configured') {
    const last = hub.last_ok_at ? ` Lần cuối đọc được ${M.when(hub.last_ok_at, Date.now())}.` : '';
    const why = hub.error === 'unauthorized' ? 'Máy chủ từ chối khoá của đội.' : hub.error === 'timeout' ? 'Máy chủ không trả lời kịp.' : 'Máy chủ không trả lời.';
    return notice('partial', 'x_circle', 'Không đọc được máy chủ đăng bài', `${why} Bài blog, bài mạng xã hội và kênh trên máy chủ chưa hiện. Video và thư viện trên máy vẫn đủ.${last}`,
      btn('Thử lại', () => load(), { icon: 'refresh', k: 'hub:retry' }));
  }
  if (S.summary?.status?.code === 'paused') {
    const b = btn('Bật lại', () => pauseAll(false, b), { icon: 'play', k: 'resume:all' });
    return notice('info', 'pause', 'Bạn đang tạm dừng mọi lượt đăng', 'Bài đã duyệt vẫn nằm trong lịch. Không có gì tự lên cho tới khi bạn bật lại.', b);
  }
  return null;
}
function emptyState() {
  return h('section', null, h('div', { class: 'mk-emptystate' },
    h('h2', null, 'Chưa có nội dung nào'),
    h('p', null, 'Chọn đề tài, đội soạn bài. Bài xong nằm ở đây chờ bạn duyệt, không có gì tự lên trước đó.'),
    btn('Tạo nội dung đầu tiên', () => openSheet('create', null), { cls: 'primary', icon: 'plus', k: 'create:first' })));
}
/** P2: the desk before its setup (another founder's first open): one card, one primary. */
function setupState() {
  const hub = hubSource();
  return h('section', null, h('div', { class: 'mk-emptystate mk-setup' },
    h('h2', null, 'Bắt đầu marketing'),
    h('p', null, 'Cho đội biết bạn làm gì và muốn đăng ở đâu, rồi đội soạn bài đầu tiên cho bạn duyệt.'),
    btn('Bắt đầu', () => openSheet('setup', null), { cls: 'primary', k: 'setup:start' }),
    h('p', { class: 'mk-fine' }, 'Không có gì được đăng khi bạn chưa duyệt từng bài.'),
    hub && !hub.ok && hub.error === 'not_configured' ? h('p', { class: 'mk-fine' }, 'Đã có máy chủ đăng bài? ', btn('Nối máy chủ', () => soot.open('soot://settings/setup?key=MARKETING_HUB'), { cls: 'link', icon: 'server', k: 'hub:connect' })) : null));
}
function failed(e, what) {
  return h('section', null, h('div', { class: 'mk-emptystate' },
    h('h2', null, what === 'desk' ? 'Không mở được Marketing' : 'Không đọc được phần này'),
    h('p', null, `${M.errorText(e)} ${S.tab === 'campaigns' && what === 'tab' ? 'Chiến dịch' : 'Bài và kênh'} vẫn còn nguyên, chỉ là chưa đọc được.`),
    btn('Thử lại', () => load(), { icon: 'refresh', k: 'retry' })),
  h('div', { class: 'mk-libempty' }, support([['Mảnh', 'plugin:marketing:desk'], ['Phần', what === 'desk' ? 'summary' : S.tab], ['Mã lỗi', e?.code ?? 'failed']])));
}
function loadingBody() {
  return h('div', { class: 'mk-grid', 'aria-busy': 'true' },
    h('div', { class: 'mk-card' }, h('div', { class: 'mk-ch' }, 'Vì sao bài chưa lên'), skRow(), skRow(), skRow()),
    h('div', { class: 'mk-card' }, h('div', { class: 'mk-ch' }, 'Lịch hôm nay'), skRow(), skRow()));
}

function renderMain() {
  const focusKey = /** @type {HTMLElement | null} */ (document.activeElement)?.closest?.('[data-k]')?.getAttribute('data-k');
  const inMain = mainHost.contains(document.activeElement);
  let body;
  if (S.error && !S.summary) body = [failed(S.error, 'desk')];
  else if (!S.summary) body = [tiles(), tabs(), loadingBody()];
  else {
    const v = S.views[S.tab];
    const inner = S.tabError && !v ? failed(S.tabError, 'tab') : !v ? (S.tab === 'campaigns' ? Camp.loading(U) : loadingBody()) : TAB[S.tab](v);
    // P2: before the setup there is nothing to count or list: the setup card stands alone.
    body = setupMode() ? [setupState()] : [tabs(), S.tab === 'today' && T.showTiles(S.summary) ? tiles() : null, ['library', 'campaigns'].includes(S.tab) ? null : sourceNotice(), ...(Array.isArray(inner) ? inner : [inner])];
  }
  mainHost.replaceChildren(h('main', { class: 'mk-page' }, head(), ...body));
  if (inMain && focusKey) /** @type {HTMLElement | null} */ (mainHost.querySelector(`[data-k="${CSS.escape(focusKey)}"]`))?.focus();
}

// ---------- Hôm nay ----------

const WEEKDAY = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy'];
function blockerRow(b) {
  const x = J.blockerText(b) ?? M.blockerText(b, ctx());
  const press = () => {
    if (b.do?.sheet) openSheet(b.do.sheet.kind, b.do.sheet.key);
    else if (b.title_code === 'job_failed') J.openMaker(U, b.do);
    else if (b.do?.action?.name === 'resume') pauseAll(false, button);
  };
  const button = btn(x.label, press, { k: `do:${b.id}` }), stale = T.staleHandoff(b, Date.now());
  return h('div', { class: 'mk-row act' }, sq(x.tone, x.icon),
    h('div', { class: 'main' }, h('div', { class: 'ttl wrap' }, x.title), x.meta ? h('div', { class: 'sub wrap' }, h('span', null, x.meta)) : null),
    h('div', { class: 'end' }, stale && stale.n > 1 ? btn(`Xem cả ${stale.n} ${b.kind === 'handoff' ? 'video' : 'bài'}`, () => go('content', 'scheduled'), { cls: 'link', k: `list:${b.id}` }) : null, button));
}
function itemRowEl(it) {
  const st = M.itemState(it, Date.now());
  const chans = (it.channels ?? []).length ? it.channels : it.format === 'blog' ? ['blog'] : [];
  const th = P.thumb(it, U);
  return row({
    lead: th ?? sq(st.tone === 'idle' ? '' : st.tone, st.icon), cls: th ? 'v' : '',
    title: T.plainTitle(it.title) || it.ref,
    sub: [...chans.map(c => cm(c)), E.rowLine(it, U) ?? h('span', null, M.itemSub(it, ctx()))],
    end: tag(st.tag, st.tone),
    onClick: () => openSheet('item', it.ref),
  });
}
const TL = {
  scheduled: (t) => E.tlLabel(t) ?? [t.about ? 'khoảng giờ này' : 'đã lên lịch', 'idle', 'cal', ''],
  publishing: () => ['đang đăng', 'run', 'send', 'run'],
  posted: () => ['đã lên', 'ok', 'check_circle', 'ok'],
  held: (t) => [t.reason === 'missed' ? 'lỡ giờ, không đăng trễ' : t.reason === 'signed_out' ? 'đứng: tài khoản đăng xuất' : t.reason === 'paused' ? 'bạn tạm dừng' : 'đang đứng', 'wait', 'hourglass', 'wait'],
  uncertain: () => ['chưa rõ đã lên chưa', 'wait', 'help', 'wait'],
  after_approval: () => ['chờ bạn duyệt', 'wait', 'hourglass', 'wait'],
  handoff: () => ['bạn đăng tay', 'idle', 'send', ''],
  stopped: () => ['bạn đã dừng', 'idle', 'stop', ''],
};
function timelineRow(t) {
  const [label, tone, iconName, sqTone] = (TL[t.state] ?? (() => ['', 'idle', 'clock', '']))(t);
  return h('div', { class: 'mk-row tl click', role: 'button', tabindex: '0', onclick: () => openSheet('item', t.ref) },
    h('span', { class: 'when' }, M.hm(t.at)), sq(sqTone, iconName),
    h('div', { class: 'main' }, h('div', { class: 'ttl' }, T.plainTitle(t.title) || t.ref), h('div', { class: 'sub' }, cm(t.channel), tag(label, tone))));
}
/**
 * Hôm nay ranks by how much each block needs the founder now:
 *   1 Vì sao bài chưa lên (always; a fix per row)   2 Cần trả lời (only when a comment waits)
 *   3 Đang làm / Lịch hôm nay (what moves by itself) 4 Tuần này và tuần sau (calm; never in the status line)
 */
function viewToday(v) {
  if (S.summary?.status?.code === 'empty') return emptyState();
  const bl = v.blockers ?? [];
  const jobs = J.todayRows(v, U, { loading: !!S.busy.jobs, retry: async () => { S.busy.jobs = true; renderMain(); await load({ quiet: true }); S.busy.jobs = false; renderMain(); } });
  const shown = S.more.blockers ? bl : bl.slice(0, 5);
  const left = [
    card('Vì sao bài chưa lên', bl.length ? h('span', { class: 'muted' }, 'gấp nhất ở trên') : null,
      ...(bl.length ? shown.map(blockerRow) : [row({ lead: sq('ok', 'check_circle'), title: 'Không có gì chặn bài', sub: ctx().hubless ? 'Bài đã duyệt được ghi vào site hoặc chờ bạn đăng tay.' : 'Bài đã duyệt lên theo nhịp của từng kênh.' })]),
      bl.length > 5 ? h('div', { class: 'mk-more' }, btn(S.more.blockers ? 'Thu gọn' : `Xem thêm ${bl.length - 5} việc`, () => { S.more.blockers = !S.more.blockers; renderMain(); }, { cls: 'link', k: 'more:blockers' })) : null),
    repliesCard(v.replies),
    card('Đang làm', v.making_total > v.making.length ? btn(`Xem tất cả ${v.making_total}`, () => go('content', 'making'), { cls: 'link', icon: 'right', k: 'all:making' }) : null,
      ...jobs, ...(v.making.length ? v.making.map(itemRowEl) : jobs.length ? [] : [emptyRow('Không có bài nào đang làm.')])),
  ];
  const d = M.local(Date.now());
  const wd = d ? WEEKDAY[new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay()] : '';
  const hub = hubSource();
  const right = [
    // P2: with no publishing server nothing has a posting time, so there is no day plan to show.
    ctx().hubless ? null : card(`Lịch hôm nay, ${wd} ${d?.dm ?? ''}`, null, ...(v.timeline.length ? v.timeline.map(timelineRow) : [emptyRow('Hôm nay không có bài nào lên lịch.')])),
    learnCard(v.learn),
    card('Vừa lên', v.live_total > v.live.length ? btn('Xem tất cả', () => go('content', 'live'), { cls: 'link', icon: 'right', k: 'all:live' }) : null,
      ...(v.live.length ? v.live.map(itemRowEl) : [emptyRow(ctx().hubless ? 'Bài ghi vào site và bài bạn dán link sẽ hiện ở đây.' : hub?.ok === false ? 'Chưa đọc được máy chủ đăng bài nên chưa có bài ở đây.' : 'Chưa có bài nào lên trong 7 ngày.')])),
  ];
  return h('div', { class: 'mk-grid' }, h('div', { class: 'stack g12' }, ...left), h('div', { class: 'stack g12' }, ...right));
}

// P2 ---------- Cần trả lời ----------

/** Only comments that wait for the founder; Soot never answers these. Hidden when none wait and none are drafted. */
function repliesCard(r) {
  if (!r) return null;
  const need = r.need ?? [], drafted = r.drafted ?? [];
  if (!need.length && !drafted.length) return null;
  const c = ctx();
  const rows = need.map(x => {
    const t = M.replyText(x, c);
    const url = M.safeLink(x.reply_url ?? x.thread_url);
    const done = btn('Đã trả lời', async () => {
      const out = await act('reply_done', { ref: x.ref }, done);
      if (!out) return;
      // Only a comment the team raised in Cần bạn has a card there; say it closes only then.
      toast(out.card_closes ? 'Đã ghi là xong. Thẻ trong Cần bạn tự đóng sau ít phút.' : 'Đã ghi là xong.');
      load({ quiet: true });
    }, { k: `reply:done:${x.ref}` });
    return h('div', { class: 'mk-row act mk-reply' }, sq(t.tone === 'wait' ? 'wait' : '', 'message'),
      h('div', { class: 'main' },
        h('div', { class: 'ttl wrap clamp2' }, `“${x.text}”`),
        h('div', { class: 'sub wrap' }, tag(t.tag, t.tone), h('span', null, [x.author, t.where].filter(Boolean).join(' · '))),
        t.hint ? h('div', { class: 'sub wrap mk-hint' }, h('span', null, t.hint)) : null),
      h('div', { class: 'end' }, url ? btn('Mở', () => soot.open(url), { icon: 'ext', k: `reply:open:${x.ref}`, aria: `Mở bình luận của ${x.author ?? 'người đọc'} trên ${M.CH[x.channel] ?? x.channel}` }) : null, done));
  });
  const more = drafted.length ? h('details', { class: 'mk-fold' },
    h('summary', null, ic('pen', 's14'), `${drafted.length} câu trả lời đội soạn sẵn, chờ bạn duyệt`),
    ...drafted.map(x => row({ lead: sq('wait', 'hourglass'), title: `“${x.text}”`, sub: [cm(x.channel), h('span', null, x.author ?? '')], end: tag('Chờ duyệt', 'wait'), onClick: () => openSheet('item', x.ref), wrap: true }))) : null;
  return card('Cần trả lời', need.length ? h('span', { class: 'muted' }, 'Soot không trả lời thay bạn') : null, ...rows, more,
    r.answered_week ? h('p', { class: 'mk-fine pad' }, `Tuần này đã trả lời ${M.num(r.answered_week)} bình luận thường sau khi bạn duyệt.`) : null);
}

// P2 ---------- Tuần này và tuần sau ----------

function gscAsk(b) {
  return ask({ text: 'Nối Google Search Console cho blog', data: { instruction: 'Nối Search Console cho các trang blog của Marketing (gsc_sync), rồi cho tôi biết cần làm gì.' } }, NOTE_ASKED, { request_id: 'ask-gsc-connect' }).catch(() => {});
}
function inputRow(inp) {
  const x = M.inputText(inp.code, { ...inp, now: Date.now() });
  let action = null;
  if (x.fix === 'ask_gsc') action = btn(x.button, () => gscAsk(), { k: `in:${inp.code}` });
  else if (x.fix === 'needs') action = btn(x.button, () => soot.open('soot://needs'), { icon: 'login', k: `in:${inp.code}` });
  else if (x.fix === 'video_links') action = btn(x.button, () => inp.first ? openSheet('item', inp.first) : go('content', 'scheduled'), { icon: 'link', k: `in:${inp.code}` });
  return h('div', { class: 'mk-row act' }, sq('', inp.code === 'video_links' ? 'link' : 'search'), h('div', { class: 'main' }, h('div', { class: 'ttl wrap' }, x.title), h('div', { class: 'sub wrap' }, h('span', null, x.hint))), action ? h('div', { class: 'end' }, action) : null);
}
function learnCard(L) {
  if (!L) return null;
  const c = ctx();
  const kids = [];
  const top = (L.top ?? []).slice(0, 3);
  if (top.length) {
    kids.push(h('div', { class: 'mk-group' }, ic('trend', 's12'), L.basis === 'gsc' ? 'Được tìm đọc nhiều nhất' : 'Được bấm nhiều nhất'));
    kids.push(...top.map((p, i) => row({ lead: h('span', { class: 'mk-rank num', 'aria-hidden': 'true' }, String(i + 1)), title: T.plainTitle(p.title), sub: [h('span', null, M.topLine({ ...p, basis: L.basis }))], onClick: p.ref ? () => openSheet('item', p.ref) : M.safeLink(p.url) ? () => soot.open(p.url) : undefined })));
  }
  const qs = (L.queries ?? []).filter(q => !q.covered).slice(0, 3);
  if (qs.length) {
    kids.push(h('div', { class: 'mk-group' }, ic('search', 's12'), 'Người ta tìm mà chưa có bài'));
    kids.push(...qs.map(q => h('div', { class: 'mk-row act' }, h('span', { class: 'mk-rank q', 'aria-hidden': 'true' }, ic('search', 's12')),
      h('div', { class: 'main' }, h('div', { class: 'ttl wrap' }, `“${q.query}”`), h('div', { class: 'sub' }, h('span', null, M.queryLine(q)))),
      h('div', { class: 'end' }, btn('Viết bài', () => openSheet('create', null, { format: 'blog', topic: `Bài cho người tìm “${q.query}” trên Google.` }), { cls: 'link', k: `q:${q.query}` })))));
  }
  if (L.next) {
    const n = L.next;
    kids.push(h('div', { class: 'mk-group' }, ic('bulb', 's12'), 'Tuần sau nên làm'));
    kids.push(h('div', { class: 'mk-row act mk-next' }, sq('', 'bulb'),
      h('div', { class: 'main' }, h('div', { class: 'ttl wrap' }, n.topic), h('div', { class: 'sub wrap' }, h('span', null, M.nextWhy(n)))),
      h('div', { class: 'end' }, btn('Giao cho đội', () => openSheet('create', null, { format: n.format, topic: n.topic }), { k: 'next:give' }))));
  }
  const inputs = L.inputs ?? [];
  if (inputs.length) {
    if (kids.length) kids.push(h('div', { class: 'mk-group' }, ic('info', 's12'), 'Để biết rõ hơn'));
    kids.push(...inputs.slice(0, 2).map(inputRow));
  }
  if (!kids.length) kids.push(emptyRow('Chưa đủ số để học. Đăng vài bài rồi quay lại sau một tuần.'));
  const right = L.read_at ? h('span', { class: 'muted' }, L.basis === 'gsc' ? `số Google tới ${M.day(L.data_to ?? L.read_at, Date.now())}` : `đọc ${M.when(L.read_at, Date.now())}`) : null;
  return card('Tuần này và tuần sau', right, ...kids);
}

// ---------- Nội dung ----------

function stageSub(id, s) {
  const x = s?.sub ?? {};
  const n = s?.count ?? 0;
  switch (id) {
    case 'making': return [x.asked ? `${x.asked} đã giao` : null, x.revising ? `${x.revising} đang sửa` : null, x.stopped ? `${x.stopped} đã dừng` : null].filter(Boolean).join(', ');
    case 'approval': {
      const g = x.granted ?? 0;
      return n - g ? `${n - g} chờ bạn${g ? `, ${g} đã duyệt` : ''}` : g ? `${g} đã duyệt, đội đang xếp lịch` : 'Không có bài chờ';
    }
    case 'scheduled': return [x.held ? `${x.held} đang đứng` : null, x.handoff ? `${x.handoff} chờ bạn đăng` : null].filter(Boolean).join(', ');
    // P2: Đã lên counts bài in the last 7 days, the same number as the tile; lượt đăng is the line under it.
    case 'live': return x.posts ? `${M.num(x.posts)} lượt đăng, 7 ngày` : 'trong 7 ngày';
  }
  return '';
}
function viewContent(v) {
  // A video being made is news before the first item exists.
  if (S.summary?.status?.code === 'empty') return [emptyState(), J.jobsCard(v.claude_code, U)];
  const strip = h('div', { class: 'mk-stages', role: 'group', 'aria-label': 'Giai đoạn' }, ...M.STAGES.map(s => {
    const st = v.stages?.[s.id];
    const warn = (s.id === 'approval' && st?.count) || (s.id === 'scheduled' && st?.sub?.held);
    return h('button', { type: 'button', class: warn ? 'warn' : '', 'aria-pressed': String(S.stage === s.id), 'data-k': `stage:${s.id}`, onclick: () => { S.stage = S.stage === s.id ? null : s.id; loadTab(); } },
      h('span', { class: 'k' }, ic(s.icon, 's12'), s.label), h('span', { class: 'v num' }, M.num(st?.count ?? 0)), h('span', { class: 's' }, stageSub(s.id, st)));
  }));
  const groups = [];
  for (const s of M.STAGES.slice().sort((a, b) => ORDER[a.id] - ORDER[b.id])) {
    const list = v.items.filter(i => i.stage === s.id), jobs = s.id === 'making' ? J.contentRows(v.claude_code, U) : [];
    if (!list.length && !jobs.length && (S.stage ? S.stage !== s.id : true)) continue;
    groups.push(h('div', { class: 'mk-group' }, ic(s.icon, 's12'), `${s.label} · ${v.stages?.[s.id]?.count ?? list.length}`));
    groups.push(...jobs, ...(list.length ? list.map(itemRowEl) : jobs.length ? [] : [emptyRow(s.id === 'approval' ? 'Không có bài nào chờ bạn duyệt.' : 'Trống.')]));
  }
  if (!groups.length) groups.push(emptyRow('Chưa có bài nào.'));
  // P2: bài lên trước 7 ngày are not counted in Đã lên; they are one press away, never hidden.
  const older = S.stage === 'live' && v.older_live ? btn(S.olderLive ? 'Chỉ 7 ngày qua' : `Xem bài lên trước đó (${M.num(v.older_live)})`, () => { S.olderLive = !S.olderLive; loadTab(); }, { cls: 'link', k: 'live:older' }) : null;
  const foot = h('div', { class: 'mk-more' },
    v.next_cursor ? btn(`Xem thêm (${v.items.length}/${v.total})`, (ev) => more(v, /** @type {any} */ (ev.currentTarget)), { cls: 'link', k: 'content:more' }) : null,
    v.next_cursor && (S.stage || older) ? h('span', { class: 'mk-dot' }, '·') : null,
    older, older && S.stage ? h('span', { class: 'mk-dot' }, '·') : null,
    S.stage ? btn('Mọi giai đoạn', () => { S.stage = null; S.olderLive = false; loadTab(); }, { cls: 'link', icon: 'left', k: 'stage:all' }) : null);
  return [strip, h('section', { class: 'mk-card' }, ...groups, v.next_cursor || S.stage ? foot : null)];
}
const ORDER = { approval: 0, scheduled: 1, making: 2, idea: 3, live: 4 };
async function more(v, b) {
  b.disabled = true;
  try {
    const next = await read('content', { stage: S.stage ?? undefined, cursor: v.next_cursor });
    S.views.content = { ...next, items: [...v.items, ...next.items] };
  } catch (e) { toast(M.errorText(e), 'err'); }
  renderMain();
}

// ---------- Kênh đăng ----------

function viewChannels(v) {
  const pub = v.publishers ?? {};
  const hl = M.hubLine(pub.hub, hubSource(), ctx());
  const pl = M.posterLine(pub.poster, ctx());
  const paused = !!pub.paused;
  const hubless = ctx().hubless;
  const inUse = (ch) => !['off', undefined].includes(v.cells[ch]?.state);
  // Hours before a post only mean something once a server or a browser posts by itself.
  const posts = !hubless || Object.values(v.cells).some(c => c?.via === 'browser');
  // P2: with no server nothing posts by itself, so there is nothing to pause.
  const pb = hubless ? null : btn(paused ? 'Bật lại mọi lượt đăng' : 'Tạm dừng mọi lượt đăng', () => pauseAll(!paused, pb), { icon: paused ? 'play' : 'pause', k: 'pause:all' });
  const top = card('Ai đưa bài lên', pb,
    row({ lead: sq(hl.tone === 'ok' ? 'ok' : hl.tone === 'err' ? 'err' : '', 'server'), title: `Máy chủ đăng bài${pub.hub?.host ? `, ${pub.hub.host}` : ''}`, sub: hl.text, wrap: true,
      end: hl.fix === 'connect' ? btn('Nối máy chủ', () => soot.open('soot://settings/setup?key=MARKETING_HUB'), { k: 'hub:connect2' }) : hl.fix === 'retry' ? btn('Thử lại', () => load(), { k: 'hub:retry2' }) : undefined }),
    hubless && v.cells.blog?.state === 'folder' ? row({ lead: sq('', 'file'), title: 'Thư mục site', sub: 'Duyệt xong, đội ghi bài blog thành file Markdown. Bạn đưa trang lên như mọi khi.', wrap: true }) : null,
    row({ lead: sq(pl.tone, 'activity'), title: 'Máy đăng bài trên Mac này', sub: pl.text, wrap: true }),
    inUse('community') || inUse('newsletter') ? row({ lead: sq('', 'users'), title: 'Bạn', sub: 'Reddit, Hacker News và gửi bản tin luôn là bạn bấm. Soot soạn sẵn, bạn đăng rồi dán link.', wrap: true }) : null);
  const order = M.CHANNELS;
  const cellBtn = (ch) => {
    const c = { ...v.cells[ch], channel: ch };
    const x = M.cellText(c);
    // A TikTok cell has one line per account, each with its own state; its action is in the cell's sheet.
    const lines = c.accounts?.length ? c.accounts.map(a => { const t = M.accountText(a); return h('span', { class: 'l2 acct', 'data-k': `cell:acct:${a.channel}` }, h('span', null, a.account ?? a.channel), tag(t.label, t.tone)); }) : [h('span', { class: 'l2' }, x.l2)];
    return h('td', null, h('button', { type: 'button', class: `mk-cell ${x.tone}`, 'data-k': `cell:${ch}`, onclick: () => openSheet('channel', ch) },
      h('span', { class: 'l1' }, x.tone === 'err' ? ic('x_circle', 's12') : x.tone === 'ok' ? ic('check_circle', 's12') : null, x.l1), ...lines));
  };
  const table = h('table', { class: 'mk-matrix' }, h('thead', null, h('tr', null, ...order.map(c => h('th', null, cm(c), M.CH[c])))), h('tbody', null, h('tr', null, ...order.map(cellBtn))));
  // On a phone the same cells are rows.
  const rows = h('div', { class: 'mk-chlist' }, ...order.filter(c => v.cells[c]?.state !== 'off').flatMap(c => {
    const open = () => openSheet('channel', c);
    // One row per TikTok account, as in the matrix.
    if (v.cells[c]?.accounts?.length) return v.cells[c].accounts.map(a => { const t = M.accountText(a); return row({ lead: cm(c), title: `${M.CH[c]} ${a.account ?? a.channel}`, sub: a.video_channel ?? '', end: tag(t.label, t.tone), onClick: open }); });
    const x = M.cellText({ ...v.cells[c], channel: c });
    return [row({ lead: cm(c), title: M.CH[c], sub: x.l2, end: tag(x.l1, x.tone === 'none' || x.tone === '' ? 'idle' : x.tone), onClick: open })];
  }));
  const channels = h('section', { class: 'mk-card mk-wrap' }, h('div', { class: 'mk-ch' }, h('span', null, 'Các kênh'), h('span', { class: 'muted' }, M.cadenceText(v.cadence, v.cells)), h('span', { class: 'sp' }),
    btn(S.summary?.setup?.saved ? 'Sửa phần khai báo' : 'Bắt đầu marketing', () => openSheet('setup', null), { cls: 'link', icon: 'pen', k: 'setup:edit' })), table, rows);
  return [channels, top, posts ? G.windowCard(v, { ...U, redraw: renderMain }) : null,
    hubless ? null : h('p', { class: 'mk-foot' }, 'Hồ sơ trình duyệt của máy đăng nằm ở Kho khóa › Đăng nhập trình duyệt. Giờ đăng X và Facebook là giờ khoảng chừng: máy đăng nhận bài theo lượt.')];
}

// ---------- Thư viện ----------

function viewLibrary(v) {
  if (v.why) {
    return h('section', null, h('div', { class: 'mk-emptystate' },
      h('h2', null, v.why === 'library_not_configured' ? 'Chưa chọn thư mục marketing' : 'Không đọc được thư mục marketing'),
      h('p', null, v.why === 'library_not_configured' ? 'Thư viện là thư mục marketing trên máy: bài viết, kênh video, radar và số liệu. Chọn thư mục ở Kho khóa (MARKETING_ROOT) thì nó hiện ở đây.' : 'Thư mục đã chọn không còn đọc được. Kiểm tra đường dẫn ở Kho khóa (MARKETING_ROOT).'),
      btn('Mở Kho khóa', () => soot.open('soot://settings/setup?key=MARKETING_ROOT'), { k: 'lib:setup' })));
  }
  const tree = h('nav', { class: 'mk-tree', 'aria-label': 'Thư viện' });
  const nodeBtn = (n, sub) => h('button', { type: 'button', class: sub ? 'sub' : '', 'aria-current': String(S.lib.node === n.id), 'data-k': `node:${n.id}`, onclick: () => { S.lib.pane = 'detail'; loadNode(n.id); } },
    ic(M.NODE_ICON[n.kind] ?? 'folder', 's14'), h('span', { class: 'nm' }, M.nodeLabel(n)),
    h('span', { class: 'ct' }, n.kind === 'metrics' ? '' : n.count === null || n.count === undefined ? '' : String(n.count)));
  for (const n of v.tree ?? []) {
    tree.append(nodeBtn(n, false));
    for (const c of n.children ?? []) tree.append(nodeBtn(c, true));
  }
  if (!(v.tree ?? []).some(n => n.count || n.children)) tree.append(h('div', { class: 'note' }, 'Chưa thấy gì trong thư mục. Bấm Quét lại sau khi thêm file.'));
  const scan = btn('Quét lại thư mục', async () => {
    const out = await act('scan', {}, scan);
    if (!out) return;
    toast(out.added || out.changed || out.removed ? `Đã quét: ${out.added} mới, ${out.changed} đổi, ${out.removed} bỏ.` : 'Đã quét. Không có gì mới.');
    S.views.library = null;
    S.lib.detail = null;
    loadTab();
  }, { cls: 'link', icon: 'refresh', k: 'lib:scan' });
  tree.append(h('div', { class: 'tl gap' }, 'Nơi lưu'), R.rootBlock(v.root, U), h('div', { class: 'note' }, scan));
  const detail = h('div', { class: 'mk-libd' },
    h('button', { type: 'button', class: 'mk-back quiet', onclick: () => { S.lib.pane = 'list'; renderMain(); } }, ic('left'), 'Thư viện'),
    libDetail());
  return h('div', { class: 'mk-lib', 'data-pane': S.lib.pane }, tree, detail);
}
const hd = (iconName, title, sub, action) => h('div', { class: 'hd' }, sq('', iconName), h('div', { class: 't' }, h('h2', null, title), sub ? h('p', null, sub) : null), action);
function libDetail() {
  if (S.lib.error) return h('div', { class: 'bd' }, notice('partial', 'x_circle', 'Không đọc được mục này', M.errorText(S.lib.error), btn('Thử lại', () => loadNode(S.lib.node), { k: 'node:retry' })));
  const d = S.lib.detail;
  if (S.lib.loading || (!d && S.lib.node)) return h('div', { class: 'bd' }, skRow(), skRow(), skRow());
  if (!d) return h('div', { class: 'bd' }, emptyRow('Chọn một mục bên trái.'));
  switch (d.kind) {
    case 'posts': return [hd('file', 'Bài viết', 'Mọi bài đội đã viết'),
      h('div', { class: 'bd flush' }, ...(d.items.length ? d.items.map(itemRowEl) : [emptyRow('Chưa có bài nào.')]))];
    case 'series': case 'campaigns': return [hd('layers', d.series ? `Series ${d.series.title}` : `Chiến dịch ${d.channel}`, [d.series?.about, `${d.campaigns.length} chiến dịch`, `kênh ${d.channel}`].filter(Boolean).join(' · ')),
      h('div', { class: 'bd flush' }, ...(d.campaigns.length ? d.campaigns.map(c => row({ lead: sq(c.delivered ? 'ok' : '', 'clapper'), title: c.title, sub: [c.series ? `Series ${c.series}` : null, c.delivered ? 'đã xuất file' : `${c.stages.length} bước đã làm`].filter(Boolean).join(' · '), onClick: () => loadNode(`campaign:${d.channel}/${c.id}`) })) : [emptyRow('Chưa có chiến dịch nào.')]))];
    case 'campaign': return libCampaign(d);
    case 'radar': return libRadar(d);
    case 'metrics': return libMetrics(d);
    case 'brand': return libBrand(d);
    default: {
      const c = d.counts ?? {};
      return [hd('folder', d.channel ?? '', null),
        h('div', { class: 'bd' }, kv([['Bài viết', M.num(c.item)], ['Series', M.num(c.series)], ['Chiến dịch', M.num(c.campaign)], ['Radar', M.num(c.radar)], ['File số liệu', M.num(c.metrics)]]))];
    }
  }
}
/** The brand sheet: what every piece is written by. The person fills it here; the team's assistant may too. */
const BRAND_FIELDS = [
  ['about', 'Bạn làm gì, cho ai', 600, 'Ví dụ: tặng quà kèm một lời nhắn bằng giọng nói; cho người ở xa nhà'],
  ['voice', 'Nói thế nào', 1500, 'Mỗi dòng một ý. Ví dụ: ấm, gần gũi, câu ngắn; xưng "mình", gọi "bạn"'],
  ['avoid', 'Không nói gì', 1500, 'Mỗi dòng một ý. Ví dụ: không so sánh với đối thủ; không hứa tính năng chưa có'],
];
function libBrand(d) {
  const top = hd('pen', 'Giọng văn', 'Đội đọc trang này trước khi viết mỗi bài');
  if (d.why) return [top, h('div', { class: 'bd' }, notice('plain', 'info', 'Chưa đọc được trang giọng văn', 'Cần thư mục marketing (MARKETING_ROOT) để đọc và sửa trang này.'))];
  // Unsaved words stay while another node is open and through every refresh; a part nobody touched follows the file.
  const typed = S.lib.brand ?? (S.lib.brand = {});
  const moved = () => Object.keys(typed).filter(k => typed[k].trim() !== String(d[k] ?? '').trim());
  const save = btn('Lưu', async () => {
    const ks = moved();
    // The first part has no empty form: a sheet always says what the team makes.
    if (ks.includes('about') && !typed.about.trim()) { toast('Viết một câu cho biết bạn làm gì.', 'err'); return; }
    const out = await act('setup', { setup: Object.fromEntries(ks.map(k => [k, typed[k].trim()])) }, save);
    if (!out) return;
    for (const k of ks) d[k] = typed[k].trim();
    S.lib.brand = null;
    toast('Đã lưu giọng văn. Bài viết sau dùng bản này.');
    renderMain();
  }, { cls: 'primary', k: 'brand:save' });
  const sync = () => { /** @type {any} */ (save).disabled = !moved().length; };
  const fields = BRAND_FIELDS.map(([k, label, max, ph]) => {
    const id = `brand-${k}`;
    const el = h('textarea', { id, rows: k === 'about' ? '3' : '5', maxlength: String(max), placeholder: ph, 'data-k': `brand:${k}` });
    /** @type {any} */ (el).value = typed[k] ?? d[k] ?? '';
    el.addEventListener('input', () => { typed[k] = /** @type {any} */ (el).value; sync(); });
    return h('div', { class: 'mk-field' }, h('label', { for: id }, label), el);
  });
  sync();
  const empty = !d.voice && !d.avoid ? notice('plain', 'info', 'Trang này còn trống', 'Vài dòng về cách nói và điều không nói là bài đầu đã đúng giọng hơn.') : null;
  return [top, h('div', { class: 'bd mk-brand' }, empty, ...fields, h('div', { class: 'row' }, save))];
}
function libCampaign(d) {
  const post = d.delivered && d.ref ? btn('Đăng tay', () => openSheet('item', d.ref), { icon: 'video', k: `post:${d.ref}` }) : null;
  return [hd('clapper', d.title, [d.series ? `Series ${d.series}` : null, d.channel, (d.platforms ?? []).join(', ')].filter(Boolean).join(' · '), post),
    h('div', { class: 'bd' },
      d.stages.length ? h('div', { class: 'mk-steps' }, ...d.stages.map(s => h('div', { class: 'mk-step done' }, h('i'), h('b', null, M.stageLabel(s))))) : null,
      kv([['Thư mục', d.path], ['Nền tảng', platforms(d.platforms)], ['Nhãn AI', d.ai_label === null || d.ai_label === undefined ? '—' : d.ai_label ? 'Nên gắn · bạn quyết' : 'Không'],
        ['Kịch bản', d.owner ? `${d.owner.approved ? 'Bạn đã duyệt' : 'Chưa duyệt'}${d.owner.note ? `: “${d.owner.note}”` : ''}` : 'Chưa ghi ai duyệt'],
        ['Trạng thái', d.delivered ? 'Đã xuất file, chờ bạn đăng rồi dán link' : 'Đội đang dựng video']]))];
}
function libRadar(d) {
  if (!d.rows) return [hd('radar', `Radar ${d.channel}, ${d.date}`, d.file), h('div', { class: 'bd' }, notice('plain', 'info', 'Chưa đọc được file radar', 'Cần thư mục marketing (MARKETING_ROOT) để đọc file này.'))];
  const picked = d.rows.filter(r => r.onboard === 'yes').length;
  const pick = (r, value, label) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(r.onboard === value), 'data-k': `mark:${r.n}:${value}`, onclick: async () => {
      const next = r.onboard === value ? null : value;
      const out = await act('mark', { file: d.file, row: r.n, onboard: next }, b);
      if (out) { r.onboard = out.onboard; renderMain(); }
    } }, label);
    return b;
  };
  return [hd('radar', `Radar ${d.channel}, ${M.nodeLabel({ kind: 'radar', label: d.date }).replace(/^Radar /, '')}`, `${d.rows.length} mục · ${picked ? `bạn chọn ${picked} mục` : 'chưa chọn mục nào'}`),
    h('div', { class: 'bd' },
      h('p', { class: 'lead' }, 'Chọn mục nào nên làm. Lựa chọn ghi thẳng vào cột Onboard? của file radar, ai làm tiếp thì đọc từ đó.'),
      h('div', { class: 'mk-scroll' }, h('table', { class: 'mk-table' },
        h('thead', null, h('tr', null, h('th', null, '#'), h('th', null, 'Tên'), h('th', { class: 'hide-n' }, 'Tín hiệu'), h('th', null, 'Độ dài'), h('th', null, 'Làm?'))),
        h('tbody', null, ...d.rows.map(r => h('tr', null,
          h('td', { class: 'n' }, String(r.n)),
          h('td', null, h('div', { class: 'nm' }, r.title || '—'), h('div', { class: 'cn' }, [r.genre, r.kind].filter(Boolean).join(' · '))),
          h('td', { class: 'hide-n small' }, r.signal || '—'),
          h('td', { class: 'small' }, r.length || '—'),
          h('td', null, h('div', { class: 'mk-pick', role: 'group', 'aria-label': `Làm ${r.title}` }, pick(r, 'yes', 'Có'), pick(r, 'no', 'Không')))))))),
      h('div', { class: 'mk-more flat' }, h('span', { class: 'muted' }, `File ${d.file}`)))];
}
function libMetrics(d) {
  const rows = d.rows ?? [];
  return [hd('table', `Số liệu video, ${d.channel}`, rows.length ? `${rows.length} video` : 'Chưa ghi video nào'),
    h('div', { class: 'bd' }, h('div', { class: 'mk-scroll' }, h('table', { class: 'mk-table' },
      h('thead', null, h('tr', null, h('th', null, 'Ngày đăng'), h('th', null, 'Video'), h('th', { class: 'v' }, '48 giờ'), h('th', { class: 'v' }, '7 ngày'), h('th', null, 'Link'))),
      h('tbody', null, ...(rows.length ? rows.map(r => h('tr', null, h('td', { class: 'small' }, r.posted ?? '—'), h('td', null, h('div', { class: 'nm' }, r.slug ?? '—'), h('div', { class: 'cn' }, r.series ?? '')),
        h('td', { class: 'v small' }, M.num(r.views_48h)), h('td', { class: 'v small' }, M.num(r.views_7d)), h('td', null, M.safeLink(r.url) ? link('Mở', r.url, { icon: 'ext' }) : r.ref ? btn('Dán link', () => openSheet('item', r.ref, { batch: true }), { cls: 'link', icon: 'link', k: `ml:${r.ref}` }) : '—')))
        : [h('tr', null, h('td', { colspan: '5', class: 'empty' }, 'Chưa ghi video nào. Đăng video rồi dán link ở thẻ của video; đội tự ghi dòng ở đây.'))])))),
    h('p', { class: 'mk-fine' }, '“—” là chưa đo được, không phải 0.'))];
}

// ---------- Số liệu ----------

function viewNumbers(v) {
  const cur = S.week === null;
  const weekNav = h('span', { class: 'row' },
    btn('', () => { S.week = v.week.prev; loadTab(); }, { cls: 'ico', icon: 'left', aria: 'Tuần trước', k: 'week:prev' }),
    cur ? null : btn('', () => { const n = M.shiftWeek(v.week.id, 1); S.week = n; loadTab(); }, { cls: 'ico', icon: 'right', aria: 'Tuần sau', k: 'week:next' }),
    cur ? null : btn('Tuần này', () => { S.week = null; loadTab(); }, { cls: 'link', k: 'week:now' }));
  const body = v.rows.map(r => {
    const why = M.whyText(r.why, r.why_args);
    return h('tr', null,
      h('td', null, cm(r.channel), ' ', M.CH[r.channel] ?? r.channel, why ? h('div', { class: 'why-n' }, why) : null),
      h('td', { class: r.published === null ? 'v dash' : 'v' }, M.num(r.published)),
      h('td', { class: r.prev === null ? 'v hide-n dash' : 'v hide-n' }, M.num(r.prev)),
      h('td', { class: r.views === null ? 'v dash' : 'v', title: r.views_kind === 'impressions' ? 'Lượt hiện trên Google' : null }, M.num(r.views)),
      h('td', { class: r.clicks === null ? 'v dash' : 'v' }, M.num(r.clicks)),
      h('td', { class: 'hide-n muted small' }, why));
  });
  const table = h('section', { class: 'mk-card mk-wrap' },
    h('div', { class: 'mk-ch' }, h('span', null, `Tuần ${M.weekLabel(v.week)}`), weekNav, h('span', { class: 'sp' }), h('span', { class: 'muted' }, '“—” là chưa đo được, không phải 0')),
    body.length ? h('table', { class: 'mk-table mk-ntable' },
      h('thead', null, h('tr', null, h('th', null, 'Kênh'), h('th', { class: 'v', title: 'Một bài lên một kênh là một lượt đăng' }, 'Lượt đăng'), h('th', { class: 'v hide-n' }, 'Tuần trước'), h('th', { class: 'v' }, 'Lượt xem'), h('th', { class: 'v' }, 'Bấm vào'), h('th', { class: 'hide-n' }, 'Vì sao chưa có số'))),
      h('tbody', null, ...body)) : emptyRow('Chưa có kênh nào để đếm.'));
  const whys = new Set(v.rows.map(r => r.why));
  const handoffs = v.rows.filter(r => r.why === 'no_posted_links').reduce((n, r) => n + (r.why_args?.n ?? 0), 0);
  const gaps = [];
  if (whys.has('search_console_not_connected')) {
    // P2: the sign-in, once asked, waits in Cần bạn; the row then points there instead of asking again.
    const gsc = S.summary?.gsc;
    const b = gsc?.state === 'needs_person' ? btn('Mở Cần bạn', () => soot.open('soot://needs'), { icon: 'login', k: 'gap:gsc' }) : btn('Nhờ đội nối', () => gscAsk(), { k: 'gap:gsc' });
    gaps.push(row({ lead: sq('', 'chart'), title: gsc?.state === 'needs_person' ? 'Search Console chờ bạn đăng nhập Google' : 'Nối Search Console', sub: 'Thấy lượt hiện và lượt bấm của từng bài blog trên Google', wrap: true, end: b }));
  }
  const firstVideo = v.rows.find(r => r.why === 'no_posted_links')?.why_args?.first ?? null;
  if (handoffs) gaps.push(row({ lead: sq('', 'link'), title: `Dán link ${handoffs} video TikTok đã đăng`, sub: 'Có link thì Soot đọc lượt xem 48 giờ và 7 ngày', wrap: true, end: btn('Dán link', () => firstVideo ? openSheet('item', firstVideo, { batch: true }) : go('content', 'scheduled'), { icon: 'link', k: 'gap:videos' }) }));
  if (whys.has('not_read_yet')) gaps.push(row({ lead: sq('', 'info'), title: 'Chưa đếm người đọc mạng xã hội', sub: 'Máy chủ đăng bài ghi bài nào đã lên, chưa ghi ai đọc. Lượt xem X và Facebook là “—” cho tới khi có nguồn số.', wrap: true }));
  if (whys.has('by_hand')) gaps.push(row({ lead: sq('', 'info'), title: 'Bài bạn đăng tay chưa có số', sub: 'Đội đếm lượt đăng từ link bạn dán; lượt xem trên X, Facebook và cộng đồng là “—”.', wrap: true }));
  return [table, gaps.length ? card('Để có số người đọc', null, ...gaps) : null];
}

const TAB = { today: viewToday, content: viewContent, channels: viewChannels, library: viewLibrary, numbers: viewNumbers, videos: (v) => V.view(v, U), campaigns: (v) => Camp.view(v, U) };

// ---------- sheets ----------

function openSheet(kind, key, form = {}) {
  // A sheet opened from another sheet keeps the first opener, so Esc returns focus to the page.
  const opener = S.sheet?.opener ?? document.activeElement;
  S.sheet = { kind, key, data: null, error: null, form: { ...form }, opener, extra: null };
  renderSheet(true);
  fetchSheet();
}
/**
 * Close from the sheet's own close, the scrim or Esc. A setup with typed input
 * asks once ("Bỏ phần đã nhập?") before it drops what was typed.
 */
function requestClose() {
  const s = S.sheet;
  if ((s?.kind === 'setup' || s?.form.edit) && s.form.dirty && !s.form.saved && !s.form.askClose) {
    s.form.askClose = true;
    renderSheet();
    /** @type {HTMLElement | null} */ (sheetHost.querySelector('[data-k="su:drop"], [data-k="ed:drop"]'))?.focus();
    return;
  }
  closeSheet();
}
function closeSheet() {
  const opener = S.sheet?.opener;
  S.sheet = null;
  renderSheet();
  if (opener && opener.isConnected) opener.focus();
}
/** What a sheet shows, read for its kind. */
async function sheetData(s) {
  if (s.kind === 'setup') return { hub: hubSource() };
  if (s.kind === 'item' || s.kind === 'uncertain') return read('item', { ref: String(s.key).split(':')[0] });
  if (s.kind === 'channel') return read('channel', { key: s.key });
  if (s.kind === 'campaign') return Camp.read(U, s.key);
  if (s.kind === 'campaign-new') return S.views.campaigns ?? Camp.read(U);
  const [ch, lib] = await Promise.allSettled([S.views.channels ? Promise.resolve(S.views.channels) : read('channels'), S.views.library ? Promise.resolve(S.views.library) : read('library')]);
  return { channels: ch.status === 'fulfilled' ? ch.value : null, library: lib.status === 'fulfilled' ? lib.value : null };
}
async function fetchSheet() {
  const s = S.sheet;
  if (!s) return;
  // A sheet read again (after a write, or the live refresh) keeps the newest answer, whichever comes last.
  const n = (s.reads = (s.reads ?? 0) + 1);
  let data = null, error = null;
  try { data = await sheetData(s); } catch (e) { error = e; }
  if (n !== s.reads) return;
  if (!error) s.data = data;
  s.error = error;
  if (S.sheet === s) renderSheet(true);
}
/** A live refresh redraws an open sheet only while nothing in it is being typed. */
async function refreshSheet() {
  const s = S.sheet;
  if (!s || ['create', 'setup', 'campaign-new'].includes(s.kind) || s.form.dirty || s.form.editing || P.playing()) return;
  if (sheetHost.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '')) return;
  await fetchSheet();
}
function renderSheet(focus = false) {
  const s = S.sheet, had = sheetHost.contains(document.activeElement) ? document.activeElement : null;
  if (!s) { P.release(U); sheetHost.replaceChildren(); return; }
  const parts = s.error ? sheetFailed(s) : !s.data ? sheetLoading(s) : SHEET[s.kind](s);
  const aside = h('aside', { class: `mk-sheet ${parts.w ?? ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sheet-title' },
    h('div', { class: 'sh' }, h('div', { class: 't' }, h('h2', { id: 'sheet-title', tabindex: '-1' }, parts.title), parts.sub ? h('p', null, ...parts.sub) : null),
      btn('', requestClose, { cls: 'ico', icon: 'x', iconCls: '', aria: 'Đóng' })),
    h('div', { class: 'sb' }, ...parts.body),
    parts.foot ? h('div', { class: 'sf' }, ...parts.foot) : null);
  sheetHost.replaceChildren(h('div', { class: 'mk-scrim', onclick: requestClose }), aside);
  /** @type {HTMLElement|null} */ (focus ? aside.querySelector('#sheet-title') : E.refocus(had, aside))?.focus();
}
const sheetLoading = (s) => ({ title: s.kind === 'create' ? 'Tạo nội dung' : s.kind === 'campaign-new' ? 'Tạo chiến dịch' : s.kind === 'setup' ? Setup.title(S) : 'Đang mở…', sub: null, body: [skRow(), skRow(), skRow()], foot: null,
  w: s.kind === 'setup' ? 'w480' : ['create', 'campaign', 'campaign-new'].includes(s.kind) ? 'w520' : '' });
const sheetFailed = (s) => ({ title: 'Không mở được', sub: null, body: [notice('partial', 'x_circle', 'Chưa đọc được mục này', M.errorText(s.error), btn('Thử lại', () => { s.error = null; renderSheet(); fetchSheet(); }))], foot: null });

function planBlock(d) {
  const plan = d.plan ?? [];
  if (!plan.length) return null;
  return h('div', { class: 'mk-sec' }, h('h3', null, ic('send', 's12'), 'Lên ở đâu, lúc nào'),
    h('div', { class: 'mk-plan' }, ...plan.map(p => {
      const x = M.planText(p, ctx(), d.state);
      const url = M.safeLink(p.url);
      return h('div', { class: 'mk-row' }, cm(p.channel, ['no_account', 'channel_not_connected'].includes(p.state)),
        h('div', { class: 'main' }, h('div', { class: 'ttl' }, [M.CH[p.channel] ?? p.channel, p.account].filter(Boolean).join(' · '), p.lang && d.plan.filter(q => q.channel === p.channel).length > 1 ? h('span', { class: 'muted' }, ` ${M.LANG[p.lang] ?? p.lang}`) : null),
          h('div', { class: 'sub' }, h('span', null, x.line))),
        h('div', { class: 'end' }, url ? link('Mở', url) : null, tag(x.tag, x.tone)));
    })),
    plan.some(p => p.about) ? h('p', { class: 'mk-fine' }, 'X và Facebook lên khoảng giờ ghi: máy đăng nhận bài theo lượt.') : null);
}
function langBlock(l) {
  const where = [M.LANG[l.lang] ?? l.lang, l.site && l.slug ? `${l.site}/${l.slug}` : null].filter(Boolean).join(' · ');
  const bl = M.blocks(l.body, 60);
  const art = h('article', { class: 'mk-art' }, l.summary ? h('p', { class: 'lead' }, l.summary) : null,
    ...(bl.length ? groupList(bl) : [h('p', { class: 'muted' }, l.body === null ? 'Chưa đọc được nội dung bài này.' : 'Bài trống.')]));
  return h('div', { class: 'mk-sec' }, h('h3', null, ic('file', 's12'), where), l.title ? h('h4', null, l.title) : null, art,
    h('div', { class: 'row' }, M.safeLink(l.preview) ? link('Xem như trên blog', l.preview) : null, M.safeLink(l.url) ? link('Mở bài đã lên', l.url) : null));
}
function groupList(bl) {
  const out = [];
  let ul = null;
  for (const b of bl) {
    if (b.kind === 'li') { if (!ul) { ul = h('ul'); out.push(ul); } ul.append(h('li', null, b.text)); continue; }
    ul = null;
    out.push(b.kind === 'h' ? h('h4', null, b.text) : h('p', null, b.text));
  }
  return out;
}
function urlField(s, channel, account, extra) {
  const input = h('input', { id: 'f-url', type: 'url', inputmode: 'url', autocomplete: 'off', placeholder: channel === 'tiktok' ? 'https://www.tiktok.com/@…/video/…' : channel === 'x' ? 'https://x.com/…/status/…' : 'https://…', 'aria-describedby': 'f-url-hint', value: s.form.url ?? '' });
  if (s.form.bad) input.setAttribute('aria-invalid', 'true');
  input.addEventListener('input', () => { s.form.url = /** @type {HTMLInputElement} */ (input).value; s.form.dirty = true; input.removeAttribute('aria-invalid'); });
  return h('div', { class: 'mk-field' }, h('label', { for: 'f-url' }, channel === 'tiktok' ? 'Link video đã đăng' : channel === 'blog' ? 'Link bài trên trang' : 'Link bài đã đăng'), input,
    h('span', { class: s.form.bad ? 'err-hint' : 'hint', id: 'f-url-hint' }, `${M.URL_HINT[channel] ?? ''}${account ? ` Tài khoản ${account}.` : ''}${extra ? ` ${extra}` : ''}`));
}
async function confirmPost(s, d, outcome, channel, lang, b, bare = false) {
  const url = String(s.form.url ?? '').trim();
  if (outcome === 'posted' && !bare && !M.validUrl(channel, url)) { s.form.bad = true; renderSheet(); /** @type {HTMLElement} */ (sheetHost.querySelector('#f-url'))?.focus(); return; }
  // P2: a community link is stored on the community channel; its kind only picks the link rule.
  const ch = ['reddit', 'hn', 'devto', 'other'].includes(channel) ? 'community' : channel;
  // The server checks the link too (422 bad_url): the same hint turns red in place, nothing is saved.
  const inPlace = (e) => { if (e?.code !== 'bad_url' || outcome !== 'posted') return false; s.form.bad = true; renderSheet(); /** @type {HTMLElement} */ (sheetHost.querySelector('#f-url'))?.focus(); return true; };
  const out = await act('confirm', { ref: d.ref, outcome, ...(bare ? { no_link: true } : outcome === 'posted' ? { url } : {}), ...(ch !== 'tiktok' ? { channel: ch, ...(lang ? { lang } : {}) } : {}) }, b, { onError: inPlace });
  if (!out) return;
  // P2: pasting TikTok links runs as a batch: the next video opens in place of the one just saved.
  if (channel === 'tiktok' && d.queue?.next) { openSheet('item', d.queue.next); toast(`Đã ghi link ${d.queue.pos}/${d.queue.total}. Video kế tiếp.`); load({ quiet: true }); return; }
  closeSheet();
  toast(channel === 'tiktok' ? 'Đã ghi link. Lượt xem có sau 48 giờ.' : channel === 'reddit' ? 'Đã ghi link. Soot theo dõi bình luận; bình luận cần bạn hiện ở Hôm nay.' : bare ? 'Đã ghi bài đã đăng.' : outcome === 'posted' ? 'Đã ghi link. Bài nằm ở Nội dung, mục Đã lên.' : 'Đã đưa về nháp. Không có gì đăng lại khi bạn chưa duyệt.');
  load({ quiet: true });
}

// P2 ---------- copy, pretest, kinds ----------

/** Copy text for the founder. The frame may refuse the clipboard; the text is then selected for ⌘C. */
function copyBtn(text, label, k, cls) {
  const b = btn(label, async () => {
    try { await navigator.clipboard.writeText(text); toast('Đã chép.'); return; } catch { /* sandboxed frame: fall back */ }
    const ta = /** @type {HTMLTextAreaElement} */ (h('textarea', { class: 'mk-copybuf', readonly: true, 'aria-label': label }));
    ta.value = text;
    b.after(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    if (ok) { ta.remove(); toast('Đã chép.'); } else toast('Chưa chép được. Chữ đã được chọn sẵn: bấm ⌘C.', 'err');
  }, { icon: 'copy', k, cls });
  return b;
}
function pretestBlock(s, d, where) {
  const c = ctx();
  const x = M.pretestText(d.pretest, c);
  if (x.state === 'none' && ability('micro_fish') === false) return null; // nothing to run it with, so nothing to offer
  // Top of the sheet: a result (or a run) is read before the article. Bottom: the offer to run one.
  const top = ['done', 'running', 'failed'].includes(x.state);
  if ((where === 'top') !== top) return null;
  const run = (label, cls) => btn(label, () => ask({ text: `Thử ${M.piece(d.title)} với người đọc giả lập`, data: { ref: d.ref, instruction: `Thử bài ${d.ref} (${d.title}) với người đọc giả lập bằng Micro Fish, rồi lưu kết luận vào bài (item_save meta pretest).` } }, 'Đã nhờ đội thử. Kết luận hiện ở đây khi xong.', { request_id: `pretest-${d.ref}-${d.revision ?? 1}${x.state === 'none' ? '' : `-${Date.now() % 1e6}`}` }).then(() => load({ quiet: true })).catch(() => {}), { cls, icon: 'flask', k: 'pretest:run' });
  const h3 = h('h3', null, ic('flask', 's12'), 'Thử với người đọc giả lập');
  switch (x.state) {
    case 'none': return h('div', { class: 'mk-sec' }, h3,
      h('div', { class: 'mk-row act flat' }, h('div', { class: 'main' }, h('div', { class: 'sub wrap' }, h('span', null, 'Một nhóm người đọc giả lập gặp bài này giữa các bài khác trên bảng tin, rồi nói họ có đọc tiếp không và vì sao. Mất 5–10 phút, tính vào ngân sách AI của đội. Cần một chỗ chạy người đọc giả lập đã lập sẵn; chưa có thì đội báo lại.'))),
        h('div', { class: 'end' }, run('Thử với người đọc giả lập'))));
    case 'unavailable': return h('div', { class: 'mk-sec' }, h3,
      h('div', { class: 'mk-row act flat' }, h('div', { class: 'main' }, h('div', { class: 'ttl wrap' }, x.title), h('div', { class: 'sub wrap' }, h('span', null, `${x.hint} Duyệt không cần bước này.`)))));
    case 'running': return h('div', { class: 'mk-verdict run', role: 'status' }, sq('run', 'flask'), h('div', { class: 'main' }, h('b', null, x.title), h('span', null, x.hint)));
    case 'failed': return h('div', { class: 'mk-verdict', role: 'status' }, sq('wait', 'flask'), h('div', { class: 'main' }, h('b', null, x.title), h('span', null, x.hint)), h('div', { class: 'end' }, run('Thử lại')));
    case 'done': {
      const report = d.pretest.conversation_id ? btn('Xem cả báo cáo', () => soot.open(`soot://conversation/${encodeURIComponent(d.pretest.conversation_id)}`), { cls: 'link', icon: 'ext', k: 'pretest:report' }) : null;
      return h('div', { class: `mk-verdict ${x.tone}` },
        sq(x.tone === 'ok' ? 'ok' : x.tone === 'err' ? 'err' : 'wait', x.tone === 'ok' ? 'check_circle' : x.tone === 'err' ? 'x_circle' : 'pen'),
        h('div', { class: 'main' },
          h('span', { class: 'k' }, 'Người đọc giả lập nói'),
          h('b', null, x.title),
          h('span', null, x.line),
          x.reasons.length ? h('ul', null, ...x.reasons.map(r => h('li', null, r))) : null,
          x.stale ? h('span', { class: 'mk-fine' }, 'Bài đã sửa sau lần thử này.') : null,
          // P2: the desk cannot reject; say where a fix starts when the verdict asks for one.
          x.tone !== 'ok' && d.state === 'approval' ? h('span', { class: 'mk-fine' }, 'Muốn sửa: bấm Gửi lại sửa, ghi điều cần sửa. Đội sửa rồi bài về đây.') : null,
          h('div', { class: 'row' }, report, x.reasons.length && d.state === 'approval' ? copyBtn(x.reasons.join('\n'), 'Chép lý do', 'pretest:copy', 'link') : null, run('Thử lại', 'link'))));
    }
  }
  return null;
}
/** P2: the channels this item will not reach, said before the founder approves. */
function skipWarning(d, skipped) {
  const names = [...new Set(skipped.map(p => M.CH[p.channel] ?? p.channel))];
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} và ${names[names.length - 1]}` : names[0];
  const noAcc = skipped.every(p => p.state === 'no_account');
  const reach = (d.plan ?? []).filter(p => !skipped.includes(p)).map(p => M.CH[p.channel] ?? p.channel);
  const first = skipped[0];
  return notice('warn', 'alert', `${list} chưa ${noAcc ? 'có tài khoản' : 'nối'}: duyệt thì ${skipped.length > 1 ? `${skipped.length} bài này` : `bài ${list}`} không lên`,
    `${reach.length ? `${[...new Set(reach)].join(', ')} vẫn lên sau khi bạn duyệt. ` : ''}Phần cho ${list} nằm lại làm nháp; ${noAcc ? 'có tài khoản' : 'nối kênh'} xong thì đội xin bạn duyệt riêng phần đó.`,
    btn('Sửa kênh', () => openSheet('channel', first.channel), { k: 'skip:fix' }));
}
function communityBlock(d, s) {
  const c = d.community;
  if (!c) return null;
  const where = c.target?.label ?? M.targetText(c.target);
  return h('div', { class: 'mk-sec' }, h('h3', null, ic('users', 's12'), `Bài cho ${where}`),
    h('div', { class: 'mk-langs one' },
      h('div', { class: 'mk-lang' }, h('div', { class: 'lh' }, h('b', null, 'Tiêu đề')), h('div', { class: 'body' }, c.title ?? '—'),
        c.title_max ? h('div', { class: 'cnt' }, `${M.num((c.title ?? '').length)}/${M.num(c.title_max)} ký tự`) : null),
      h('div', { class: 'mk-lang' }, h('div', { class: 'lh' }, h('b', null, c.target?.kind === 'hn' ? 'Link hoặc nội dung' : 'Nội dung')), h('div', { class: 'body' }, c.body ?? '—'))),
    c.target?.rules ? h('p', { class: 'mk-fine' }, `Luật của ${where}: ${c.target.rules}`) : null);
}
function newsBlock(d) {
  const n = d.newsletter;
  if (!n) return null;
  const bl = M.blocks(n.body, 40);
  return h('div', { class: 'mk-sec' }, h('h3', null, ic('mail', 's12'), 'Thư'),
    kv([['Tiêu đề thư', n.subject], ['Dòng xem trước', n.preheader], ['Người nhận', n.subscribers === null || n.subscribers === undefined ? 'Chưa có danh sách người nhận' : `${M.num(n.subscribers)} người đăng ký`]]),
    h('article', { class: 'mk-art' }, ...(bl.length ? groupList(bl) : [h('p', { class: 'muted' }, 'Chưa đọc được nội dung thư.')])));
}
/** P2: the newsletter after approval: send through the team's email, or export for the founder's own tool. */
function sendBlock(s, d) {
  const n = d.newsletter ?? {};
  const email = ability('email');
  const out = [];
  if (d.state === 'sending') out.push(notice('plain', 'send', 'Chờ bạn duyệt lần gửi', `Đội đã soạn lần gửi tới ${M.num(n.subscribers ?? 0)} người. App Soot hỏi bạn trong Cần bạn; thư đi khi bạn bấm duyệt ở đó.`));
  else if (email === false) out.push(notice('plain', 'info', 'Đội chưa gửi được email', 'Xuất thư ra file rồi gửi bằng công cụ bạn đang dùng.', btn('Nhờ Lead thêm email', () => toLead('Thêm plugin email cho đội để gửi bản tin sau khi tôi duyệt.'), { cls: 'link', icon: 'send', k: 'nl:add' })));
  else if (email !== false && d.state === 'handoff' && n.subscribers) {
    // The link needs the team's id; a host that does not name the team gets the words without the link.
    const team = S.summary?.team?.id ?? null;
    out.push(h('p', { class: 'mk-fine' }, 'Bấm Gửi thì app Soot hỏi bạn duyệt lần gửi một lần nữa, vì gửi email là việc ra ngoài. Không muốn hỏi lại: đặt Gửi email là Tự làm trong ',
      team ? btn('Quyền của đội', () => soot.open(`soot://team/${encodeURIComponent(team)}/perms`), { cls: 'link', k: 'nl:perms' }) : 'Quyền của đội', '.'));
  }
  if (n.subscribers === null || n.subscribers === undefined) out.push(subscribersBlock(s, null));
  if (n.export) {
    // The files are on this machine: copy a path and open it in the founder's own mail tool. Đã gửi xong is the footer's.
    const paths = n.export.paths ?? [];
    const kind = (p) => (/\.html$/.test(p) ? 'HTML' : /\.txt$/.test(p) ? 'chữ' : '');
    const team = teamFolder(d);
    out.push(h('div', { class: 'mk-sec' }, h('h3', null, ic('download', 's12'), 'Đã xuất ra file'),
      kv([['Lúc', M.when(n.export.at, Date.now())], ['File', (n.export.files ?? []).join(', ')], ['Ở đâu', team ? `Trong ${TEAM_FOLDER_WHERE}` : 'Thư mục bản tin, trong thư mục marketing']]),
      paths.length && team ? h('p', { class: 'mk-fine' }, TEAM_FOLDER_HOW) : null,
      paths.length ? h('div', { class: 'row' }, ...paths.map((p, i) => copyBtn(p, paths.length > 1 && kind(p) ? `Chép đường dẫn bản ${kind(p)}` : 'Chép đường dẫn', `nl:path:${i}`)), team ? pickFolderBtn('nl:root') : null) : null));
  }
  return out;
}
/** The newsletter's recipients, pasted on the desk: one address a line. The desk writes the list to the
 *  newsletter folder and only ever shows how many people it holds. */
function subscribersBlock(s, count) {
  const f = s.form;
  const has = count !== null && count !== undefined;
  const ta = /** @type {HTMLTextAreaElement} */ (h('textarea', { id: 'f-subs', rows: '4', maxlength: '100000', placeholder: 'ten@vidu.vn\nban@vidu.vn', 'aria-describedby': 'f-subs-hint', 'aria-invalid': f.subsBad ? 'true' : null, autocomplete: 'off', spellcheck: 'false' }));
  ta.value = f.subs ?? '';
  ta.addEventListener('input', () => { f.subs = ta.value; f.dirty = true; if (f.subsBad) { f.subsBad = false; ta.removeAttribute('aria-invalid'); } });
  const save = btn(has ? 'Thay danh sách' : 'Lưu danh sách', async () => {
    const list = String(f.subs ?? '').trim();
    if (!list) { f.subsBad = true; renderSheet(); /** @type {HTMLElement} */ (sheetHost.querySelector('#f-subs'))?.focus(); return; }
    const out = await act('subscribers', { list }, save, { onError: (e) => { if (e?.code !== 'no_addresses') return false; f.subsBad = true; renderSheet(); return true; } });
    if (!out) return;
    f.subs = ''; f.subsBad = false; f.dirty = false;
    toast(`Đã lưu ${M.num(out.count)} người nhận${out.skipped ? `, bỏ ${M.num(out.skipped)} dòng không phải địa chỉ` : ''}.`);
    if (S.sheet) S.sheet.data = null;
    fetchSheet();
    load({ quiet: true });
  }, { cls: has ? '' : 'primary', icon: 'mail', k: 'subs:save' });
  return h('div', { class: 'mk-sec' }, h('h3', null, ic('mail', 's12'), has ? `${M.num(count)} người nhận` : 'Chưa có danh sách người nhận'),
    h('div', { class: 'mk-field' }, h('label', { for: 'f-subs' }, has ? 'Thay bằng danh sách mới' : 'Dán địa chỉ email, mỗi dòng một người'), ta,
      h('span', { class: f.subsBad ? 'err-hint' : 'hint', id: 'f-subs-hint' }, f.subsBad ? 'Chưa thấy địa chỉ email nào. Mỗi dòng một địa chỉ, ví dụ ten@vidu.vn.' : `${has ? 'Lưu thì thay cả danh sách cũ. ' : ''}Đội ghi vào thư mục bản tin và chỉ hiện số người, không hiện địa chỉ.`)),
    h('div', { class: 'row' }, save));
}
function exportBtn(d, cls) {
  const b = btn(d.newsletter?.export ? 'Xuất lại' : 'Xuất ra file', async () => {
    const out = await act('export', { ref: d.ref }, b);
    if (!out) return;
    toast(`Đã xuất ${(out.files ?? []).length} file vào thư mục bản tin.`);
    S.sheet && (S.sheet.data = null);
    fetchSheet();
  }, { cls, icon: 'download', k: 'nl:export' });
  return b;
}
/** P2: a social post the founder posts by hand (no máy đăng for this channel). */
function handSocialBlock(s, d, p) {
  const post = d.posts.find(x => x.channel === p.channel && (!p.lang || x.lang === p.lang)) ?? d.posts[0];
  const open = p.channel === 'x' ? 'https://x.com/compose/post' : p.channel === 'facebook' ? 'https://www.facebook.com/' : null;
  const left = (d.plan ?? []).filter(q => q.state === 'handoff').length;
  /** @type {HTMLElement|null} */
  const bare = ['facebook', 'x'].includes(p.channel) ? btn('Ghi là đã đăng', () => confirmPost(s, d, 'posted', p.channel, p.lang, bare, true), { cls: 'link', k: 'save-bare' }) : null;
  return h('div', { class: 'mk-sec mk-hand' },
    P.card(U, { who: p.account ?? '', via: `${M.CH[p.channel] ?? p.channel}${left > 1 ? ` · còn ${left} bài` : ''}`, text: post?.text ?? null, len: post?.len ?? null, max: post?.max ?? null, copy: post?.text ?? null, copyK: 'cp:post', empty: 'Chưa đọc được nội dung.', link: post?.link ?? null }),
    h('p', { class: 'mk-fine' }, 'Chép bài, đăng lên trang của bạn, rồi dán link vào đây.'),
    open ? h('div', { class: 'row' }, link(`Mở ${M.CH[p.channel]}`, open, { cls: '', k: 'hand:open' })) : null,
    urlField(s, p.channel, null), bare ? h('p', { class: 'mk-fine' }, 'Đăng rồi mà không lấy được link? ', bare) : null);
}

/** The library is the team's own folder (the default): a hidden folder of Soot that Finder and the file picker do
 *  not show. A hand-off then says where its file is in words and offers a folder the founder can open. */
function teamFolder(d) { return ((d?.sources ?? S.summary?.sources ?? []).find(x => x.id === 'library')?.root_kind) === 'team'; }
const TEAM_FOLDER_WHERE = 'thư mục riêng của đội, một thư mục ẩn trên máy chạy Soot mà Finder không hiện sẵn';
const TEAM_FOLDER_HOW = 'Chép đường dẫn, rồi ở ô chọn file bấm ⌘⇧G và dán vào.';
const pickFolderBtn = (k) => btn('Chọn thư mục dễ mở hơn', () => soot.open('soot://settings/setup?key=MARKETING_ROOT'), { cls: 'link', icon: 'folder', k });

/** The TikTok hand-off, in the same steps as X and Facebook: copy the caption, copy the video's path, paste the link. */
function handTiktokBlock(s, d) {
  const v = d.video ?? {}, far = v.remote ?? null;
  const tk = v.tiktok ?? null;
  const account = v.account ?? null, team = teamFolder(d), pictures = v.pictures?.length ?? 0;
  return h('div', { class: 'mk-sec' }, h('h3', null, ic('video', 's12'), `Đăng tay lên TikTok${account ? `, ${account}` : ''}`),
    h('ol', { class: 'mk-steplist' },
      tk?.caption ? h('li', null, h('div', { class: 'grow' }, h('b', null, 'Chép chú thích'), h('span', null, `${M.num([...tk.caption].length)} ký tự.`), h('div', null, copyBtn(tk.caption, 'Chép chú thích', 'cp:caption')))) : null,
      far ? Far.fileStep(far, U) : h('li', null, h('div', { class: 'grow' }, h('b', null, pictures ? `Chọn cả ${pictures} ảnh, theo số thứ tự` : 'Chọn file video'),
        h('span', null, tk?.path && team ? `${pictures ? 'Ảnh' : 'Video'} nằm trong ${TEAM_FOLDER_WHERE}. ${TEAM_FOLDER_HOW}` : tk?.path ?? (tk?.file ? `${tk.file}, trong thư mục marketing` : 'Trong thư mục 08-delivery của chiến dịch.')),
        tk?.path ? h('div', { class: 'row' }, copyBtn(tk.path, 'Chép đường dẫn', 'cp:video'), team ? pickFolderBtn('cp:root') : null) : null)),
      h('li', null, h('div', { class: 'grow' }, h('b', null, 'Mở TikTok'), h('span', null, `${pictures ? 'Chọn đăng ảnh, tải các ảnh' : 'Tải video'} lên${account ? ` bằng ${account}` : ''}, dán chú thích rồi bấm Đăng.`), h('div', null, link('Mở TikTok', 'https://www.tiktok.com/upload', { cls: '', k: 'tk:open' })))), Far.commentStep(far, U),
      h('li', null, h('div', { class: 'grow' }, h('b', null, 'Dán link video đã đăng'), urlField(s, 'tiktok', account)))));
}

function sheetItem(s) {
  const d = s.data;
  const by = M.whoText(d.by);
  const body = [];
  const foot = [];
  // A hubless post in its review window is a P- ref; stop pulls it from the queue.
  const canStop = M.ITEM_REF.test(d.ref) || (/^P-[0-9A-F]{10}$/.test(d.ref) && E.owns(d));
  // Spec §5.1: verdict, state notice, content, hand-off, pre-test offer, plan, technical details.
  const pt = pretestBlock(s, d, 'top');
  if (pt) body.push(pt);
  const skipped = d.state === 'approval' ? (d.plan ?? []).filter(p => ['no_account', 'channel_not_connected'].includes(p.state)) : [];
  if (skipped.length) body.push(skipWarning(d, skipped));
  else if (d.state === 'approval') body.push(notice('plain', 'info', null, 'Đây là nguyên văn sẽ lên. Bấm Duyệt… để mở thẻ duyệt; muốn sửa thì bấm Gửi lại sửa, ghi điều cần sửa.'));
  if (d.state === 'granted') body.push(notice('plain', 'check_circle', 'Bạn đã duyệt', 'Đội đang xếp lịch cho từng bài. Xong thì bài hiện ở Sắp lên.'));
  if (d.state === 'revising') body.push(notice('plain', 'pen', 'Đã gửi lại cho đội', `${d.note ? `Ghi chú của bạn: “${d.note}”${/[.!?…]$/.test(d.note.trim()) ? '' : '.'} ` : ''}Bản mới về đây và chờ bạn duyệt lại.`));
  if (d.state === 'stopped') body.push(notice('plain', 'stop', d.video ? 'Bạn đã bỏ video này' : 'Bạn đã dừng bài này', d.video ? 'Video không nằm trong danh sách chờ đăng nữa. File vẫn còn.' : 'Bài không lên kênh nào. Muốn làm tiếp thì nhờ đội mở lại.'));
  if (d.state === 'waiting') body.push(notice('warn', 'message', 'Đội đang chờ bạn trả lời', `${d.note ? `“${d.note}”${/[.!?…]$/.test(d.note.trim()) ? '' : '.'} ` : ''}Câu hỏi nằm trong Cần bạn; bạn trả lời ở đó thì đội làm tiếp.`, btn('Mở Cần bạn', () => soot.open('soot://needs'), { icon: 'right', k: 'wait:needs' })));
  if (d.state === 'asked') body.push(notice('plain', 'activity', 'Đã giao cho đội', 'Bài về đây khi xong để bạn đọc trước khi đăng.'));
  if (d.state === 'drafting' && d.note === 'approval_expired') body.push(notice('plain', 'hourglass', 'Thẻ duyệt cũ đã hết hạn', 'Đội gửi lại khi bài sẵn sàng.'));
  if (d.state === 'no_channel') body.push(notice('plain', 'alert', 'Chưa có kênh để đăng', 'Tạo hoặc nối tài khoản thì đội gửi bài đi duyệt. Hoặc dừng bài.'));
  if (d.state === 'written') body.push(notice('plain', 'check_circle', 'Đã ghi vào thư mục site', 'Bài nằm trong thư mục blog. Trang lên khi bạn đưa site lên; dán link bài lúc đó để đội đọc số Google.'));
  if (d.has_files === false && !d.hubless && d.format !== 'video') body.push(notice('plain', 'info', 'Chưa có tệp', 'Bài này chỉ có trên máy chủ đăng bài, chưa có thư mục trong thư mục marketing.'));
  const signed = (d.plan ?? []).find(p => p.reason === 'signed_out');
  if (signed) body.push(notice('partial', 'x_circle', `Đứng vì ${signed.account ?? M.CH[signed.channel]} đã đăng xuất`, `Bài đã duyệt mà 48 giờ chưa lên thì về nháp.${signed.returns_at ? ` Bài này về nháp ${M.when(signed.returns_at, Date.now())} và cần duyệt lại.` : ''}`));
  if (d.topic && !d.langs.length && !d.posts.length && !d.community && !d.newsletter) body.push(h('div', { class: 'mk-sec' }, h('h3', null, 'Đề tài'), h('div', { class: 'mk-quote' }, d.topic)));
  // A social post the founder posts by hand: its plan row says handoff, whatever the item's own state (its blog may
  // still wait for its slot), so the blocker's Đăng tay always lands on the steps and Lưu link.
  const hand = !d.video && d.format !== 'community' && d.format !== 'newsletter' ? d.state !== 'stopped' && (d.plan ?? []).find(p => p.state === 'handoff' && ['x', 'facebook'].includes(p.channel)) || null : null;
  const t = d.community?.target;
  // Content.
  if (d.format === 'community') body.push(communityBlock(d, s));
  for (const l of d.langs) body.push(langBlock(l));
  if (d.newsletter) body.push(newsBlock(d));
  const posts = d.format === 'community' || hand ? null : P.postsBlock(d, U);
  if (posts) body.push(posts);
  // A launch plugin carries its community post (Show HN …) for the same one approval; after approval it becomes its own community handoff.
  if (d.format === 'launch' && d.community) body.push(communityBlock(d, s));
  if (d.video) body.unshift(...P.videoTop(d, U));
  // Hand-off: what the founder does next, after the words it is about.
  if (['handoff', 'exported', 'sending'].includes(d.state) && d.format === 'newsletter') body.push(...sendBlock(s, d));
  if (hand) body.push(handSocialBlock(s, d, hand));
  if (d.format === 'community' && d.state === 'handoff') {
    const submit = M.submitUrl(t);
    const c = d.community ?? {};
    const where = t?.label ?? M.targetText(t);
    // Soot never posts to these sites: four steps, the founder's own hands and account.
    body.push(h('div', { class: 'mk-sec' }, h('h3', null, ic('link', 's12'), 'Bạn đăng'),
      h('ol', { class: 'mk-steplist' },
        h('li', null, h('div', { class: 'grow' }, h('b', null, 'Chép tiêu đề'), h('span', null, `${M.num((c.title ?? '').length)} ký tự.`), h('div', null, copyBtn(c.title ?? '', 'Chép tiêu đề', 'cp:title')))),
        h('li', null, h('div', { class: 'grow' }, h('b', null, 'Chép nội dung'), h('span', null, t?.kind === 'hn' ? 'Link hoặc nội dung, dán vào ô dưới tiêu đề.' : 'Dán vào ô nội dung.'), h('div', null, copyBtn(c.body ?? '', 'Chép nội dung', 'cp:body')))),
        h('li', null, h('div', { class: 'grow' }, h('b', null, 'Mở trang đăng'), h('span', null, submit ? `Trang đăng bài của ${where}, bằng tài khoản của bạn.` : `Mở ${where} và đăng bằng tài khoản của bạn.`), submit ? h('div', null, link('Mở trang đăng', submit, { cls: '', k: 'cm:open' })) : null)),
        h('li', null, h('div', { class: 'grow' }, h('b', null, 'Dán link bài đã đăng'), urlField(s, M.communityKind(t), null, t?.kind === 'reddit' ? 'Có link thì Soot theo dõi bình luận.' : null))))));
  }
  const order = d.video ? V.orderBlock(d, U) : null;
  if (order) body.push(order);
  if (d.video && (d.state === 'handoff' || P.problemOf(d) === 'big')) body.push(handTiktokBlock(s, d));
  if (d.state === 'written') body.push(h('div', { class: 'mk-sec' }, h('h3', null, ic('link', 's12'), 'Trang đã lên?'), urlField(s, 'blog', null)));
  const ptb = pretestBlock(s, d, 'bottom');
  if (ptb && (d.state === 'approval' || (d.stage === 'making' && (d.langs.length || d.posts.length || d.community || d.newsletter)))) body.push(ptb);
  const plan = hand && d.plan.length === 1 ? null : planBlock(d); // one post by hand: the steps above already say where
  if (plan) body.push(plan);
  const del = V.deleteButton(d, U);
  if (del) body.push(h('div', { class: 'mk-vdel' }, h('span', null, 'Không cần video này nữa? Xoá cả file và dữ liệu, không lấy lại được.'), del));
  body.push(support([['Mã', d.ref], ['Thư mục', d.files], ['Thẻ duyệt', d.approval?.id], ['Bài trên máy chủ', [...d.langs.map(l => l.site && `${l.site}/${l.slug} bản ${l.revision ?? '—'}`), ...d.posts.map(p => p.id && `${p.id} bản ${p.revision ?? '—'}`)].filter(Boolean).join(', ')], ['File video', d.video?.dir]]));

  if (d.state === 'approval') {
    foot.push(h('span', { class: 'note' }, skipped.length ? `Duyệt thì ${[...new Set(skipped.map(p => M.CH[p.channel]))].join(', ')} không lên.` : 'Mở thẻ duyệt.'));
    if (canStop) foot.push(stopButton(d.ref));
    foot.push(btn('Duyệt…', () => soot.open(`soot://needs/approve/${d.approval.id}`), { cls: 'primary', disabled: !d.approval?.id, k: 'approve' }));
  } else if (d.state === 'uncertain') {
    foot.push(h('span', { class: 'note' }, 'Kiểm trên kênh rồi báo, để không đăng hai lần.'), btn('Kiểm tra', () => { S.sheet = { ...s, kind: 'uncertain', form: {} }; renderSheet(true); }, { cls: 'primary', k: 'check' }));
  } else if (d.state === 'handoff' && d.video) {
    const q = d.queue;
    const b = btn(q?.next ? `Lưu link · video kế tiếp (${q.pos + 1}/${q.total})` : 'Lưu link', () => confirmPost(s, d, 'posted', 'tiktok', null, b), { cls: 'primary', k: 'save-video' });
    foot.push(h('span', { class: 'note' }, q?.total > 1 ? `Video ${q.pos}/${q.total} chờ link.` : d.video.remote ? `File ở máy ${d.video.remote.machine}.` : 'File nằm trong thư mục chiến dịch trên máy.'),
      q?.next ? btn('Xem video sau', () => openSheet('item', q.next), { cls: 'quiet', k: 'skip-video' }) : null, stopButton(d.ref, 'Không đăng nữa'), b);
  } else if (d.state === 'handoff' && d.format === 'community') {
    const t = d.community?.target;
    const b = btn('Lưu link', () => confirmPost(s, d, 'posted', M.communityKind(t), d.community?.lang ?? null, b), { cls: 'primary', k: 'save-community' });
    foot.push(h('span', { class: 'note' }, 'Soot không đăng lên cộng đồng thay bạn.'), canStop ? stopButton(d.ref, 'Không đăng nữa') : null, b);
  } else if ((d.state === 'handoff' || d.state === 'exported') && d.format === 'newsletter') {
    const email = ability('email');
    const n = d.newsletter ?? {};
    const none = n.subscribers === null || n.subscribers === undefined;
    const send = (cls) => btn('Gửi bản tin…', () => ask({ text: `Gửi ${M.piece(d.title, 'bản tin')} tới ${n.subscribers} người đăng ký. Bản này tôi đã duyệt.`, data: { ref: d.ref, instruction: `Gửi bản tin ${d.ref} (${d.title}) tới ${n.subscribers} người đăng ký qua email send. Bản này tôi đã duyệt.` } }, 'Đã nhờ đội gửi. App Soot hỏi bạn duyệt lần gửi trong Cần bạn.', { request_id: `send-${d.ref}` }).then(() => load({ quiet: true })).catch(() => {}), { cls, icon: 'send', disabled: none, k: 'nl:send' });
    if (n.export) {
      // Exported: the founder sends it with their own tool, so "I sent it" is the one thing left.
      const sent = btn('Đã gửi xong', async () => {
        const r = await act('confirm', { ref: d.ref, outcome: 'sent' }, sent);
        if (!r) return;
        closeSheet();
        toast('Đã ghi là đã gửi. Bản tin nằm ở Đã lên.');
        load({ quiet: true });
      }, { cls: 'primary', icon: 'check_circle', k: 'nl:sent' });
      foot.push(h('span', { class: 'note' }, 'Gửi bằng công cụ của bạn rồi bấm Đã gửi xong.'), exportBtn(d, 'quiet'), sent);
    } else foot.push(h('span', { class: 'note' }, none ? 'Dán danh sách người nhận thì gửi được.' : `Gửi tới ${M.num(n.subscribers)} người.`), email === false ? exportBtn(d, 'primary') : [exportBtn(d), send('primary')]);
  } else if (d.state === 'sending') {
    foot.push(h('span', { class: 'note' }, 'Chờ bạn duyệt lần gửi trong Cần bạn.'), btn('Mở Cần bạn', () => soot.open('soot://needs'), { cls: 'primary', k: 'nl:needs-foot' }));
  } else if (hand) {
    const b = btn('Lưu link', () => confirmPost(s, d, 'posted', hand.channel, hand.lang, b), { cls: 'primary', k: 'save-hand' });
    foot.push(h('span', { class: 'note' }), canStop ? stopButton(d.ref, 'Không đăng nữa') : null, b);
  } else if (d.state === 'written') {
    const b = btn('Lưu link', () => confirmPost(s, d, 'posted', 'blog', d.langs[0]?.lang ?? null, b), { cls: 'primary', k: 'save-blog' });
    foot.push(h('span', { class: 'note' }, 'Không bắt buộc. Có link thì có số Google.'), b);
  } else if (d.state === 'scheduled' || d.state === 'held') {
    foot.push(h('span', { class: 'note' }, d.state === 'held' ? 'Bài đang đứng; sửa chỗ giữ bài thì nó lên ở lượt tới.' : 'Đã duyệt. Bài lên theo nhịp.'));
    if (canStop) foot.push(stopButton(d.ref, 'Dừng, không đăng'));
    if (signed) foot.push(btn('Sửa kênh', () => openSheet('channel', signed.channel), { k: 'fix' }));
  } else if (d.state === 'stopped' && d.video) {
    const b = btn('Đưa lại vào chờ đăng', async () => {
      if (!await act('restore', { ref: d.ref }, b)) return;
      toast('Video lại nằm trong danh sách chờ đăng.');
      load({ quiet: true });
      openSheet('item', d.ref);
    }, { k: 'restore-video' });
    foot.push(h('span', { class: 'note' }), b);
  } else if (d.state === 'stopped') {
    const b = btn('Nhờ đội mở lại', () => ask({ text: `Mở lại ${M.piece(d.title)} để làm tiếp`, data: { ref: d.ref, instruction: `Mở lại bài ${d.ref} (${d.title}) để làm tiếp.` } }, NOTE_ASKED).catch(() => {}), { k: 'reopen' });
    foot.push(h('span', { class: 'note' }), b);
  } else if (d.stage === 'making' && canStop) {
    // Same input under the same ask-<ref>: the app keeps one request, so a resend never doubles the job.
    const again = d.ask_text ? btn('Nhắn lại đội', () => ask(itemAsk(d, d.ref), 'Đã nhắn đội. Trả lời nằm ở Trò chuyện của đội.', { request_id: `ask-${d.ref}` }).catch(() => {}), { cls: 'quiet', icon: 'send', k: 'reask' }) : null;
    // A written draft waited for the weekly run and the desk had no way to send it. The team takes it to its one approval.
    const written = d.state === 'drafting' && !d.video && !!(d.langs.length || d.posts.length || d.community || d.newsletter);
// X and Facebook drafts have no approval card: a reviewed one takes a slot, and the review window shows it before it goes.
    const queued = d.posts.length > 0 && !d.langs.length && !d.community && !d.newsletter;
    const words = queued ? ['Soát và xếp lịch', `Soát bài ${d.ref} (${d.title}): đạt thì check rồi schedule cho đúng bài này. Đừng đổi nội dung nếu không có lỗi.`, 'Đội đang soát bài. Xong thì bài có giờ đăng ở Lịch; bạn dừng được trước giờ đó.']
      : ['Gửi duyệt để đăng', `Đưa bài ${d.ref} (${d.title}) đi duyệt để đăng: soát lại, rồi gọi publish_bundle cho đúng bài này.${d.posts.length ? ' Bài X, Facebook thì check rồi schedule.' : ''} Đừng đổi nội dung nếu không có lỗi.`, 'Đội đang soát bài. Thẻ duyệt sẽ hiện trong Cần bạn; bạn duyệt thì bài mới lên.'];
    const post = btn(words[0], () => ask({ text: `${words[0]} ${M.piece(d.title)}`, data: { ref: d.ref, instruction: words[1] } }, words[2], { request_id: M.requestId(`publish-${d.ref}`), started: closeSheet }).catch(() => {}), { cls: 'primary', icon: 'send', k: 'publish' });
    foot.push(h('span', { class: 'note' }, d.state === 'revising' ? 'Đội đang sửa theo ghi chú của bạn.' : d.ask_text ? 'Đội chưa nhận được việc thì nhắn lại.' : ''), again, stopButton(d.ref), written ? post : null);
  } else if (d.state === 'posted') foot.push(h('span', { class: 'note' }, d.format === 'newsletter' ? 'Đã gửi.' : 'Đã lên.'));
  const wide = d.posts.length > 1 && !hand && d.format !== 'community';
  return { title: T.plainTitle(d.title) || d.ref, sub: [[d.format === 'community' ? `${M.FORMAT.community} · ${M.targetText(d.community?.target)}` : M.FORMAT[d.format] ?? d.format, by].filter(Boolean).join(' · ')], body, foot: P.footFor(s, d, foot.flat(), U), w: wide || d.video ? 'w640' : '' };
}

function sheetUncertain(s) {
  const d = s.data;
  const [, chWant, langWant] = String(s.key).split(':');
  const post = d.posts.find(p => p.status === 'uncertain' && (!chWant || p.channel === chWant) && (!langWant || p.lang === langWant)) ?? d.posts.find(p => p.status === 'uncertain') ?? d.posts[0];
  if (!post) return { title: 'Bài này đã lên chưa?', sub: null, body: [emptyRow('Không còn bài nào cần kiểm tra.')], foot: null };
  const plan = (d.plan ?? []).find(p => p.channel === post.channel && p.lang === post.lang);
  const account = plan?.account ?? null;
  const profile = M.profileUrl(post.channel, account);
  const yes = btn('Lưu link', () => confirmPost(s, d, 'posted', post.channel, post.lang, yes), { cls: 'primary', k: 'u:yes' });
  const no = btn('Không thấy, đưa về nháp', () => confirmPost(s, d, 'not_posted', post.channel, post.lang, no), { k: 'u:no' });
  return {
    title: `Bài này đã lên ${M.CH[post.channel] ?? post.channel} chưa?`, sub: [[M.CH[post.channel], account].filter(Boolean).join(' · ')], w: 'w480',
    body: [
      notice('plain', 'info', null, `Máy đăng nhận bài${plan?.at ? ` lúc ${M.when(plan.at, Date.now())}` : ''} rồi dừng giữa chừng: có thể đã bấm Đăng, có thể chưa. Soot không tự đăng lại để tránh đăng hai lần.`),
      h('div', { class: 'mk-sec' }, h('h3', null, 'Bài cần tìm'), h('div', { class: 'mk-lang' }, h('div', { class: 'lh' }, h('b', null, String(post.lang ?? '').toUpperCase()), [M.CH[post.channel], account].filter(Boolean).join(' · ')), h('div', { class: 'body' }, post.text ?? '—'))),
      h('div', { class: 'mk-sec' }, h('h3', null, `1. Tìm trên ${M.CH[post.channel] ?? post.channel}`), profile ? link(`Mở ${profile.replace('https://', '')}`, profile, { cls: '' }) : h('p', { class: 'mk-fine' }, 'Mở trang của tài khoản trên kênh và tìm bài này.')),
      h('div', { class: 'mk-sec' }, h('h3', null, '2. Báo kết quả'), urlField(s, post.channel, account), h('div', { class: 'row mt8' }, yes, h('span', { class: 'muted' }, 'hoặc'), no)),
      support([['Mã', d.ref], ['Bài trên máy chủ', post.id], ['Bản', post.revision]]),
    ],
    foot: null,
  };
}

// ---------- Tài khoản: an account's browser profile (T3) ----------

const focusIn = (sel) => /** @type {HTMLElement | null} */ (sheetHost.querySelector(sel))?.focus();
/** The app's browser profiles as options; one another account already posts from is shown but cannot be picked. */
function profileSelect(id, list, channel, value, onPick, o = {}) {
  const sel = /** @type {HTMLSelectElement} */ (h('select', { id, 'data-k': o.k, 'aria-describedby': `${id}-hint`, 'aria-invalid': o.bad ? 'true' : null },
    h('option', { value: '', selected: !value, disabled: !!o.required }, o.required ? 'Chọn hồ sơ…' : 'Không dùng hồ sơ'),
    ...list.map(p => { const c = M.profileChoice(p, channel); return h('option', { value: p.id, selected: value === p.id, disabled: !!c.taken }, c.label); })));
  sel.value = value ?? '';
  sel.addEventListener('change', () => onPick(sel.value || null));
  return sel;
}
/** The app has no browser profile yet: one is made in Kho khóa, never on the desk. */
const noProfiles = () => notice('plain', 'info', 'Máy chưa có hồ sơ trình duyệt nào', 'Tạo một hồ sơ trong Kho khóa rồi quay lại đây.', btn('Mở Kho khóa', () => soot.open('soot://settings/browser'), { k: 'acct:profiles' }));
const closeEditor = (s) => { s.form = {}; renderSheet(); };
/** After a binding or a new account: the toast, then the sheet and the desk read again. */
async function bound(s, out, name) {
  s.form = {};
  toast(M.bindToast(out, name));
  await fetchSheet();
  load({ quiet: true });
}
/** Pick another profile for one account line: set_limits {channel, browser_profile}; null unbinds. */
function bindEditor(s, a, list) {
  const f = s.form;
  const chosen = list.find(p => p.id === f.pick) ?? null;
  const sel = profileSelect('acct-profile', list, a.channel, f.pick, (v) => { f.pick = v; f.bad = null; f.dirty = true; renderSheet(); focusIn('#acct-profile'); }, { k: `acct:profile:${a.channel}`, bad: !!f.bad, required: !a.profile });
  const save = btn('Lưu hồ sơ', async () => {
    if ((f.pick ?? null) === (a.profile ?? null)) { closeEditor(s); return; }
    const out = await act('set_limits', { channel: a.channel, browser_profile: f.pick ?? null }, save, {
      // A profile taken meanwhile, or gone from the app, is said under the picker.
      onError: (e) => { if (!['profile_in_use', 'browser_profile_unknown'].includes(e?.code)) return false; f.bad = M.errorText(e); renderSheet(); focusIn('#acct-profile'); return true; },
    });
    if (out) await bound(s, out, chosen?.name);
  }, { cls: 'primary', k: `acct:save:${a.channel}` });
  return h('div', { class: 'mk-card mk-rules' },
    list.length ? h('div', { class: 'mk-field' }, h('label', { for: 'acct-profile' }, `Hồ sơ trình duyệt của ${a.account ?? 'tài khoản'}`), sel,
      h('span', { class: f.bad ? 'err-hint' : 'hint', id: 'acct-profile-hint' }, f.bad ?? M.profileHint(chosen, Date.now()))) : noProfiles(),
    h('div', { class: 'row' }, btn('Huỷ', () => closeEditor(s), { cls: 'quiet', k: 'acct:cancel' }), list.length ? save : null));
}
/** Thêm tài khoản TikTok: a handle and the profile it signs in on (add_account); the new row waits for its sign-in. */
function addEditor(s, list) {
  const f = s.form, x = f.add;
  const chosen = list.find(p => p.id === x.profile) ?? null;
  const handle = /** @type {HTMLInputElement} */ (h('input', { id: 'acct-handle', type: 'text', maxlength: '25', placeholder: '@tentaikhoan', autocomplete: 'off', spellcheck: 'false', 'aria-required': 'true', 'aria-describedby': 'acct-handle-hint', 'aria-invalid': f.bad === 'handle' ? 'true' : null, 'data-k': 'acct:handle' }));
  handle.value = x.handle ?? '';
  handle.addEventListener('input', () => { x.handle = handle.value; f.dirty = true; if (f.bad === 'handle') { f.bad = null; handle.removeAttribute('aria-invalid'); } });
  const sel = profileSelect('acct-new-profile', list, null, x.profile, (v) => { x.profile = v; if (f.bad === 'profile') f.bad = null; f.dirty = true; renderSheet(); focusIn('#acct-new-profile'); }, { required: true, k: 'acct:new-profile', bad: f.bad === 'profile' });
  const wrong = (where, text) => { f.bad = where; f.badText = text; renderSheet(); focusIn(where === 'handle' ? '#acct-handle' : '#acct-new-profile'); };
  const save = btn('Thêm tài khoản', async () => {
    const hd = M.tiktokHandle(x.handle);
    if (!hd) { wrong('handle', M.errorText({ code: 'handle_invalid' })); return; }
    if (!x.profile) { wrong('profile', 'Chọn hồ sơ mà tài khoản này đăng nhập.'); return; }
    const out = await act('add_account', { handle: hd, browser_profile: x.profile }, save, {
      onError: (e) => { const where = { handle_invalid: 'handle', account_exists: 'handle', profile_in_use: 'profile', browser_profile_unknown: 'profile' }[e?.code]; if (!where) return false; wrong(where, M.errorText(e)); return true; },
    });
    if (out) await bound(s, out, chosen?.name);
  }, { cls: 'primary', k: 'acct:create' });
  const hint = (where, id, text) => h('span', { class: f.bad === where ? 'err-hint' : 'hint', id }, f.bad === where ? f.badText : text);
  return h('div', { class: 'mk-card mk-rules' },
    h('div', { class: 'mk-field' }, h('label', { for: 'acct-handle' }, 'Tài khoản TikTok'), handle, hint('handle', 'acct-handle-hint', 'Tên sau dấu @ trên TikTok.')),
    list.length ? h('div', { class: 'mk-field' }, h('label', { for: 'acct-new-profile' }, 'Hồ sơ trình duyệt'), sel, hint('profile', 'acct-new-profile-hint', M.profileHint(chosen, Date.now()))) : noProfiles(),
    h('div', { class: 'row' }, btn('Huỷ', () => closeEditor(s), { cls: 'quiet', k: 'acct:cancel' }), list.length ? save : null));
}
/**
 * A TikTok cell's accounts: each line's state, its profile and its one action. With the app's profiles readable the
 * desk picks a line's profile and adds an account; without, the notice below says why ("—"), as for the sign-in.
 */
function accountsBlock(s, d, c, ch) {
  const f = s.form;
  const list = ch === 'tiktok' && d.profiles?.ok ? d.profiles.list ?? [] : null;
  const accounts = c.accounts ?? [];
  if (!accounts.length && !list) return null;
  const nameOf = (id) => list?.find(p => p.id === id)?.name ?? id;
  const open = (form, at) => { s.form = { editing: true, ...form }; renderSheet(); focusIn(at); };
  const lines = accounts.map(a => {
    const t = M.accountText(a);
    const si = M.signInText(a.sign_in, Date.now());
    const pick = list && f.bind !== a.channel ? btn(a.profile ? 'Đổi hồ sơ' : 'Chọn hồ sơ', () => open({ bind: a.channel, pick: a.profile ?? null }, '#acct-profile'), { cls: 'link', k: `acct:bind:${a.channel}` }) : null;
    const prof = a.profile ? h('span', null, `Hồ sơ ${nameOf(a.profile)}${si ? `: ${si.text}` : ''}`) : list ? h('span', null, 'Chưa chọn hồ sơ') : null;
    return row({ lead: cm(ch), title: a.account ?? a.channel, sub: [h('span', { class: 'ln' }, tag(t.label, t.tone), pick), prof, a.video_channel ? h('span', null, `Thư mục video ${a.video_channel}`) : null].filter(Boolean), wrap: true, end: accountAction(a), cls: 'acct' });
  });
  const editing = f.bind ? accounts.find(a => a.channel === f.bind) : null;
  const add = list && !f.add ? btn('Thêm tài khoản', () => open({ add: { handle: '', profile: null } }, '#acct-handle'), { cls: 'link', icon: 'plus', k: 'acct:add' }) : null;
  return h('div', { class: 'mk-sec' }, h('h3', null, 'Tài khoản', h('span', { class: 'sp' }), add),
    h('div', { class: 'mk-plan' }, ...(lines.length ? lines : [emptyRow('Chưa có tài khoản TikTok nào. Thêm một tài khoản để máy đăng đăng video.')])),
    editing && list ? bindEditor(s, editing, list) : null,
    f.add && list ? addEditor(s, list) : null);
}

/** The posting server knows the team's site: one press sends its blog there instead of into the folder. */
function hubBlogRow() {
  const b = btn('Đăng qua máy chủ', async () => {
    const out = await act('setup', { setup: { blog: 'hub' } }, b);
    if (!out) return;
    closeSheet();
    toast('Blog giờ đăng qua máy chủ đăng bài. Bài vẫn chờ bạn duyệt.');
    load({ quiet: true });
  }, { icon: 'server', k: 'ch:hub' });
  return h('div', null, h('p', { class: 'mk-fine' }, 'Máy chủ đăng bài đã có trang của bạn. Chuyển sang đó thì bài duyệt xong tự lên trang.'), b);
}
function sheetChannel(s) {
  const d = s.data;
  const ch = d.key;
  const c = { ...d.cell, channel: ch };
  const x = M.cellText(c);
  const via = c.via === 'browser' ? 'Máy đăng đăng qua trình duyệt trên Mac này' : c.via === 'api' ? 'Máy chủ đăng bài đăng thẳng' : ch === 'blog' && c.via === 'hub' ? 'Máy chủ đăng bài đưa lên blog' : c.state === 'folder' ? 'Ghi vào thư mục site' : ['by_hand', 'manual'].includes(c.state) ? 'Bạn đăng tay' : null;
  const body = [notice(x.tone === 'err' ? 'partial' : 'plain', x.tone === 'err' ? 'x_circle' : x.tone === 'ok' ? 'check_circle' : 'info', x.l1, M.cellWhat(c))];
  // Tài khoản: one line per TikTok account, its state, its browser profile and its one action. With account lines,
  // each line owns its sign-in and Bật lại, so the steps keep only what is not one account's (the budget).
  const accounts = accountsBlock(s, d, c, ch);
  if (accounts) body.push(accounts);
  const steps = (d.steps ?? []).filter(st => !(c.accounts?.length && st.args?.channel));
  if (steps.length) {
    body.push(h('div', { class: 'mk-sec' }, h('h3', null, c.state === 'signed_out' && !c.accounts?.length ? 'Làm lại từ đầu tới cuối' : 'Các bước'), h('ol', { class: 'mk-steplist' }, ...steps.map(st => {
      const t = M.stepText(st, c);
      let action = null;
      if (st.id === 'sign_in') action = btn(t.button, () => soot.open(st.href ?? 'soot://settings/browser'), { icon: 'login', k: 'step:signin' });
      else if (st.id === 'budget') action = btn(t.button, () => soot.open('soot://needs'), { icon: 'wallet', k: 'step:budget' });
      else if (st.id === 'resume' && t.button) { const b = btn(t.button, () => pauseAccount(st.args.channel, false, b), { icon: 'play', k: 'step:resume' }); action = b; }
      else if (st.id === 'connect') action = btn(t.button, () => ask({ text: `Nối kênh ${M.CH[ch]} để đăng bài`, data: { channel: ch, instruction: `Nối kênh ${M.CH[ch]} vào máy chủ đăng bài${c.account ? ` (tài khoản ${c.account})` : ''} và cho tôi biết cần làm gì.` } }, NOTE_ASKED).catch(() => {}), { k: 'step:connect' });
      return h('li', { class: st.done ? 'done' : '' }, h('div', { class: 'grow' }, h('b', null, t.title), h('span', null, t.hint), action ? h('div', null, action) : null));
    }))));
  }
  const rules = ['ok', 'paused', 'signed_out'].includes(c.state) ? G.rulesBlock(s, d, U) : null;
  if (rules) body.push(rules);
  if (d.waiting?.length) body.push(h('div', { class: 'mk-sec' }, h('h3', null, 'Bài đang chờ trên kênh này'), h('div', { class: 'mk-plan' }, ...d.waiting.map(itemRowEl))));
  if (c.state === 'folder') body.push(h('div', { class: 'mk-sec' }, h('h3', null, 'Thư mục'), kv([['Ghi vào', c.dir_label ?? 'Thư mục blog'], ['Mỗi bài', 'Một file Markdown có front matter (title, date, slug, lang)'], ['Đã ghi, 7 ngày', `${M.num(c.posted_7d ?? 0)} bài`]]), c.hub_ready ? hubBlogRow() : null));
  // The newsletter's recipients are pasted here; the desk shows how many, never who.
  if (ch === 'newsletter') body.push(subscribersBlock(s, c.subscribers ?? null));
  if (ch === 'community' && (c.targets ?? []).length) body.push(h('div', { class: 'mk-sec' }, h('h3', null, 'Nơi đăng'), h('div', { class: 'mk-plan' }, ...c.targets.map(t => row({ lead: cm('community'), title: M.targetText(t), sub: t.rules ?? '', wrap: true, end: M.submitUrl(t) ? link('Mở', M.submitUrl(t)) : undefined })))));
  // The profile's sign-in is the app's state; the desk never guesses it, and says once why it cannot read it.
  const si = M.signInText(c.sign_in, Date.now());
  const listed = d.profiles && !d.profiles.ok ? [{ sign_in: { state: null, why: d.profiles.why, grant: d.profiles.grant } }] : [];
  const unread = [c, ...(c.accounts ?? []), ...listed].map(x => M.signInText(x.sign_in, Date.now())).find(x => x?.why);
  if (unread) body.push(notice('plain', 'info', 'Đăng nhập trên hồ sơ trình duyệt: —', unread.why, unread.grant ? btn('Cấp quyền', () => soot.open(unread.grant), { k: 'ch:grant' }) : null));
  body.push(support([['Kênh', d.key], ['Tài khoản', c.account], ['Hồ sơ trình duyệt', c.profile], ['Đăng nhập trên hồ sơ', si?.text ?? null], ['Thư mục', c.dir], ['Máy đăng hỏi bài lần cuối', c.poster_seen_at ? M.when(c.poster_seen_at, Date.now()) : null], ['Độ dài tối đa', c.max ? M.num(c.max) : null]]));
  const foot = [];
  // TikTok pauses per account, in Tài khoản above: the desk's own pause would not stop the Publisher.
  const canPause = ['ok', 'signed_out'].includes(c.state) && !c.paused && !c.accounts && !['tiktok', 'community', 'newsletter'].includes(ch);
  if (canPause) { const b = btn('Tạm dừng kênh', () => pauseChannel(d.key, true, b), { icon: 'pause', k: 'ch:pause' }); foot.push(b); }
  if (c.paused?.scope === 'channel') { const b = btn('Bật lại kênh', () => pauseChannel(d.key, false, b), { cls: 'primary', icon: 'play', k: 'ch:resume' }); foot.push(h('span', { class: 'note' }), b); }
  else if (c.paused?.scope === 'all') foot.push(h('span', { class: 'note' }, 'Bạn đang tạm dừng mọi lượt đăng; bật lại ở Kênh đăng.'));
  return { title: `${M.CH[ch] ?? ch}${c.account ? ` · ${c.account}` : ''}`, sub: via ? [via] : null, body, foot: foot.length ? foot : null, w: 'w520' };
}

const CREATE_CH = { blog: ['blog', 'x', 'facebook'], social: ['x', 'facebook'], video: ['tiktok'], community: ['community'], newsletter: ['newsletter'], launch: ['blog', 'x', 'community'] };
const USABLE = ['ok', 'paused', 'signed_out', 'manual', 'unknown', 'folder', 'by_hand', 'email', 'export'];
const FORMAT_HINT = {
  blog: 'Đội soạn bài blog (cặp VI/EN nếu trang có hai thứ tiếng), rồi tách bài cho từng kênh.',
  social: 'Đội soạn bài ngắn cho từng kênh.',
  video: 'Đội dựng video theo cách của kênh video: kịch bản đưa bạn duyệt trước khi lồng tiếng.',
  community: 'Đội soạn theo luật của nơi đăng: không giọng quảng cáo, nói thẳng bạn là người làm. Duyệt xong bạn tự đăng rồi dán link.',
  newsletter: 'Đội gom bài đã lên tuần này thành một thư. Duyệt xong bạn bấm gửi, hoặc xuất ra file.',
  launch: 'Đội đọc bản thay đổi rồi soạn một gói: bài blog, bài X và bài Show HN. Bạn duyệt cả gói một lần; Show HN do bạn tự đăng.',
};
/** P2: six kinds as one radio group; arrow keys move the choice, as a radio group does. */
function kindsGrid(f) {
  const pick = (id) => {
    if (f.format === id) return;
    // What the old kind asked for (its channels, its source) does not carry over.
    f.format = id; f.channels = null; f.source = undefined;
    renderSheet();
    /** @type {HTMLElement | null} */ (sheetHost.querySelector(`[data-k="cf:kind:${id}"]`))?.focus();
  };
  const grid = h('div', { class: 'mk-kinds', role: 'radiogroup', 'aria-labelledby': 'cf-kind' },
    ...M.KINDS.map(k => h('button', { type: 'button', role: 'radio', 'aria-checked': String(f.format === k.id), tabindex: f.format === k.id ? '0' : '-1', 'data-k': `cf:kind:${k.id}`, onclick: () => pick(k.id) },
      ic(k.icon, 's16'), h('b', null, k.label), h('span', null, k.sub))));
  grid.addEventListener('keydown', (ev) => {
    const e = /** @type {KeyboardEvent} */ (ev);
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const i = M.KINDS.findIndex(k => k.id === f.format);
    pick(M.KINDS[(i + step + M.KINDS.length) % M.KINDS.length].id);
  });
  return h('div', { class: 'mk-field' }, h('span', { class: 'lb', id: 'cf-kind' }, 'Làm gì'), grid);
}
function sheetCreate(s) {
  const setup = S.summary?.setup ?? {};
  const f = s.form;
  if (!f.format) f.format = M.firstFormat(setup, s.data?.channels?.cells);
  if (f.topic === undefined) f.topic = '';
  if (!setup.ready) return { title: 'Tạo nội dung', sub: null, body: [notice('plain', 'info', 'Đội chưa biết bạn làm gì', 'Khai báo ở Bắt đầu marketing trước, rồi tạo bài.', btn('Bắt đầu marketing', () => openSheet('setup', null), { k: 'cf:setup' }))], foot: null, w: 'w520' };
  const cells = s.data?.channels?.cells ?? {};
  const avail = CREATE_CH[f.format];
  const usable = (c) => !cells[c] || USABLE.includes(cells[c].state);
  if (!f.channels) f.channels = avail.filter(usable);
  const series = (s.data?.library?.tree ?? []).flatMap(n => n.children ?? []).filter(n => n.kind === 'series').map(n => ({ slug: n.id.split('/').pop(), title: n.label }));
  const seg = (label, items, cur, set) => h('div', { class: 'mk-field' }, h('span', { class: 'lb' }, label), h('div', { class: 'mk-seg', role: 'group', 'aria-label': label },
    ...items.map(([v, l]) => btn(l, () => { set(v); renderSheet(); }, { pressed: cur === v, k: `cf:${label}:${v}` }))));
  const area = (id, label, key, ph, rows = '3') => {
    const t = h('textarea', { id, rows, maxlength: key === 'changelog' ? '20000' : '1000', placeholder: ph });
    t.value = f[key] ?? '';
    t.addEventListener('input', () => { f[key] = /** @type {HTMLTextAreaElement} */ (t).value; f.dirty = true; });
    return h('div', { class: 'mk-field' }, h('label', { for: id }, label), t);
  };
  const targets = setup.targets ?? [];
  if (f.format === 'community' && (f.target === undefined || (f.target !== 'other' && !targets.some(t => t.id === f.target)))) f.target = targets[0] ? targets[0].id : 'other';
  const body = [
    kindsGrid(f),
    h('span', { class: 'mk-fine' }, FORMAT_HINT[f.format]),
  ];
  if (f.format === 'community') {
    // Nơi đăng: the team's places, then a place the founder names.
    const sel = h('select', { id: 'f-target', 'data-k': 'cf:target' },
      ...targets.map(t => h('option', { value: t.id, selected: f.target === t.id }, t.label ?? M.targetText(t))),
      h('option', { value: 'other', selected: f.target === 'other' }, 'Nơi khác…'));
    /** @type {HTMLSelectElement} */ (sel).value = f.target;
    sel.addEventListener('change', () => { f.target = /** @type {HTMLSelectElement} */ (sel).value; f.dirty = true; renderSheet(); });
    body.push(h('div', { class: 'mk-field' }, h('label', { for: 'f-target' }, 'Nơi đăng'), sel));
    if (f.target === 'other') {
      const i = h('input', { id: 'f-where', type: 'text', maxlength: '80', placeholder: 'Ví dụ: Indie Hackers', value: f.where ?? '', 'aria-required': 'true' });
      i.addEventListener('input', () => { f.where = /** @type {HTMLInputElement} */ (i).value; f.dirty = true; });
      body.push(h('div', { class: 'mk-field' }, h('label', { for: 'f-where' }, 'Tên nơi đăng'), i));
    }
    const rules = targets.find(t => t.id === f.target)?.rules;
    if (rules) body.push(h('p', { class: 'mk-fine' }, `Luật của ${targets.find(t => t.id === f.target)?.label ?? 'nơi này'}: ${rules}`));
    body.push(area('f-topic', 'Đề tài', 'topic', 'Ví dụ: chúng tôi tự host Meilisearch trên một VM 2 GB, đây là những gì hỏng'));
  } else if (f.format === 'newsletter') {
    if (!f.source) f.source = 'week';
    body.push(seg('Thư gồm', [['week', 'Bài đã lên tuần này'], ['topic', 'Một đề tài']], f.source, (v) => { f.source = v; }));
    if (f.source === 'topic') body.push(area('f-topic', 'Đề tài', 'topic', 'Ví dụ: ba thay đổi trong bản tháng này'));
    body.push(h('p', { class: 'mk-fine' }, setup.subscribers === null || setup.subscribers === undefined ? 'Chưa có danh sách người nhận. Thư vẫn soạn được; dán danh sách người nhận (Kênh đăng › Bản tin) trước khi gửi.' : `Gửi tới ${M.num(setup.subscribers)} người đăng ký.`));
  } else if (f.format === 'launch') {
    if (!f.source || (f.source === 'changelog' && !setup.changelog)) f.source = setup.changelog ? 'changelog' : 'paste';
    body.push(seg('Bản thay đổi', [...(setup.changelog ? [['changelog', 'Bản mới nhất trong CHANGELOG']] : []), ['paste', 'Dán nội dung']], f.source, (v) => { f.source = v; }));
    if (f.source === 'paste') body.push(area('f-cl', 'Nội dung bản thay đổi', 'changelog', 'Dán phần CHANGELOG hoặc ghi chú phát hành của bản mới', '6'));
    else body.push(h('p', { class: 'mk-fine' }, `Đội đọc phần trên cùng của CHANGELOG${setup.changelog_version ? ` (bản ${setup.changelog_version})` : ''}.`));
    body.push(area('f-topic', 'Muốn nhấn vào điều gì (không bắt buộc)', 'topic', 'Ví dụ: người dùng cũ nâng cấp không mất dữ liệu', '2'));
  } else {
    body.push(area('f-topic', 'Đề tài', 'topic', 'Ví dụ: ba điều khách mới hay hỏi, trả lời ngắn gọn'));
    if (f.format === 'video' && series.length) body.push(seg('Series', [['', 'Không chọn'], ...series.map(x => [x.slug, x.title])], f.series ?? '', (v) => { f.series = v || undefined; }));
  }
  if (!['community', 'newsletter'].includes(f.format)) {
    body.push(h('div', { class: 'mk-field' }, h('span', { class: 'lb' }, f.format === 'launch' ? 'Gói gồm' : 'Lên kênh nào'), h('div', { class: 'mk-checks' }, ...avail.map(c => {
      const st = cells[c]?.state;
      const off = !usable(c);
      const label = c === 'community' && f.format === 'launch' ? 'Show HN' : c === 'tiktok' && cells[c]?.accounts?.length ? `${M.CH[c]} ${cells[c].accounts.map(a => a.account ?? a.channel).join(', ')}` : M.CH[c];
      const note = off ? ` · ${st === 'not_connected' ? 'chưa nối' : st === 'off' ? 'không dùng' : 'chưa có tài khoản'}` : st === 'signed_out' ? ' · đang đăng xuất' : st === 'paused' ? ' · đang tạm dừng' : st === 'by_hand' || c === 'community' ? ' · bạn đăng' : st === 'folder' ? ' · ghi vào site' : '';
      return btn(`${label}${note}`, () => { const i = f.channels.indexOf(c); if (i >= 0) f.channels.splice(i, 1); else f.channels.push(c); renderSheet(); }, { pressed: f.channels.includes(c), disabled: off, k: `cf:ch:${c}` });
    }))));
  }
  f.byHand = f.channels?.length > 0 && !['community', 'newsletter'].includes(f.format) && f.channels.every(c => ['by_hand', 'manual'].includes(cells[c]?.state));
  body.push(notice('plain', 'info', null, f.byHand ? 'Đội viết xong thì bài chờ bạn tự đăng. Soot không đăng thay bạn.' : 'Bài xong nằm ở Chờ duyệt. Không có gì lên trước khi bạn duyệt.'));
  if (f.sent) {
    const again = btn('Nhắn đội', () => sendAsk(f), { cls: 'primary', icon: 'send', k: 'cf:ask' });
    return { title: 'Tạo nội dung', sub: [`Đã ghi ${M.FORMAT[f.format]?.toLowerCase() ?? 'bài'}`], body: [notice('info', 'info', 'Bài đã ghi, đội chưa nhận tin', 'Bấm Nhắn đội để gửi việc.')], foot: [h('span', { class: 'note' }), again], w: 'w520' };
  }
  const send = btn('Giao việc', async () => {
    const bad = M.createProblem(f);
    if (bad) { toast(bad.text, 'err'); /** @type {HTMLElement} */ (sheetHost.querySelector(`#${bad.field}`))?.focus(); return; }
    const out = await act('create', M.createFields(f), send);
    if (!out) return;
    f.sent = out;
    f.dirty = false;
    load({ quiet: true }); // the item exists now, asked or not: the desk stops saying it is empty
    sendAsk(f);
  }, { cls: 'primary', icon: 'send', k: 'cf:send' });
  return { title: 'Tạo nội dung', sub: ['Giao cho đội'], body, foot: [h('span', { class: 'note' }, 'Đội nhận việc và trả lời ở Trò chuyện.'), send], w: 'w520' };
}
/**
 * Hand the new item to the Editor. The ask follows the create in the same
 * press; a host that counts the press as spent by then answers
 * gesture_required, and the sheet offers "Nhắn đội" for a fresh press.
 * One request id per item, so a second press never sends it twice.
 */
function sendAsk(f) {
  const out = f.sent;
  ask(itemAsk(out, out.ref), f.byHand ? 'Đã giao cho đội viết. Viết xong, bài chờ bạn tự đăng.' : 'Đã giao cho đội. Viết xong, bài chờ bạn duyệt.', {
    request_id: `ask-${out.ref}`,
    started: () => { if (S.sheet?.form === f) { closeSheet(); S.tab = 'content'; S.stage = null; load({ quiet: true }); } },
  }).catch(() => { if (S.sheet?.form === f) renderSheet(); });
}

const SHEET = { item: sheetItem, uncertain: sheetUncertain, channel: sheetChannel, create: sheetCreate, setup: (s) => Setup.sheet(s, U), campaign: (s) => Camp.sheet(s, U), 'campaign-new': (s) => Camp.createSheet(s, U) };

// ---------- toast, keys, start ----------

function toast(text, tone) {
  S.toast = { text, err: tone === 'err', at: Date.now() };
  toastHost.replaceChildren(h('div', { class: tone === 'err' ? 'mk-toast err' : 'mk-toast', role: tone === 'err' ? 'alert' : 'status' }, ic(tone === 'err' ? 'alert' : 'check_circle', 's14'), text));
  const at = S.toast.at;
  setTimeout(() => { if (S.toast?.at === at) { S.toast = null; toastHost.replaceChildren(); } }, tone === 'err' ? 6000 : 3600);
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && S.sheet) { e.preventDefault(); requestClose(); return; }
  const t = /** @type {HTMLElement} */ (e.target);
  if ((e.key === 'Enter' || e.key === ' ') && t?.classList?.contains('click')) { e.preventDefault(); t.click(); }
  // Keep Tab inside an open sheet.
  if (e.key === 'Tab' && S.sheet) {
    const f = [...sheetHost.querySelectorAll('button, input, select, textarea, summary, [tabindex="0"]')].filter(x => !(/** @type {any} */ (x).disabled));
    if (!f.length) return;
    const first = /** @type {HTMLElement} */ (f[0]), last = /** @type {HTMLElement} */ (f[f.length - 1]);
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

/** Hôm nay as it was read last, drawn while the desk is read again. */
function drawKept() {
  const kept = soot.cached ? M.keptDesk(soot.cached) : null;
  if (!kept || S.summary || S.tab !== 'today') return;
  Object.assign(S, { approvals: kept.approvals, cards: kept.cards, summary: kept.summary });
  S.views.today = kept.view;
  renderMain();
}

renderMain();
soot.ready(drawKept);
// live: once ready, again whenever the app says data moved (an approval decided in Cần bạn), when shown again, and every minute.
soot.live(() => load({ quiet: !!S.summary }), { every: 60000 });

})();
})();
