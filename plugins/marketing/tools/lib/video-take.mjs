// The files the factory handed back, taken into the marketing folder. The Soot pulls them with `storage` op pull into its
// run's work folder (WORK_FILES, bound by the host); this copies the video's campaign folder from there to the place its
// brief named under MARKETING_ROOT, where the import, the desk's player and the posting browser read it. Reads only plain
// files inside WORK_FILES and writes only inside MARKETING_ROOT.
import { constants } from 'node:fs';
import { copyFile, lstat, mkdir, readdir, realpath, rename, rm } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { dirname, isAbsolute, join } from 'node:path';
import { fail } from './store.mjs';
import { resolveInside } from './root.mjs';
import { readerOf, rootReader } from './video-root.mjs';

const MAX_FILES = 60;
const MAX_BYTES = 1024 ** 3;
/** How far below the pulled folder a campaign may lie (Task results/<task>/<slug>/). */
const DEPTH = 3;

async function workFolder(env) {
  const raw = typeof env?.WORK_FILES === 'string' ? env.WORK_FILES.trim() : '';
  if (!raw || !isAbsolute(raw)) fail('not_configured', 'Soot chưa cho plugin marketing đọc thư mục làm việc của lượt này (WORK_FILES), nên chưa nhận được tệp xưởng trả về. Chủ mở quyền đó cho plugin marketing trong app Soot, hoặc chạy `soot grant marketing`.');
  return realpath(raw).catch(() => fail('not_configured', 'Thư mục làm việc của lượt này (WORK_FILES) không mở được.'));
}

/** The folders at or below `rel` that hold a campaign.json. */
async function campaignsUnder(ws, rel, depth = DEPTH) {
  if (await ws.stat(`${rel}/campaign.json`)) return [rel];
  if (!depth) return [];
  const out = [];
  for (const d of await ws.dirs(rel)) out.push(...await campaignsUnder(ws, `${rel}/${d}`, depth - 1));
  return out;
}

/** Every plain file of a folder, relative to it; links and hidden names are left out. */
async function filesOf(dir, rel = '') {
  const out = [];
  for (const e of await readdir(join(dir, rel), { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const p = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...await filesOf(dir, p));
    else if (e.isFile()) out.push(p);
    if (out.length > MAX_FILES) fail('invalid_request', `Thư mục video có hơn ${MAX_FILES} tệp: đó không phải bản xưởng bàn giao.`);
  }
  return out;
}

/**
 * Takes the campaign under `files` (a path of the run's work folder, as `storage` pull answered it) to `to` under
 * MARKETING_ROOT. Several versions (`<slug>`, `<slug>-v2`) give the last. Answers {campaign, files} or {error} when the
 * factory's own result.json says that the video could not be made. Nothing is written when anything is refused.
 */
export async function takeCampaign({ env, files, to, request_id }) {
  const base = await workFolder(env);
  const ws = readerOf(base);
  if (typeof files !== 'string') fail('invalid_request', 'files is the folder storage pull answered.');
  const raw = String(env.WORK_FILES).trim().replace(/\/+$/, '');
  const at = [raw, base].reduce((f, b) => (f.startsWith(`${b}/`) ? f.slice(b.length + 1) : f), files).replace(/\/+$/, '');
  if (!(await ws.stat(at))?.isDirectory()) fail('not_found', `Không thấy thư mục ${at} trong thư mục làm việc: lấy tệp về bằng storage op pull trước, rồi truyền đúng thư mục nó trả.`);
  const found = (await campaignsUnder(ws, at)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  if (!found.length) fail('not_found', `Trong ${at} không có campaign.json: xưởng chưa bàn giao đúng bộ tệp ghi trong đề bài.`);
  const from = found.at(-1);
  const result = await ws.json(`${from}/result.json`);
  if (result?.request_id && result.request_id !== request_id) fail('invalid_request', `Các tệp này là của video ${String(result.request_id).slice(0, 31)}, không phải ${request_id}.`);
  if (typeof result?.error === 'string' && result.error.trim()) return { error: result.error.trim() };

  const { root } = await rootReader(env);
  const src = join(base, from);
  const list = await filesOf(src);
  let bytes = 0;
  for (const f of list) bytes += (await lstat(join(src, f))).size;
  if (bytes > MAX_BYTES) fail('too_large', 'Bộ tệp video lớn hơn 1 GB.');
  const targets = [];
  for (const f of list) targets.push([join(src, f), await resolveInside(root, `${to}/${f}`)]);
  for (const [a, b] of targets) {
    await mkdir(dirname(b), { recursive: true });
    const tmp = join(dirname(b), `.${randomBytes(6).toString('hex')}.tmp`);
    try {
      await copyFile(a, tmp, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE);
      await rename(tmp, b);
    } catch { await rm(tmp, { force: true }); fail('library_unwritable', `Không chép được tệp video vào ${to}.`); }
  }
  return { campaign: to, files: list.length };
}
