// The body of a signed publish claim: exactly what a Publisher may post (design §3.2/§4). Moved out of ops.mjs;
// `signClaim` (claim.mjs) signs it.
import { platformOf } from './guard.mjs';
import { CLAIM_TTL_MS } from './claim.mjs';
import { claimAssets } from './video.mjs';
import { profileOf } from './ops.mjs';
import { checkCover, noteRefusal } from './review-window.mjs';
import { missingVideo, missingVideoText } from './video-file.mjs';

const iso = ms => new Date(ms).toISOString();

/**
 * The cover the owner chose, as the claim carries it: re-hashed now. A file that changed, moved or is no longer an image
 * is `cover_changed` (the post is held: `brief.review.refusal`); no chosen cover is `{cover: null}` (the Poster keeps TikTok's default).
 * The cut itself comes first: a video that is no longer there is `video_missing`, held the same way.
 */
export async function claimCover(store, p, env, now) {
  const gone = await missingVideo(store, p, env);
  if (gone) {
    const refused = { code: 'video_missing', reason: missingVideoText(gone) };
    await noteRefusal(store, p, refused.code, refused.reason, now);
    return { refused };
  }
  const c = p.brief?.review?.cover;
  if (!c) return { cover: null };
  try {
    const fresh = await checkCover(c, env);
    if (c.sha256 && fresh.sha256 !== c.sha256) throw new Error('changed');
    return { cover: { root: fresh.root, path: fresh.path, sha256: fresh.sha256 } };
  } catch {
    const refused = { code: 'cover_changed', reason: 'Ảnh bìa đã đổi hoặc không còn: chọn lại ảnh bìa và giờ đăng.' };
    await noteRefusal(store, p, refused.code, refused.reason, now); // the desk shows the post as held
    return { refused };
  }
}

/** The cover as stored at the owner's save (no re-hash): an open intent is re-issued so the Poster only looks. */
export const storedCover = p => { const c = p.brief?.review?.cover; return c ? { root: c.root, path: c.path, sha256: c.sha256 ?? null } : null; };

export function claimBody(p, ch, action, intent, now, assets = [], cover = null) {
  const b = p.brief ?? {};
  return {
    intent_id: intent, post: p.ref, channel: ch.key, publisher: ch.publisher, action, content_hash: p.content_hash,
    title: b.title ?? '', meta: b.meta ?? '', slug: b.slug ?? '', body: p.body ?? '', link: p.link ?? '',
    series: b.series ?? ch.rules?.series ?? null, date: new Date(now).toISOString().slice(0, 10),
    url: action === 'unpublish' ? p.url ?? null : null, expires_at: iso(now + CLAIM_TTL_MS),
    // Browser publishers: which platform and account to drive, and for a reply its target.
    // `profile` is the named browser profile whose sign-in this account lives in (null: the Soot's own profile).
    ...(ch.publisher === 'browser' ? { platform: ch.platform ?? platformOf(ch.key), account: ch.account ?? null, profile: profileOf(ch), subreddit: b.subreddit ?? null } : {}),
    ...(action === 'reply' ? { reply_url: b.reply_url ?? null, thread_url: b.thread_url ?? null } : {}),
    revision: p.revision ?? null,
    // A video post: the file the browser uploads, with the hash it must still have, the cover the owner chose (null: the
    // platform's default), TikTok's sound choice and where the link goes (TikTok: a pinned comment, elsewhere the caption).
    ...(p.kind === 'video' ? { kind: 'video', ...(action === 'publish' ? { assets: claimAssets(assets), cover, ...(platformOf(ch.key) === 'tiktok' ? { music: p.brief?.review?.music ?? { mode: 'auto', track: '' } } : {}), link_as: platformOf(ch.key) === 'tiktok' ? 'comment' : 'caption' } : {}) } : {}),
  };
}
