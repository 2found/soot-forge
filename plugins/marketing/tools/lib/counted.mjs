// A post that goes live counts once among what the team made (outcome post_published), without a model remembering to
// record it. The runtime records the `outcome` a tool-only schedule step answers, one per answer, and nothing a tool
// answers inside a model's run. So a publish marks its `releases` row (outcome.count_due), and the release_due schedule
// hands the marked posts over one per run.
import { eq, inList } from './store.mjs';

/** The mark for a release going live now: none when its blog address was live before (a new revision is the same post). */
export async function countMark(store, { key, site, slug }) {
  if (!site || !slug) return { count_due: true };
  const before = await store.query('releases', [eq('site', site), eq('slug', slug), inList('state', ['posted', 'pulled'])], { limit: 50 });
  return !before.length || before.some(r => r.key === key && r.outcome?.count_due) ? { count_due: true } : {};
}

/** The oldest marked post as the outcome this schedule run answers, its mark cleared first; null when none waits. */
export async function nextOutcome(store) {
  const r = (await store.query('releases', [eq('state', 'posted')], { order: 'slot_at', desc: true, limit: 200 })).filter(x => x.outcome?.count_due).at(-1);
  if (!r) return null;
  const { count_due, ...outcome } = r.outcome;
  if (!(await store.update('releases', [eq('key', r.key), eq('state', 'posted')], { outcome }))) return null;
  return { id: 'post_published', ref: r.url ?? r.hub_id ?? `${r.site}/${r.slug}` };
}
