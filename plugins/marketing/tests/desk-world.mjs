// The desk world the desk and page suites share: an in-memory store, an
// in-memory hub and a temp library with two products, a video channel with a
// delivered campaign, a radar, an empty videos.csv and a channel with no product.
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../tools/marketing.mjs';
import { fakeStore } from './fake-store.mjs';
import { fakeHub, hubEnv } from './fake-hub.mjs';
import { createHash } from 'node:crypto';
import { postHash, itemRow, putItem } from '../tools/lib/library.mjs';
import { libraryRoot } from '../tools/lib/root.mjs';

export const T0 = Date.parse('2026-11-24T02:00:00Z'); // Tuesday 09:00 in Asia/Ho_Chi_Minh
export const MIN = 60_000, H = 60 * MIN, DAY = 24 * H;
export const PUBLISH = ['cms_publish', 'social_publish', 'social_record'];

/** teamFolder: the library sits where the host's "team_folder" default puts it (<data>/team-folders/<team>/MARKETING_ROOT). */
export async function library({ teamFolder = false } = {}) {
  let root = await mkdtemp(join(tmpdir(), 'mk-desk-'));
  if (teamFolder) { root = join(root, 'team-folders', 'growth', 'MARKETING_ROOT'); await mkdir(root, { recursive: true }); }
  await writeFile(join(root, 'products.json'), JSON.stringify({ products: [
    { id: 'acme', name: 'Acme Truyện', mark: 'AT', site: 'acme.example', hub_site: 'acme', video_channels: ['acme-video'], accounts: { facebook: 'Trang Acme' } },
    { id: 'beta', name: 'Beta', hub_site: 'beta' },
  ] }));
  const camp = join(root, 'channels/acme-video/campaigns/ep-1');
  await mkdir(join(camp, '08-delivery'), { recursive: true });
  await mkdir(join(camp, '05-scripts'), { recursive: true });
  await writeFile(join(camp, 'campaign.json'), JSON.stringify({ slug: 'ep-1', product: 'acme', platforms: ['tiktok'], languages: ['vi'], series: 'hay' }));
  await writeFile(join(camp, '08-delivery/ep-1-final.mp4'), '');
  await mkdir(join(root, 'channels/acme-video/radar'), { recursive: true });
  await writeFile(join(root, 'channels/acme-video/radar/2026-11-23.md'), '# Radar\n\n| # | Tên Việt | Thể loại | Tín hiệu | Onboard? |\n| --- | --- | --- | --- | --- |\n| 1 | [Bộ A](https://a.example) | tiên hiệp | 12k | _ |\n| 2 | Bộ B | đô thị | 4k | Không |\n');
  await mkdir(join(root, 'channels/acme-video/metrics'), { recursive: true });
  await writeFile(join(root, 'channels/acme-video/metrics/videos.csv'), 'posted,series,slug,script,platform,url,duration_s,views_48h,views_7d\n');
  await mkdir(join(root, 'channels/side-show/campaigns/s-1'), { recursive: true });
  await writeFile(join(root, 'channels/side-show/campaigns/s-1/campaign.json'), JSON.stringify({ slug: 's-1', platforms: ['tiktok'] }));
  return root;
}

export async function world({ hub = true, now = T0, teamFolder = false } = {}) {
  const w = { now, root: await library({ teamFolder }) };
  w.store = fakeStore({ clock: () => w.now });
  w.hub = fakeHub({ clock: () => w.now, sites: ['acme', 'beta'] });
  w.env = { MARKETING_ROOT: w.root, ...(hub ? hubEnv() : {}) };
  // w.fetch (when set) stands in for the hub's, e.g. to compose a fake Nest runtime (fake-runtime.mjs).
  // A refusal comes back as {error: {code, message}}, as the CLI prints it.
  w.call = (name, input, ctx = {}, over = {}) => run(name, { input, ...ctx }, { store: over.store ?? w.store, now: w.now, env: over.env ?? w.env, fetchImpl: over.fetch ?? w.fetch ?? w.hub.fetch })
    .catch(e => { if (!e.code) throw e; return { error: { code: e.code, message: e.message } }; });
  w.view = (input) => w.call('page_view', input);
  w.act = (input) => w.call('page_action', { request_id: 'r-' + Math.random().toString(36).slice(2), ...input });
  w.publishes = () => w.hub.calls.filter(c => PUBLISH.includes(c[0])).length;
  return w;
}

export const BLOG = { lang: 'vi', title: 'Chín bộ tiên hiệp nên đọc', summary: 'Chín bộ đáng đọc, mỗi bộ một lý do.', body: 'Bài viết về chín bộ tiên hiệp.\n\nĐọc ở acme.example.' };
export const XPOST = { channel: 'x', lang: 'vi', text: 'Chín bộ tiên hiệp nên đọc tuần này.', link: 'https://acme.example/blog/tien-hiep' };
export async function saved(w, extra = {}) {
  const s = await w.call('item_save', { product: 'acme', slug: 'tien-hiep', langs: [BLOG], posts: [XPOST], ...extra });
  // The hub already holds the item's X post (the retired queue's row), so bundleOf and the release tests have it.
  if (s.ok && !w.hub.social.size && w.env.MARKETING_HUB) await hubX(w, s.ref);
  return s;
}

/** The bundle input the Editor builds from cms_read / social_list. */
export async function bundleOf(w, ref) {
  const blog = (await w.hub.fetch('http://127.0.0.1:18999/api/hub/v1/tool', { headers: { Authorization: `Bearer ${'t'.repeat(40)}` }, body: JSON.stringify({ operation: 'marketing_cms_read', input: { site: 'acme', slug: 'tien-hiep' } }) })).json();
  const b = await blog;
  const x = [...w.hub.social.values()][0];
  w.hub.calls.length = 0;
  return { ref, product: 'acme', posts: [
    { channel: 'blog', lang: 'vi', site: 'acme', slug: 'tien-hiep', revision: b.revision, title: b.title },
    { channel: 'x', lang: 'vi', id: x.id, revision: x.revision, text: x.text, link: x.link },
  ] };
}

const SOCIAL_PARTS = ['x', 'facebook', 'tiktok'];
/**
 * Hub-era data: approve a bundle whose X part is a row the hub already held. publish_bundle takes no social part any more
 * (social posts are P- drafts), so the blog is approved through the tool and the X release is written as the hub-era
 * row release_due still drains (data is kept), 20 minutes after the blog.
 */
export async function approve(w, b, ctx = {}) {
  const social = b.posts.filter(p => SOCIAL_PARTS.includes(p.channel));
  const done = await w.call('publish_bundle', { ...b, posts: b.posts.filter(p => !social.includes(p)) }, ctx);
  if (done.error || ctx.hook === 'tool.preflight' || !social.length) return done;
  const bundle = w.store.data.bundles.at(-1);
  const blog = w.store.data.releases.filter(r => r.bundle === bundle.key).sort((a, c) => String(a.slot_at).localeCompare(String(c.slot_at)))[0];
  for (const p of social) {
    const at = new Date(Date.parse(blog?.slot_at ?? new Date(w.now).toISOString()) + 20 * MIN).toISOString();
    await w.store.insert('releases', { key: createHash('sha256').update(`${bundle.key}|${p.channel}:${p.id}`).digest('hex').slice(0, 40), bundle: bundle.key, ref: b.ref, product: b.product, channel: p.channel, lang: p.lang,
      site: null, slug: null, hub_id: p.id ?? null, revision: p.revision, title: String(p.text).slice(0, 120), text_hash: postHash(p.text, p.link ?? null), not_before: null,
      state: blog?.state ?? 'scheduled', slot_at: at, intent_at: null, outcome: null, url: null, reason: null });
  }
  await w.store.update('bundles', [{ column: 'key', op: 'eq', value: bundle.key }], { posts: [...bundle.posts, ...social] });
  return { ...done, scheduled: (done.scheduled ?? 0) + social.length };
}

/** A hub-era X post the hub already queued for this item (item_save no longer queues one): the part bundleOf approves. */
export async function hubX(w, ref, post = XPOST) {
  const r = await w.hub.fetch('http://127.0.0.1:18999/api/hub/v1/tool', { headers: { Authorization: `Bearer ${'t'.repeat(40)}` }, body: JSON.stringify({ operation: 'marketing_social_queue', input: { request_id: `${ref}:x:${post.lang}`, channel: post.channel, language: post.lang, text: post.text, link: post.link, source: { site: 'acme', slug: 'tien-hiep' } } }) });
  const out = await r.json();
  // The item remembers the hub's id and revision, as item_save did while the queue was in use.
  const row = await itemRow(w.store, ref);
  const posts = (row.meta.posts ?? []).map(p => (p.channel === post.channel && p.lang === post.lang ? { ...p, id: out.post.id, revision: out.post.revision, status: out.post.status, local: undefined } : p));
  await putItem(w.store, (await libraryRoot(w.env)).root, { ...row.meta, posts }, { now: w.now });
  return out;
}
