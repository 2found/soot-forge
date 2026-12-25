// cms_autopublish: cms_publish for the sites the founder lets go live with no approval. The tool's level is ask
// (run.approval operator), and the founder's standing rule decides which calls skip the ask:
//   grants.rules: [{op: marketing_cms_autopublish, when: {product: <product>, site: <site>}}]
// The runtime matches the rule against the run's product and this call's `site` before the tool starts, so a call
// that reaches the tool either carries a person's approval (ctx.approval) or was let through by a rule (or by a host
// level the founder set). One release of fallback: while MARKETING_AUTOPUBLISH_SITES is set, an unasked call must also
// name a listed site, so a host still on the old setup (level auto + the env list) keeps its limit.
// The hub call is cms_publish's own (marketing_cms_publish through the MARKETING_HUB binding, hub.mjs).
import { fail, eq } from './store.mjs';
import { hubCall, WRITE_TIMEOUT_MS } from './hub.mjs';
import { countMark } from './counted.mjs';

export const AUTOPUBLISH_ENV = 'MARKETING_AUTOPUBLISH_SITES';
const SITE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The site ids listed in MARKETING_AUTOPUBLISH_SITES (comma-separated); unset or empty lists none. */
export function autopublishSites(env) {
  return new Set(String(env?.[AUTOPUBLISH_ENV] ?? '').split(',').map(s => s.trim().toLowerCase()).filter(s => SITE.test(s) && s.length <= 64));
}

/** The library item a hub post was saved from (its meta lists the site and slug), or null. */
async function itemOf(store, site, slug) {
  const rows = await store.query('library', [eq('kind', 'item')], { order: 'path', desc: true, limit: 500 });
  return rows.find(r => (r.meta?.langs ?? []).some(l => l?.site === site && l?.slug === slug)) ?? null;
}

/**
 * A post the hub took live (or down) with no bundle still goes on record as a `releases` row (bundle "autopublish"),
 * so what is live is in one table for the desk, the results and video briefs, and the release_due schedule counts it once
 * (counted.mjs). Best effort: the post is already live,
 * so a store error never turns the publish into a failure.
 */
async function recordRelease(store, { site, slug, revision, title, status, project, data, now }) {
  try {
    const item = await itemOf(store, site, slug);
    const lang = (item?.meta?.langs ?? []).find(l => l?.site === site && l?.slug === slug)?.lang ?? null;
    const key = `autopublish:${site}:${slug}`;
    const at = new Date(now).toISOString();
    const row = { bundle: 'autopublish', ref: item?.ref ?? `${site}/${slug}`, product: item?.product ?? item?.meta?.product ?? project ?? null, channel: 'blog', lang, site, slug,
      revision, title, slot_at: at, intent_at: at, state: status === 'published' ? 'posted' : 'pulled', url: data?.url ?? null,
      outcome: { status, at, ...(status === 'published' ? await countMark(store, { key, site, slug }) : {}) } };
    if (await store.one('releases', [eq('key', key)])) await store.update('releases', [eq('key', key)], row);
    else await store.insert('releases', { key, ...row });
  } catch { /* the hub already answered: the post's state is the hub's, the record is a convenience */ }
}

export async function cms_autopublish(input, { env, fetch: fetchImpl, soot, approval, project, store, now = Date.now() }) {
  const site = String(input?.site ?? '');
  const status = input?.status ?? 'published';
  if (!SITE.test(site) || site.length > 64) fail('invalid_request', 'site is a hub site id (lowercase words joined by hyphens).');
  if (!SITE.test(String(input?.slug ?? '')) || !Number.isInteger(input?.revision) || input.revision < 1 || typeof input?.title !== 'string') fail('invalid_request', 'slug, revision and title are copied from cms_read of the revision you reviewed.');
  if (!['published', 'archived'].includes(status)) fail('invalid_request', 'status is published or archived.');
  // A person approved this very call: it goes, whatever the site.
  if (!approval?.id) {
    const sites = autopublishSites(env);
    if (sites.size && !sites.has(site)) {
      fail('site_not_autopublish', `Site "${site}" does not go live without approval (${AUTOPUBLISH_ENV}: ${[...sites].join(', ')}). Nothing was published. Send it for approval with publish_bundle instead.`);
    }
    // Unasked, with no env list: a standing rule let it through, and a rule that frees a publish names the product.
    if (!sites.size && !project) {
      fail('site_not_autopublish', `Site "${site}" went to autopublish from a run with no product, and no standing rule frees that. Nothing was published. Send it for approval with publish_bundle instead.`);
    }
  }
  const res = await hubCall(env, 'cms_publish', { site, slug: input.slug, revision: input.revision, title: input.title, status }, { fetchImpl, timeoutMs: WRITE_TIMEOUT_MS, ...(soot ? { soot } : {}) });
  if (res.ok) {
    if (store) await recordRelease(store, { site, slug: input.slug, revision: input.revision, title: input.title, status, project, data: res.data, now });
    return res.data;
  }
  if (res.error === 'not_configured') fail('not_configured', 'MARKETING_HUB is not bound: there is no hub to publish to.');
  if (res.error === 'refused') fail('refused', res.message || 'The hub refused the publish.');
  if (res.error === 'unauthorized') fail('unauthorized', 'The hub refused this team\'s binding (401/403).');
  if (res.error === 'rate_limited') fail('rate_limited', 'The hub is over its per-minute budget; nothing was published. Try again in a minute.');
  // No answer: the hub may have taken the post live. Never send it twice blind.
  fail('unknown_outcome', `The hub did not answer (${res.error}); the post may already be ${status}. cms_read it before trying again.`);
}
