// Whose uncommitted work is in a product checkout. A build edits the checkout and leaves the change for a person to
// commit, so the next build must wait for that commit, not for the release: several commits ship in one release. What a
// build changed is the difference between the dirty files when its session started and the ones when it was delivered,
// because a checkout usually holds other people's unfinished files too. The record is one JSON text column (`checkout`) on
// the build's row: {base: {path: mark}, head} once started, plus left: [path] once delivered. A row with no record (not a git
// checkout, too many files, started by an older version) says nothing, and its build holds the checkout until it ships.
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

const headOf = async repo => (await git(repo, ['rev-parse', '--verify', '-q', 'HEAD']))?.trim() || null;

/** {path: mark} of everything uncommitted now, or null. */
export async function snapshot(repo) {
  const paths = await dirtyPaths(repo);
  if (!paths || paths.length > MAX_PATHS) return null;
  return Object.fromEntries(await Promise.all(paths.map(async p => [p, await markOf(repo, p)])));
}

const parse = text => { try { const v = JSON.parse(text); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };

/** The record of a session that starts now, or null. */
export async function startedIn(repo) {
  const base = await snapshot(repo);
  return base ? JSON.stringify({ base, head: await headOf(repo) }) : null;
}

/**
 * The record of a build delivered now: what it changed since it started. Null when its start was not recorded, or when no
 * change shows and nothing was committed since either: then where its work is cannot be told, and it keeps the checkout.
 */
export async function deliveredIn(repo, record) {
  const { base, head } = parse(record);
  if (!base) return null;
  const now = await snapshot(repo);
  if (!now) return null;
  const left = Object.keys(now).filter(p => now[p] !== base[p]);
  return left.length || (await headOf(repo)) !== (head ?? null) ? JSON.stringify({ base, head, left }) : null;
}

/** Was all a delivered build left committed (or put away)? False when nothing was recorded. */
export async function committed(repo, record) {
  const { left } = parse(record);
  if (!Array.isArray(left)) return false;
  const dirty = await dirtyPaths(repo);
  return !!dirty && !left.some(p => dirty.includes(p));
}
