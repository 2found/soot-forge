// headline: the business in one line, for the row of its team on the app's first page (soot docs/contracts/miniapps.md,
// "A team's headline"). The number the page leads with and its change, then the goals that are behind. Stored numbers only.
import { eq, ictDay } from './base.mjs';
import { boardOnce, humanLabel, isStale, northStarOf, tileOf } from './board.mjs';
import { goalNow } from './pace.mjs';
import { goalOf } from './rules.mjs';

const DAY = 86_400_000;
const known = v => typeof v === 'number' && Number.isFinite(v);
const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const dayOf = s => `${Number(s.slice(8, 10))}/${Number(s.slice(5, 7))}`;

function amount(v, unit) {
  const a = Math.abs(v);
  if (unit === 'vnd') return a >= 1e9 ? `${nf.format(v / 1e9)} tỷ ₫` : a >= 1e6 ? `${nf.format(v / 1e6)} triệu ₫` : `${nf.format(v)} ₫`;
  return unit === 'percent' || unit === '%' ? `${nf.format(v)}%` : nf.format(v);
}

/** ", giảm 19%", or nothing where there is no week before to compare with. */
function change({ value, previous }) {
  const pct = known(previous) && previous !== 0 ? Math.round(((value - previous) / Math.abs(previous)) * 100) : 0;
  return pct ? `, ${pct > 0 ? 'tăng' : 'giảm'} ${Math.abs(pct)}%` : '';
}

const periodOf = ({ from, to }) => ((Date.parse(to) - Date.parse(from)) / DAY === 6 ? 'tuần qua' : from === to ? dayOf(to) : `${dayOf(from)} – ${dayOf(to)}`);

/** {line: {vi} | null, tone?: 'warn'}: null for a business with no number and no goal that is behind. */
export async function headline(_, { store, env, now }) {
  const readBoard = boardOnce(store, env);
  const [board, active] = await Promise.all([readBoard(), store.query('goals', [eq('status', 'active'), eq('level', 'cycle')], { limit: 500 })]);
  const today = ictDay(now);
  const goals = (await Promise.all(active.map(g => goalNow(goalOf(g), readBoard, now)))).filter(g => !g.start || g.start <= today);
  const behind = goals.filter(g => g.state === 'behind').length, parts = [];
  const tile = board && (tileOf(board, northStarOf(env)) ?? board.north);
  if (board && isStale(board.to, now)) parts.push(`Số dừng ở ngày ${dayOf(board.to)}`);
  else if (tile && known(tile.value)) parts.push(`${humanLabel(tile.key, tile.label)} ${periodOf(board)} ${amount(tile.value, tile.unit)}${change(tile)}`);
  if (behind) parts.push(behind === goals.length && behind > 1 ? `cả ${behind} mục tiêu đang chậm` : behind === goals.length ? 'mục tiêu đang chậm' : `${behind}/${goals.length} mục tiêu đang chậm`);
  const warn = behind > 0 || !!board && isStale(board.to, now);
  const text = parts.join(' · ');
  return { line: text ? { vi: text[0].toUpperCase() + text.slice(1) } : null, ...(warn ? { tone: 'warn' } : {}) };
}
