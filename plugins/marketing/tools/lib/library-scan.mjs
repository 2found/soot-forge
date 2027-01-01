// The campaign rows of a video channel folder. mvf keeps one campaign per episode in
//   channels/<channel>/<slug>/                 (its current layout: the channel folder holds the campaigns)
//   channels/<channel>/campaigns/<slug>/       (the layout the library had before, and what the brief still names)
// each marked by its campaign.json. Both are read; a slug found in both is the `campaigns/` one (mvf's own rule: that folder
// wins while it is populated). A row's `path` is its campaign.json (or the folder's own path when it has none yet), so the
// desk and the video import name the folder as it is on disk.
import { list, readText, mtimeOf } from './root.mjs';
import { campaignTitle } from './campaign-title.mjs';
import { refFor, sha } from './library.mjs';
import { readRemote } from './factory-remote.mjs';

const STAGE_DIR = /^(\d\d)-([a-z0-9-]+)$/;
/** What a channel folder holds that is not an episode, even if a file named campaign.json strays into it. */
const NOT_EPISODES = new Set(['campaigns', 'pack', 'docs', 'brand', 'metrics', 'radar']);
const VIDEO_FILE = /\.(mp4|mov|m4v|webm)$/i;
/** The pictures of a picture post, in order: 01.png, 02.png… */
const PICTURE_FILE = /^\d\d\.(png|jpe?g|webp)$/i;
const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };

/** What a delivered cut holds for TikTok (08-delivery/<cut>/tiktok/): its video file, its pictures when it is a picture post, and caption.txt, library-relative. */
async function tiktokDelivery(root, base) {
  for (const cut of (await list(root, base)).filter(x => x.dir).slice(0, 8)) {
    const dir = `${base}/${cut.name}/tiktok`;
    const files = await list(root, dir).catch(() => []);
    const video = files.find(f => !f.dir && VIDEO_FILE.test(f.name));
    const pictures = files.filter(f => !f.dir && PICTURE_FILE.test(f.name)).map(f => `${dir}/${f.name}`).sort().slice(0, 35);
    if (!video && !pictures.length) continue;
    const caption = files.some(f => f.name === 'caption.txt') ? (await readText(root, `${dir}/caption.txt`, 16 * 1024).catch(() => '')).trim().slice(0, 4000) : '';
    return { file: video ? `${dir}/${video.name}` : null, caption: caption || null, ...(pictures.length ? { pictures } : {}) };
  }
  return null;
}

/** The campaign folders of a channel: [{slug, dir, entries}], `campaigns/<slug>` first, then `<slug>` at the channel root. */
export async function campaignDirs(root, channel) {
  const base = `channels/${channel}`, seen = new Set(), out = [];
  const take = async (folder, rootLevel) => {
    for (const e of await list(root, folder)) {
      if (!e.dir || seen.has(e.name) || (rootLevel && NOT_EPISODES.has(e.name))) continue;
      const entries = await list(root, `${folder}/${e.name}`);
      // At the channel's root a folder is an episode only when it has its campaign.json (the other folders are the channel's own).
      if (rootLevel && !entries.some(x => !x.dir && x.name === 'campaign.json')) continue;
      seen.add(e.name);
      out.push({ slug: e.name, dir: `${folder}/${e.name}`, entries });
    }
  };
  await take(`${base}/campaigns`, false);
  await take(base, true);
  return out;
}

/** The `campaign` index rows of one channel. */
export async function campaignRows(root, channel) {
  const rows = [];
  for (const { slug, dir, entries } of await campaignDirs(root, channel)) {
    const cj = entries.some(x => x.name === 'campaign.json') ? await readText(root, `${dir}/campaign.json`, 2 * 1024 * 1024).then(text => ({ text, sha: sha(text) }), () => null) : null;
    const json = cj ? parse(cj.text) ?? {} : {};
    const stages = entries.filter(x => x.dir && STAGE_DIR.test(x.name)).map(x => x.name).sort();
    const delivery = stages.includes('08-delivery') ? (await list(root, `${dir}/08-delivery`)).map(x => x.name).slice(0, 20) : [];
    // How long a video has waited for its hand-off is the delivery folder's age, not when the desk indexed it.
    const delivered_at = delivery.length ? await mtimeOf(root, `${dir}/08-delivery`) : null;
    const cut = delivery.length ? await tiktokDelivery(root, `${dir}/08-delivery`) : null;
    // Made on another machine: no file here, only what its maker said of it. A file that is here goes before that.
    const remote = delivery.length && !cut ? await readRemote(root, `${dir}/08-delivery`) : null;
    const tiktok = cut ?? (remote ? { file: null, caption: remote.caption } : null);
    const owner = entries.some(x => x.name === 'owner.json') ? parse(await readText(root, `${dir}/owner.json`, 64 * 1024).catch(() => '')) : null;
    rows.push({ path: `${dir}/campaign.json`, kind: 'campaign', channel, series: typeof json.series === 'string' ? json.series : null, campaign: slug, title: campaignTitle(json, slug, tiktok?.caption), sha: cj?.sha ?? null, ref: refFor(`video:${channel}/${slug}`),
      meta: { ...(remote ? { remote } : {}), platforms: Array.isArray(json.platforms) ? json.platforms.slice(0, 8) : [], delivered_at, goal: json.goal ?? null, languages: json.languages ?? null, stages, delivery, owner: owner && typeof owner === 'object' ? { approved: owner.approved ?? owner.ok ?? null, note: typeof owner.note === 'string' ? owner.note.slice(0, 500) : null, at: owner.at ?? null } : null, ai_label: json.ai_label ?? json.label_ai ?? null, ...(tiktok ? { tiktok } : {}) } });
  }
  return rows;
}
