// The cover candidates of a delivered video: what mvf left beside the cut (`cover.jpg`, the spot frames `spot-0..4.jpg`
// and whatever `delivery.json files[p].covers [{file, at_s}]` names), read as `assets` rows of kind `cover`. The owner
// picks one on the desk; the claim carries its path and hash. A file is a candidate only when it is a real image; the same
// picture under two names is one candidate (by sha256).
import { createHash } from 'node:crypto';
import { basename } from 'node:path';
import { imageKind, COVER_EXT as IMAGE, COVER_MAX } from './review-window.mjs';

const MAX_CANDIDATES = 8;
const DEFAULT_NAMES = ['cover.jpg', ...[0, 1, 2, 3, 4].map(i => `spot-${i}.jpg`)];

/**
 * The platform's candidates: `[{path, sha256, at_s, kind: 'first'|'frame'}]`, `cover.jpg` first, none when nothing is there.
 * `dir` is the campaign folder and `folder` the delivered file's folder, both relative to MARKETING_ROOT.
 */
export async function readCovers(ws, dir, folder, files) {
  const named = new Map(); // path -> at_s from delivery.json
  for (const c of Array.isArray(files?.covers) ? files.covers : []) {
    const f = typeof c === 'string' ? c : c?.file;
    if (typeof f !== 'string' || !IMAGE.test(f)) continue;
    const path = f.startsWith(`${dir}/`) ? f : f.includes('/') ? `${dir}/${f}` : `${folder}/${f}`;
    const at = typeof c === 'object' && Number.isFinite(c.at_s) && c.at_s >= 0 ? c.at_s : null;
    if (!named.has(path)) named.set(path, at);
  }
  const paths = [...new Set([...DEFAULT_NAMES.map(n => `${folder}/${n}`), ...named.keys()])];
  const out = [], bySha = new Map();
  for (const path of paths) {
    if (out.length >= MAX_CANDIDATES) break;
    let b;
    try { b = await ws.bytes(path, COVER_MAX); } catch { continue; } // a hidden part or a link out of the root: not a candidate
    if (!b || !imageKind(b)) continue;
    const sha256 = createHash('sha256').update(b).digest('hex');
    const at_s = named.get(path) ?? null;
    const seen = bySha.get(sha256);
    if (seen) { if (seen.at_s == null && at_s != null) seen.at_s = at_s; continue; }
    const c = { path, sha256, at_s, kind: basename(path) === 'cover.jpg' || at_s === 0 ? 'first' : 'frame' };
    bySha.set(sha256, c);
    out.push(c);
  }
  return out;
}
