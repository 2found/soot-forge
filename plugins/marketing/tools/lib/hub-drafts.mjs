// What the blog hub knows about the items still marked as drafts. A post can go live from the hub's own page, and the
// hub signs a preview link for a week only: without this an item stays "draft" for good, is offered for approval again
// every time, and its approval card opens a dead link. A draft edited at the hub is taken into the library: an approval of
// the older revision is refused by the hub, and one of the hub's is refused here. Runs in library_scan, with no model.
import { hubCall } from './hub.mjs';
import { blogFile, blogHash, putItem } from './library.mjs';
import { readText, writeText } from './root.mjs';

const DAY = 86_400_000;
/** A preview link older than this is asked for again. */
export const LINK_DAYS = 1;
/** Items read at the hub in one scan; the rest wait for the next. */
const PER_SCAN = 10;

/** The words of `l` as the library's file has them are still the ones it last saved (or the file is gone). */
async function untouched(root, dir, l) {
  let text;
  try { text = await readText(root, `${dir}/${l.file}`); } catch { return true; }
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
  try { return !!m && blogHash(l.title, JSON.parse(/^summary: (.*)$/m.exec(m[1])[1]), m[2]) === l.hash; } catch { return false; }
}

/**
 * `items`: the library's item rows; `posts`: the hub's list of `site`. Marks live what the hub already published at
 * the recorded revision or later, takes in the words of a draft the hub holds at a later revision, and renews the preview
 * links of the rest. Returns {live, renewed, taken}: refs.
 */
export async function followHubDrafts(store, root, items, posts, { site, env, now, fetchImpl, soot }) {
  const at = new Map(posts.map(p => [p.slug, p])), live = [], renewed = [], taken = [];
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
    if (renewed.length + taken.length >= PER_SCAN) continue;
    let fresh = false, edited = false;
    for (const l of langs) {
      const moved = at.get(l.slug)?.status === 'draft' && at.get(l.slug).revision > (l.revision ?? 1);
      if (!moved && now - Date.parse(l.preview_at ?? meta.revised_at ?? meta.created_at ?? 0) < LINK_DAYS * DAY) continue;
      const r = await hubCall(env, 'cms_read', { site, slug: l.slug }, { fetchImpl, soot });
      if (!r.ok || !r.data.preview_url) continue;
      if (moved && await untouched(root, meta.dir, l)) {
        const w = { title: r.data.title, summary: r.data.summary, body: String(r.data.body_markdown ?? '') };
        await writeText(root, `${meta.dir}/${l.file}`, blogFile({ ...w, slug: l.slug }));
        if (meta.title === l.title) meta.title = w.title;
        Object.assign(l, { title: w.title, hash: blogHash(w.title, w.summary, w.body), revision: r.data.revision });
        edited = true;
      }
      if (r.data.revision !== l.revision) continue;
      Object.assign(l, { preview_url: r.data.preview_url, preview_at: new Date(now).toISOString() });
      fresh = true;
    }
    if (edited) meta.revision = (meta.revision ?? 0) + 1;
    if (fresh) { await save(); (edited ? taken : renewed).push(ref); }
  }
  return { live, renewed, taken };
}
