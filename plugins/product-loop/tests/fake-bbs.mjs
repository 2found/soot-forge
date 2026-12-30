// A fake `bbs` for the builds of the old way: it answers for a ticket and records its argv. Any other verb fails loudly,
// since this plugin opens no ticket and no session. And a scratch git repo.
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

/** `ticket(id, {status?, approval?, updated_at?})` sets what `ticket get` prints; `approval resolve` moves that record as
 * the real one does; `fail('get'|'resolve', on)` makes a verb fail. */
export function fakeBbs() {
  const dir = mkdtempSync(join(tmpdir(), 'fake-bbs-'));
  const bin = join(dir, 'bbs');
  writeFileSync(bin, `#!/usr/bin/env node
const fs = require('node:fs'), path = require('node:path');
const dir = ${JSON.stringify(dir)};
const a = process.argv.slice(2), T = process.env.BABYSIT_TICKET || '';
fs.appendFileSync(path.join(dir, 'log'), JSON.stringify({ argv: a, ticket: T, envKeys: Object.keys(process.env) }) + '\\n');
const die = (n, msg) => { if (fs.existsSync(path.join(dir, 'fail-' + n))) { console.error(msg); process.exit(1); } };
const file = path.join(dir, 't-' + T);
const s = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
if (a[0] === 'ticket' && a[1] === 'get') {
  die('get', 'open index.json: no such file');
  const v = a[2] === 'status' ? s.status ?? 'triage' : s[a[2]];
  console.log(v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v));
} else if (a[0] === 'ticket' && a[1] === 'approval' && a[2] === 'resolve') {
  die('resolve', 'approval: ticket is locked');
  const action = a[a.indexOf('--action') + 1], note = a.includes('--note') ? a[a.indexOf('--note') + 1] : '';
  if (s.approval?.state !== 'pending') { console.error(T + ': nothing pending'); process.exit(1); }
  s.approval = { ...s.approval, state: { approve: 'approved', redirect: 'redirected', drop: 'dropped' }[action], resolved: { note } };
  fs.writeFileSync(file, JSON.stringify(s));
} else { console.error('unexpected bbs ' + a.join(' ')); process.exit(9); }
`);
  chmodSync(bin, 0o755);
  return {
    bin,
    fail: (name, on = true) => (on ? writeFileSync(join(dir, `fail-${name}`), '') : rmSync(join(dir, `fail-${name}`), { force: true })),
    calls: () => (existsSync(join(dir, 'log')) ? readFileSync(join(dir, 'log'), 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : []),
    ticket: (id, state) => writeFileSync(join(dir, `t-${id}`), JSON.stringify(state)),
  };
}

/** A scratch git repo (never the real checkout). */
export function scratchRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'product-repo-'));
  execFileSync('git', ['init', '-q', dir]);
  mkdirSync(join(dir, 'docs'), { recursive: true });
  return dir;
}
