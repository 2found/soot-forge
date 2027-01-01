// What the desk says about the team's files: where the marketing library lives (a block, never a raw path unless asked)
// and the media of a delivered video as a mini app asks the host for it: `{root: "MARKETING_ROOT", path, size}`, where `path`
// is inside the root. A mini app streams it with `soot.media` (the host resolves root + path and reads with ranges); nothing
// here puts an absolute path or file bytes into an answer.
import { stat } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import { resolveInside } from './root.mjs';

/** The library root as the desk shows it: `{ok, kind: team|chosen|null, team, label}`; `path` only when the viewer asked (a Copy button). */
export function rootBlock(W, input = {}) {
  const team = W.teams?.length ? (typeof W.teams[0] === 'string' ? W.teams[0] : W.teams[0]?.id ?? null) : null;
  if (!W.root) return { ok: false, kind: W.rootKind ?? null, team, label: null, error: W.rootError ?? 'not_configured' };
  return { ok: true, kind: W.rootKind, team, label: W.rootKind === 'team' ? null : basename(W.root), ...(input.with_path === true ? { path: W.root } : {}) };
}

/** What the host streams (mini apps §5 "Media"); a `.mov` cut is listed by the library but has no preview. */
const SERVED = /\.(mp4|webm|jpe?g|png|webp|srt|vtt)$/i;

/** `{root, path, size}` of a file under the root, or null when it is not a file there or not one the host streams. */
export async function mediaOf(W, path) {
  if (!W.root || typeof path !== 'string' || !path || !SERVED.test(path)) return null;
  try {
    const st = await stat(await resolveInside(W.root, path));
    return st.isFile() ? { root: 'MARKETING_ROOT', path, size: st.size } : null;
  } catch { return null; }
}

/** An item's delivered cut, its poster and, for a picture post, its pictures: `{media, poster, pictures?}` (null when the file is not there). */
export async function videoMedia(W, it, { all = true } = {}) {
  const file = it.video?.tiktok?.file ?? null, paths = it.video?.tiktok?.pictures ?? [];
  const media = await mediaOf(W, file);
  if (paths.length) {
    const pictures = (await Promise.all((all ? paths : paths.slice(0, 1)).map(p => mediaOf(W, p)))).filter(Boolean);
    return { media, poster: pictures[0] ?? null, ...(all ? { pictures } : {}) };
  }
  let poster = null;
  if (media) for (const name of ['cover.jpg', 'contact.jpg']) { poster = await mediaOf(W, `${dirname(file)}/${name}`); if (poster) break; }
  return { media, poster };
}
