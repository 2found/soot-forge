// Where a video import reads: the team's one data root, MARKETING_ROOT, and mvf's real output layout under it.
//
//   <root>/channels/<channel>/campaigns/<slug>/        one mvf campaign (campaign.json, 05-scripts, 06-pretest, 08-delivery)
//     08-delivery/<script>-<canvas>/delivery.json      what `mvf export` writes now (script, hook, canvas, files per platform)
//     08-delivery/<script>/<canvas>/delivery.json      older layout (one folder per script)
//     08-delivery/<script>/<hook>/<canvas>/delivery.json   the layout of v1.119
//
// The reader is read-only and confined to the root: no absolute path, parent, hidden part or symlink. A campaign path is
// relative to the root; one that still starts with the root folder's own name ("marketing/channels/…", what a result
// written against the old repository layout holds) is read as the same folder, so the old paths keep working.
import { createHash } from 'node:crypto';
import { lstat, readFile, readdir, open } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { fail } from './store.mjs';
import { libraryRoot } from './root.mjs';

export function clean(rel, what) {
  if (typeof rel !== 'string' || !rel || rel.length > 512 || rel.startsWith('/') || rel.includes('\\') || rel.includes('\0')) fail('invalid_request', `${what} is a path relative to MARKETING_ROOT.`);
  const parts = rel.split('/');
  if (parts.some(p => !p || p === '.' || p === '..' || p.startsWith('.'))) fail('invalid_request', `${what} has an empty, hidden or parent part.`);
  return parts;
}

/** A reader confined to the (already resolved) root folder. */
export function readerOf(root) {
  const at = async (rel, what = 'path') => {
    let p = root;
    for (const part of clean(rel, what)) {
      p = join(p, part);
      const st = await lstat(p).catch(() => null);
      if (!st) return null;
      if (st.isSymbolicLink()) fail('invalid_request', `${rel} đi qua một liên kết tượng trưng; không đọc.`);
    }
    return p;
  };
  return {
    root,
    async stat(rel) { const p = await at(rel); return p ? lstat(p) : null; },
    async text(rel, max = 256 * 1024) {
      const p = await at(rel);
      if (!p) return null;
      const st = await lstat(p);
      if (!st.isFile() || st.size > max) return null;
      return readFile(p, 'utf8');
    },
    async json(rel) { const t = await this.text(rel, 2 * 1024 * 1024); if (t == null) return null; try { return JSON.parse(t); } catch { return null; } },
    async bytes(rel, max) { const p = await at(rel); if (!p) return null; const st = await lstat(p); return st.isFile() && st.size <= max ? readFile(p) : null; },
    async dirs(rel) { const p = await at(rel); if (!p) return []; return (await readdir(p, { withFileTypes: true })).filter(d => d.isDirectory() && !d.name.startsWith('.')).map(d => d.name).sort(); },
    async sha256(rel) {
      const p = await at(rel);
      if (!p) return null;
      const st = await lstat(p);
      if (!st.isFile()) return null;
      const hash = createHash('sha256'), fh = await open(p, 'r');
      try { for await (const chunk of fh.createReadStream()) hash.update(chunk); } finally { await fh.close().catch(() => {}); }
      return { sha256: 'sha256:' + hash.digest('hex'), bytes: st.size };
    },
  };
}

/** The reader on MARKETING_ROOT, or a refusal that says what is wrong with it. */
export async function rootReader(env) {
  const lr = await libraryRoot(env ?? {});
  if (!lr.ok) fail('not_configured', lr.error === 'not_configured' ? 'MARKETING_ROOT is not set: it is the team folder (or the folder the operator chose in Kho khóa) that holds the marketing library and the videos.' : `MARKETING_ROOT is ${lr.error}.`);
  return readerOf(lr.root);
}

/** `campaign` as a path inside the root: as given, else without a leading "<root folder name>/". */
export async function campaignIn(ws, campaign) {
  clean(campaign, 'campaign');
  if (await ws.stat(campaign)) return campaign;
  const lead = `${basename(ws.root)}/`;
  return campaign.startsWith(lead) && campaign.length > lead.length && await ws.stat(campaign.slice(lead.length)) ? campaign.slice(lead.length) : campaign;
}

const HOOK = /^H[0-9]{1,2}$/;
const CANVAS = /^[0-9]{1,2}x[0-9]{1,2}$/;

/** Every delivery.json of a campaign, new layout first: [{dir, script, canvas, hook, delivery}] (dir is campaign-relative). */
export async function deliveries(ws, campaign) {
  const base = `${campaign}/08-delivery`, out = [];
  for (const a of await ws.dirs(base)) {
    const flat = await ws.json(`${base}/${a}/delivery.json`);
    if (flat) { out.push({ dir: `${a}`, script: flat.script ?? a, canvas: flat.canvas ?? null, hook: flat.hook ?? null, delivery: flat, layout: 'flat' }); continue; }
    for (const b of await ws.dirs(`${base}/${a}`)) {
      const one = await ws.json(`${base}/${a}/${b}/delivery.json`);
      if (one) { out.push({ dir: `${a}/${b}`, script: one.script ?? a, canvas: one.canvas ?? (CANVAS.test(b) ? b : null), hook: one.hook ?? null, delivery: one, layout: 'legacy' }); continue; }
      if (!HOOK.test(b)) continue;
      for (const c of await ws.dirs(`${base}/${a}/${b}`)) {
        const two = await ws.json(`${base}/${a}/${b}/${c}/delivery.json`);
        if (two) out.push({ dir: `${a}/${b}/${c}`, script: two.script ?? a, canvas: two.canvas ?? (CANVAS.test(c) ? c : null), hook: two.hook ?? b, delivery: two, layout: 'legacy' });
      }
    }
  }
  return out;
}

/**
 * The delivery of a script on a canvas: the new `<script>-<canvas>` folder first, a legacy one when there is none; with a
 * wanted hook, the one that rendered it. Matches on what delivery.json says (script + canvas), not on the folder's name.
 */
export function pickDelivery(all, { script, canvas, hook = null }) {
  const mine = all.filter(d => d.script === script && d.canvas === canvas);
  const ranked = [...mine.filter(d => d.layout === 'flat'), ...mine.filter(d => d.layout !== 'flat')];
  return ranked.find(d => hook && d.hook === hook && !d.delivery.draft) ?? ranked.find(d => !d.delivery.draft) ?? ranked[0] ?? null;
}
