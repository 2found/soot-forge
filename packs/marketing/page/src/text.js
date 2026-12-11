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
