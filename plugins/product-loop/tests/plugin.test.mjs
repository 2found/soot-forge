// The manifest as the runtime sees it, the templates, the runner, and ai_use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOOLS } from '../tools/loop.mjs';
import { machine, plugin } from './world.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

test('tools, roles and needs match the code; no credential is asked for', () => {
  assert.deepEqual(plugin.tools.map(t => t.name).sort(), Object.keys(TOOLS).sort());
  assert.deepEqual(Object.fromEntries(Object.entries(plugin.roles).map(([k, r]) => [k, r.tools])), { builder: ['builds_pull', 'team_watch'], writer: ['topics_pull', 'topic_report'] });
  assert.equal(plugin.needs.credentials, undefined);
  const code = readdirSync(join(root, 'tools/lib')).map(f => readFileSync(join(root, 'tools/lib', f), 'utf8')).join('\n');
  // bbs reads BABYSIT_HOME itself.
  for (const name of plugin.needs.env.filter(n => n !== 'BABYSIT_HOME')) assert.match(code, new RegExp(`env\\.${name}\\b`), name);
  assert.deepEqual(plugin.needs.runtime, ['data.read', 'data.insert', 'tasks.send', 'tasks.read']);
  assert.doesNotMatch(code, /'spawn'|'team'|worker-command|--dangerously/, 'no session is started here');
  for (const [, name] of code.matchAll(/(?<!process\.)\benv\.([A-Z_]+)\b/g)) assert.ok(plugin.needs.env.includes(name) || name.startsWith('SOOT_'), name);
  assert.deepEqual(readdirSync(join(root, 'commands')).sort(), ['builds-pull.md', 'builds-watch.md']);
  assert.doesNotMatch(code + JSON.stringify(plugin), /lohi|2novel|kiem-lai/i);
});

test('the runner: a tool without its grants is a quiet skip, an unknown one an error object, both exit 0', async () => {
  const call = name => new Promise(resolve => {
    const child = execFile('node', ['tools/loop.mjs', name], { cwd: root, env: { PATH: process.env.PATH } }, (err, out) => resolve([err?.code ?? 0, JSON.parse(out)]));
    child.stdin.end('{"input":{}}');
  });
  const [code, out] = await call('builds_pull');
  assert.deepEqual([code, out.skipped, out.reason_code, out.notify, out.wake], [0, true, 'handoffs_unreadable', false, false]);
  assert.deepEqual(out.raise.map(c => c.id), ['pl:rights'], 'the owner is told once which grants are missing');
  assert.equal((await call('nope'))[1].error.code, 'invalid_request');
});

test('ai_use: thousands of tokens per team over 7 days, most first; a remote team is not counted; unset is a quiet skip', async () => {
  assert.equal((await machine().call('ai_use')).key, 'LOOP_SOOT_CONFIG');
  const bin = join(mkdtempSync(join(tmpdir(), 'pl-soot-')), 'soot');
  const teams = [{ team: 'a', tokens: { last_7_days: [1000, 2000] } }, { team: 'b', tokens: { last_7_days: [90_000], percent: 40 } }, { team: 'c', remote: true, tokens: { last_7_days: [9_000_000] } }];
  writeFileSync(bin, `#!/usr/bin/env node\nconsole.log(${JSON.stringify(JSON.stringify({ teams }))});\n`);
  chmodSync(bin, 0o755);
  assert.deepEqual(await machine({ env: { LOOP_SOOT_BIN: bin, LOOP_SOOT_CONFIG: '/x/deployment.json' } }).call('ai_use'), { teams: [{ t: 'b', k: 90, pct: 40 }, { t: 'a', k: 3 }] });
});
