// What a build of the old way changed in the owner's checkout (legacy.mjs). It edited that checkout beside other people's
// unfinished files, so its row kept what was dirty when it started: {base: {path: mark}, …} as JSON text in `checkout`. Read only.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MAX_PATHS = 400;
const MAX_HASH_BYTES = 8 * 1024 * 1024;
const mark = v => createHash('sha1').update(v).digest('hex').slice(0, 12);

/** git, read-only and without taking the index lock a person or another session may need: its stdout, or null. */
const git = (cwd, args) => new Promise(resolve => {
  execFile('git', ['-C', cwd, ...args], { env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' }, timeout: 30_000, maxBuffer: 8 * 1024 * 1024 }, (err, out) => resolve(err ? null : String(out)));
});

/** A path's content mark. A folder is a submodule or an untracked folder: its own git state, else its time. */
async function markOf(repo, path) {
  const full = join(repo, path);
  let st;
  try { st = lstatSync(full); } catch { return 'gone'; }
  if (st.isDirectory()) {
    const head = await git(full, ['rev-parse', 'HEAD']), status = await git(full, ['status', '--porcelain=v1']);
    return mark(`${head ?? ''}\n${status ?? ''}\n${head ? '' : st.mtimeMs}`);
  }
  if (!st.isFile() || st.size > MAX_HASH_BYTES) return mark(`${st.size}:${st.mtimeMs}`);
  return mark(readFileSync(full));
}

/** The uncommitted paths of a checkout, or null when they cannot be read. */
async function dirtyPaths(repo) {
  const out = await git(repo, ['status', '--porcelain=v1', '-z', '--no-renames']);
  return out === null ? null : out.split('\0').filter(Boolean).map(l => l.slice(3));
}

/** The uncommitted paths of `repo` that are not as they were when the build started, or null when that was not recorded. */
export async function changedSince(repo, record) {
  let base = null;
  try { base = JSON.parse(record)?.base; } catch { /* a row with no record */ }
  const paths = base ? await dirtyPaths(repo) : null;
  if (!paths || paths.length > MAX_PATHS) return null;
  const marks = await Promise.all(paths.map(async p => [p, await markOf(repo, p)]));
  return marks.filter(([p, m]) => m !== base[p]).map(([p]) => p);
}
