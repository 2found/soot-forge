// A stand-in `soot` CLI for the tools that read and write another team's tables, and the call token the host would grant.
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';

export const TOKEN = 'srt_build-call-token-not-a-secret';
export const RUNTIME = 'http://127.0.0.1:7788';

/**
 * A `soot` stub: `data query` prints query.json (narrowed by --filter while the file `filter` exists), `data insert`
 * appends its --row to inserts (fails while the file `fail-insert` exists); every argv is logged.
 */
export function stubSoot() {
  const dir = mkdtempSync(join(tmpdir(), 'cl-build-soot-'));
  const bin = join(dir, 'soot');
  writeFileSync(join(dir, 'query.json'), JSON.stringify({ rows: [] }));
  writeFileSync(bin, `#!/usr/bin/env node
const fs = require('node:fs'), path = require('node:path');
const dir = ${JSON.stringify(dir)}, a = process.argv.slice(2);
fs.appendFileSync(path.join(dir, 'log'), JSON.stringify({ argv: a, token: process.env.SOOT_RUNTIME_TOKEN === ${JSON.stringify(TOKEN)}, url: process.env.SOOT_RUNTIME_URL }) + '\\n');
if (a[0] === 'data' && a[1] === 'query') {
  if (fs.existsSync(path.join(dir, 'fail-query'))) { console.error('data.read not granted'); process.exit(1); }
  const all = JSON.parse(fs.readFileSync(path.join(dir, 'query.json'), 'utf8'));
  const f = fs.existsSync(path.join(dir, 'filter')) && a.includes('--filter') ? JSON.parse(a[a.indexOf('--filter') + 1]) : {};
  process.stdout.write(JSON.stringify({ rows: all.rows.filter(r => Object.entries(f).every(([k, v]) => r[k] === v)) })); process.exit(0);
}
if (a[0] === 'data' && a[1] === 'insert') { if (fs.existsSync(path.join(dir, 'fail-insert'))) { console.error('queue unreachable'); process.exit(1); } fs.appendFileSync(path.join(dir, 'inserts'), a[a.indexOf('--row') + 1] + '\\n'); console.log('{"id":"r1"}'); process.exit(0); }
process.exit(1);
`);
  chmodSync(bin, 0o755);
  const lines = f => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8').trim().split('\n').filter(Boolean) : []);
  return {
    path: `${dir}${delimiter}${process.env.PATH}`, rows: rows => writeFileSync(join(dir, 'query.json'), JSON.stringify({ rows })),
    flag: (name, on) => (on ? writeFileSync(join(dir, name), '') : rmSync(join(dir, name), { force: true })),
    calls: () => lines('log').map(l => JSON.parse(l)), inserts: () => lines('inserts').map(l => JSON.parse(l)),
  };
}
