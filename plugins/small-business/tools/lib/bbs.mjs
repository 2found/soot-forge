// The `bbs` CLI (2build), the only way this plugin touches the coding side: record a week in the 2build baseline, open a
// ticket, start its autopilot session in an Orca terminal, read the ticket's status and approval record, and write the
// owner's answer to that record. It never calls commit, land, release, integrate or seal: shipping is a person's.
import { execFile } from 'node:child_process';
import { delimiter, isAbsolute, join } from 'node:path';
import { exe } from './runtime.mjs';

/** BBS_BIN, else `bbs` on PATH, else ~/.local/bin/bbs. Null when none is runnable. */
export function findBbs(env) {
  if (env.BBS_BIN) return isAbsolute(env.BBS_BIN) && exe(env.BBS_BIN) ? env.BBS_BIN : null;
  for (const dir of String(env.PATH ?? '').split(delimiter).filter(Boolean)) if (exe(join(dir, 'bbs'))) return join(dir, 'bbs');
  return env.HOME && exe(join(env.HOME, '.local', 'bin', 'bbs')) ? join(env.HOME, '.local', 'bin', 'bbs') : null;
}

/** The environment bbs (and the agent it opens) inherits: never a scoreboard key, the CS token, this plugin's storage grant or its runtime token. */
export const bbsEnv = env => Object.fromEntries(Object.entries(env).filter(([k]) => !/^(PRODUCT_|SCOREBOARD_|CS_RUNTIME_|SOOT_STORAGE_|SOOT_RUNTIME_)/.test(k)));

/** Run bbs once, on `ticket` when given (never on a ticket this process inherited): {missing:true} or {ok, code, stdout, stderr}. Never throws. */
export function runBbs(env, args, { cwd, timeoutMs = 60_000, ticket } = {}) {
  const bin = findBbs(env);
  if (!bin) return Promise.resolve({ missing: true });
  return new Promise(resolve => {
    execFile(bin, args, { cwd, env: { ...bbsEnv(env), BABYSIT_TICKET: ticket ?? '' }, timeout: timeoutMs, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({ ok: !err, code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, stdout: String(stdout ?? ''), stderr: String(stderr ?? err?.message ?? '') });
    });
  });
}

/** The single-quoted form of a shell word. */
export const shq = s => `'${String(s).replace(/'/g, `'\\''`)}'`;
