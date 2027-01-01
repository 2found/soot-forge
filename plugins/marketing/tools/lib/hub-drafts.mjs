// What the blog hub knows about the items still marked as drafts. A post can go live from the hub's own page, and the
// hub signs a preview link for a week only: without this an item stays "draft" for good, is offered for approval again
// every time, and its approval card opens a dead link. Runs in library_scan, with no model.
import { hubCall } from './hub.mjs';
import { putItem } from './library.mjs';

const DAY = 86_400_000;
/** A preview link older than this is asked for again. */
export const LINK_DAYS = 1;
/** Links asked for in one scan; the rest wait for the next. */
const PER_SCAN = 10;

/**
 * `items`: the library's item rows; `posts`: the hub's list of `site`. Marks live what the hub already published at
 * the recorded revision or later, and renews the preview links of the rest. Returns {live: [ref], renewed: [ref]}.
 */
export async function followHubDrafts(store, root, items, posts, { site, env, now, fetchImpl, soot }) {
  const at = new Map(posts.map(p => [p.slug, p])), live = [], renewed = [];
  for (const { ref, meta } of items) {
    if (meta?.state !== 'drafting' || !meta.dir) continue;
    const langs = (meta.langs ?? []).filter(l => !l.local && l.slug && l.site === site);
    if (!langs.length) continue;
    const save = () => putItem(store, root, { ...meta, revised_at: meta.revised_at ?? meta.updated_at ?? meta.created_at }, { now });
    if (langs.length === meta.langs.length && langs.every(l => at.get(l.slug)?.status === 'published' && at.get(l.slug).revision >= (l.revision ?? 1))) {
      meta.state = 'live';
      // Publishing moved the hub's revision; the next save of this post must name that one.
      for (const l of langs) l.revision = at.get(l.slug).revision;
      await save();
      live.push(ref);
      continue;
    }
    if (renewed.length >= PER_SCAN) continue;
    let fresh = false;
    for (const l of langs) {
      if (now - Date.parse(l.preview_at ?? meta.revised_at ?? meta.created_at ?? 0) < LINK_DAYS * DAY) continue;
      const r = await hubCall(env, 'cms_read', { site, slug: l.slug }, { fetchImpl, soot });
      if (!r.ok || !r.data.preview_url || r.data.revision !== l.revision) continue;
      Object.assign(l, { preview_url: r.data.preview_url, preview_at: new Date(now).toISOString() });
      fresh = true;
    }
    if (fresh) { await save(); renewed.push(ref); }
  }
  return { live, renewed };
}
