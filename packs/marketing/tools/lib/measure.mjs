// measure: the researcher's one daily read of every measurement input, so a schedule needs one slot instead of three.
// gsc_sync, campaign_report and video_stats each answer {ok, missing}: an input that is not set up (no Google sign-in,
// no campaign key, no yt-dlp) is missing data the report names, never a failure that stops the others or the run.
// Extra keys on the input (a schedule step hands on the previous step's output) are ignored.
import { MarketingError, eq } from './store.mjs';
import { gsc_sync, setSetting } from './ops.mjs';
import { campaign_report } from './campaign.mjs';
import { video_stats } from './stats.mjs';
import { libraryRoot } from './root.mjs';
import { loadProducts } from './library.mjs';
import { geoOwed } from './geo.mjs';
import { localDay } from './time.mjs';

const DAY = 86_400_000;
export const WEEK = 7 * DAY;

/** One part of the read as {ok, missing, ...detail}: a quiet skip is missing data, a refusal is a failed part. */
async function part(name, call) {
  try {
    const out = await call();
    if (out?.needs_person) return { ok: false, missing: [], needs_person: out.needs_person, message: out.message, reason: out.reason };
    if (out?.skipped || out?.status === 'not_connected') return { ok: true, missing: [name], ...(out.message ? { message: out.message } : {}) };
    if (out?.ok === false || out?.status === 'no_access') return { ok: false, missing: [], ...(out.message ? { message: out.message } : {}) };
    return { ok: true, missing: [], ...detail(name, out) };
  } catch (e) {
    return { ok: false, missing: [], error: e instanceof MarketingError ? e.code : 'failed', ...(e instanceof MarketingError ? { message: e.message } : {}) };
  }
}
function detail(name, out) {
  if (name === 'gsc') return { rows: out.rows ?? out.metrics ?? undefined, status: out.status };
  if (name === 'campaign') return { campaigns: (out.campaigns ?? []).length, outcomes: out.outcomes ?? [], tell: out.tell ?? [], tokens_due: out.tokens_due ?? [] };
  return { rows: out.rows, videos: out.videos, ...(out.top?.length ? { top: out.top.slice(0, 5) } : {}), ...(out.why ? { why: out.why } : {}) };
}

/** The products named in products.json, or none when the library cannot be read. */
async function productIds(env) {
  const lr = await libraryRoot(env);
  if (!lr.ok) return [];
  return (await loadProducts({ root: lr.root }).catch(() => [])).map(p => p.id);
}

/**
 * measure {days?}: reads all three inputs. `ok` is true when no part failed; `missing` lists the inputs that are not set up.
 * Notifies once a week (what changed, what is missing) and when a campaign has something to record, and names, in the
 * first week of a month, the products whose GEO check is still owed (`geo_due`, recorded with geo_record).
 */
export async function measure(input, deps) {
  const { store, now, env } = deps;
  const gsc = await part('gsc', () => gsc_sync(input.days ? { days: input.days } : {}, deps));
  const campaign = await part('campaign', () => campaign_report({}, deps));
  const video = await part('video_stats', () => video_stats({}, deps));
  const parts = { gsc, campaign, video_stats: video };
  const missing = Object.values(parts).flatMap(p => p.missing);
  const needs = Object.values(parts).find(p => p.needs_person);
  const today = localDay(now);
  const settings = (await store.one('settings', [eq('key', 'measure')]))?.value ?? {};
  const weekly = !settings.notified_at || now - Date.parse(settings.notified_at) >= WEEK;
  const geo_due = Number(today.slice(8, 10)) <= 7 ? await geoOwed(store, await productIds(env), now).catch(() => []) : [];
  const geoNew = geo_due.length > 0 && settings.geo_month !== today.slice(0, 7);
  const act = campaign.outcomes?.length > 0 || campaign.tell?.length > 0 || campaign.tokens_due?.length > 0;
  const notify = (input.schedule === true && (weekly || geoNew)) || act;
  if (notify) await setSetting(store, 'measure', { notified_at: weekly && input.schedule === true ? new Date(now).toISOString() : settings.notified_at ?? null, geo_month: geoNew ? today.slice(0, 7) : settings.geo_month ?? null }).catch(() => {});
  return { ok: Object.values(parts).every(p => p.ok), missing, ...parts, geo_due,
    ...(needs ? { needs_person: needs.needs_person } : {}), notify, wake: notify,
    ...(notify ? { summary: `Weekly read: ${missing.length ? `missing inputs ${missing.join(', ')} (reported as data, not a blocker); ` : ''}${geo_due.length ? `GEO check due for ${geo_due.join(', ')} (ask each fixed customer question, record with geo_record); ` : ''}write what worked into the Editor's plan.` } : {}) };
}
