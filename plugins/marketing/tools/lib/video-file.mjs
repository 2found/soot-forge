// Is a video post's file still on disk? The queue outlives the file: a moved library, or a copy that leaves git-ignored
// renders behind, takes the mp4 away and keeps the post. Asked when the post is scheduled and again at the claim, so a
// person hears it the day before and not from a failed upload.
import { eq, fail } from './store.mjs';
import { libraryRoot, resolveInside } from './root.mjs';
import { rootPath } from './video.mjs';
import { stat } from 'node:fs/promises';

/** The path (relative to MARKETING_ROOT) of a video post's file that is not there; null when it is, when the post is no
 * video, or when this Soot has no library to look in. */
export async function missingVideo(store, p, env) {
  if (p.kind !== 'video') return null;
  const lib = await libraryRoot(env);
  if (!lib.ok) return null;
  const v = (await store.query('assets', [eq('post', p.ref), eq('kind', 'video')], { limit: 1 }))[0];
  if (!v?.path) return null;
  const rel = rootPath(v.path);
  const st = await resolveInside(lib.root, rel).then(stat).catch(() => null);
  return st?.isFile() ? null : rel;
}

export const missingVideoText = rel => `Không thấy tệp video ${rel} trong thư mục marketing: chép lại hoặc dựng lại đúng tệp đó rồi xếp lịch.`;

/** Refuses (`video_missing`) before anything is written. */
export async function requireVideo(store, p, env) {
  const rel = await missingVideo(store, p, env);
  if (rel) fail('video_missing', missingVideoText(rel));
}
