// Where a goal stands today: its number (the stored board's, else its last check-in, never invented), how far it is from
// baseline to target, and whether that is on pace. One function for the page, the weekly packet and the digest.
import { ictDay } from './base.mjs';
import { labelOf, resolveRef, tileOf, unitOf } from './board.mjs';

const DAY = 86_400_000;
const known = v => typeof v === 'number' && Number.isFinite(v);
const at = day => Date.parse(`${day}T00:00:00Z`);
const round = v => Math.round(v * 1000) / 1000;
/** Behind means worse than the straight line from baseline to target by more than this share of the whole way. */
export const BEHIND_SHARE = 0.1;
/** The order a person reads goals in. */
export const STATE_ORDER = ['behind', 'on_track', 'reached', 'unknown', 'upcoming', 'ended'];

/**
 * {state, progress, days_left} of a goal with `value` on `today` (YYYY-MM-DD). The dates speak first (upcoming, ended);
 * a value at or past the target is reached; with no baseline, target, value or dates there is no pace to judge: unknown.
 */
export function paceOf({ start, end, metric }, value, today) {
  const { baseline, target } = metric ?? {}, dir = metric?.good === 'down' ? -1 : 1;
  const days_left = end ? Math.max(0, Math.round((at(end) - at(today)) / DAY)) : null;
  const met = known(value) && known(target) && (value - target) * dir >= 0;
  const measured = known(value) && known(target) && known(baseline);
  const progress = !measured ? (met ? 1 : null) : target === baseline ? (met ? 1 : 0) : round(Math.min(1, Math.max(0, (value - baseline) / (target - baseline))));
  if (start && start > today) return { state: 'upcoming', progress: null, days_left };
  if (end && end < today) return { state: 'ended', progress, days_left };
  if (met) return { state: 'reached', progress, days_left };
  if (!measured || !start || !end) return { state: 'unknown', progress, days_left };
  const share = Math.min(1, Math.max(0, (at(today) - at(start)) / Math.max(DAY, at(end) - at(start))));
  const expected = baseline + (target - baseline) * share;
  const short = (expected - value) * dir;
  // The comparison allows for the last decimal: a value exactly 10% off the line is still on track.
  return { state: short > BEHIND_SHARE * Math.abs(target - baseline) + 1e-9 ? 'behind' : 'on_track', progress, days_left };
}

/** The words of a metric for a person, or null when only its key is known (a key is never shown). */
const labelFor = (key, tile) => { const l = tile?.label ?? labelOf(key); return l === key ? null : l; };

/** A ref's number on the boards: {key, label, unit, value, previous, good}; nulls where the board does not have it. */
export async function numberOf(ref, own, boards) {
  const r = resolveRef(ref, own);
  if (!r) return { key: null, label: null, unit: null, value: null, previous: null };
  const tile = tileOf(await boards(r.product), r.key);
  return { key: r.key, label: labelFor(r.key, tile), unit: tile?.unit ?? unitOf(r.key), value: tile?.value ?? null, previous: tile?.previous ?? null };
}

/** One goal with its number and pace, as the page and the packet read it. `own` is the goal's product. */
export async function goalNow(goal, own, boards, now) {
  const n = await numberOf(goal.metric?.ref, own, boards);
  const last = goal.last_checkin?.value;
  const value = known(n.value) ? n.value : known(last) ? last : null;
  const m = goal.metric ?? {};
  return {
    id: goal.id, title: goal.title, revision: goal.revision, key: n.key, label: n.label, unit: m.unit || n.unit, good: m.good ?? 'up',
    baseline: m.baseline ?? null, value, previous: known(n.value) ? n.previous : null, target: m.target ?? null,
    start: goal.start || null, end: goal.end || null, ...paceOf(goal, value, ictDay(now)),
  };
}
/** How long the page and the weekly message keep showing a goal that ended. */
export const ENDED_DAYS = 42;
/** The goals closed since `days` ago with the number they ended on (their last check-in), the newest end first. */
export async function endedGoals(goals, hostOrOwn, boards, now, days = ENDED_DAYS) {
  const today = ictDay(now), since = new Date(at(today) - days * DAY).toISOString().slice(0, 10);
  const closed = goals.filter(g => g.status === 'done' && g.level !== 'direction' && g.end && g.end >= since && g.end < today).sort((a, b) => b.end.localeCompare(a.end));
  return Promise.all(closed.map(async g => {
    const n = await numberOf(g.metric?.ref, hostOrOwn(g), boards), value = g.last_checkin?.value;
    return { id: g.id, title: g.title, key: n.key, label: n.label, unit: g.metric?.unit || n.unit, value: known(value) ? value : null, target: g.metric?.target ?? null, score: known(g.score) ? g.score : null, end: g.end };
  }));
}
export const byState = (a, b) => STATE_ORDER.indexOf(a.state) - STATE_ORDER.indexOf(b.state) || String(a.end ?? '').localeCompare(String(b.end ?? ''));
