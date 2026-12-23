// claude-code: a fake `claude` (CLAUDE_BIN) stands in for the real one. Its behavior is chosen by `FAKE:` lines in the
// prompt, because the session's environment is an allowlist and carries nothing else.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { appendFileSync } from 'node:fs';
import { run } from '../tools/cc.mjs';
import { pidAlive } from '../tools/lib/jobs.mjs';

const TOOL = join(dirname(fileURLToPath(import.meta.url)), '..', 'tools', 'cc.mjs');
const base = realpathSync(mkdtempSync(join(tmpdir(), 'cc-test-')));
after(() => { rmSync(base, { recursive: true, force: true }); });

const FAKE = `#!/usr/bin/env node
const fs = require('fs'), path = require('path'), cp = require('child_process');
const here = __dirname;
(async () => {
  let prompt = '';
  for await (const c of process.stdin) prompt += c;
  fs.writeFileSync(path.join(here, 'dump.json'), JSON.stringify({ env: process.env, argv: process.argv.slice(2), cwd: process.cwd(), prompt }));
  const has = s => prompt.includes('FAKE:' + s);
  const out = o => console.log(JSON.stringify(o));
  out({ type: 'system', subtype: 'init' });
  out({ type: 'assistant', message: { content: [{ type: 'text', text: 'working on it' }] } });
  const resultPath = (/to (\\S+result\\.json)\\./.exec(prompt) || [])[1];
  if (has('hang')) {
    const g = cp.spawn('sleep', ['300'], { stdio: 'ignore' }); // a grandchild in the same group
    fs.writeFileSync(path.join(here, 'grandchild.pid'), String(g.pid));
    out({ type: 'assistant', message: { content: [{ type: 'text', text: 'still going' }] } });
    setInterval(() => {}, 1000);
    return;
  }
  if (has('fail')) { console.error('boom: the model is unavailable'); process.exit(3); }
  const wait = /FAKE:sleep=(\\d+)/.exec(prompt); if (wait) await new Promise(r => setTimeout(r, Number(wait[1])));
  if (has('nores')) {} else if (has('bad')) fs.writeFileSync(resultPath, 'not json');
  else if (has('okfalse')) fs.writeFileSync(resultPath, JSON.stringify({ ok: false, error: 'no footage' }));
  else { const r = /RESULT: (\\{.*\\})/.exec(prompt); fs.writeFileSync(resultPath, r ? r[1] : '{"done":true}'); }
  out({ type: 'assistant', message: { content: [{ type: 'text', text: 'all done' }] } });
  out({ type: 'result', subtype: 'success', total_cost_usd: 0.1, num_turns: 3, usage: { input_tokens: 5, output_tokens: 7 } });
})();
`;

/** A fresh sandbox: allowed root, state dir, a fake claude and the operator env. */
let n = 0;
function sandbox(extra = {}) {
  const root = join(base, `case${++n}`);
  const allowed = join(root, 'allowed'), work = join(allowed, 'work'), state = join(root, 'state'), bin = join(root, 'bin');
  for (const d of [work, state, bin]) mkdirSync(d, { recursive: true });
  const claude = join(bin, 'claude');
  writeFileSync(claude, FAKE); chmodSync(claude, 0o755);
  const env = {
    PATH: process.env.PATH, HOME: process.env.HOME, SOOT_PLUGIN_STATE: state, CLAUDE_BIN: claude, CLAUDE_CODE_DIRS: allowed,
    // everything a session must never see
    ANTHROPIC_API_KEY: 'sk-ant-secret', ANTHROPIC_AUTH_TOKEN: 'tok-secret', SOOT_RUNTIME_TOKEN: 'rt-secret', PRODUCT_ADMIN_KEY: 'pk-secret',
    GITHUB_TOKEN: 'gh-secret', SOOT_PROJECT: 'x', ...extra,
  };
  return { root, allowed, work, state, bin, claude, env, dump: () => JSON.parse(readFileSync(join(bin, 'dump.json'), 'utf8')) };
}
const call = (sb, name, input, deps = {}) => run(name, { input }, { env: sb.env, ...deps });
const brief = (extra = '') => ({ key: 'video-1', title: 'Make the video', prompt: `Make a video.\n${extra}`.trim() });
async function until(fn, ms = 10000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) assert.fail('timed out waiting for the condition');
    await new Promise(r => setTimeout(r, 40));
  }
}
const finished = (sb, id) => until(() => existsSync(join(sb.state, 'jobs', id, 'exit.json')));

test('a dir outside CLAUDE_CODE_DIRS, or reached through a symlink out of it, is refused', async () => {
  const sb = sandbox();
  const outside = join(sb.root, 'outside'); mkdirSync(outside);
  await assert.rejects(call(sb, 'start', { ...brief(), dir: outside }), { code: 'dir_not_allowed' });
  await assert.rejects(call(sb, 'start', { ...brief(), dir: join(sb.allowed, '..') }), { code: 'dir_not_allowed' });
  const { symlinkSync } = await import('node:fs');
  symlinkSync(outside, join(sb.allowed, 'link'));
  await assert.rejects(call(sb, 'start', { ...brief(), dir: join(sb.allowed, 'link') }), { code: 'dir_not_allowed' });
  await assert.rejects(call(sb, 'start', { ...brief(), dir: join(sb.allowed, 'nope') }), { code: 'invalid_request' });
  await assert.rejects(call(sb, 'start', { ...brief(), dir: 'relative/path' }), { code: 'invalid_request' });
  assert.equal(existsSync(join(sb.state, 'jobs')), false);
});

test('unset CLAUDE_CODE_DIRS is not_configured and says where to set it', async () => {
  const sb = sandbox({ CLAUDE_CODE_DIRS: undefined });
  await assert.rejects(call(sb, 'start', { ...brief(), dir: sb.work }), e => e.code === 'not_configured' && /CLAUDE_CODE_DIRS/.test(e.message) && /the Soot app/.test(e.message));
});

test('input is validated: unknown keys, bad key, long prompt, effort, timeout', async () => {
  const sb = sandbox();
  const ok = { ...brief(), dir: sb.work };
  for (const bad of [{ extra: 1 }, { key: 'Bad Key' }, { key: '-x' }, { prompt: '' }, { prompt: 'x'.repeat(20001) }, { title: 'x'.repeat(121) }, { effort: 'ultra' }, { timeout_min: 4 }, { timeout_min: 721 }, { model: '--help' }]) {
    await assert.rejects(call(sb, 'start', { ...ok, ...bad }), { code: 'invalid_request' }, JSON.stringify(bad).slice(0, 60));
  }
});

test('start answers the job, runs claude in dir with the brief and footer, and the defaults', async () => {
  const sb = sandbox();
  const out = await call(sb, 'start', { ...brief('RESULT: {"file":"out.txt"}'), dir: sb.work });
  assert.equal(out.started, true);
  assert.match(out.id, /^video-1-\d{8}T\d{6}Z$/);
  assert.equal(out.result_path, join(sb.state, 'jobs', out.id, 'result.json'));
  assert.equal(out.log, join(sb.state, 'jobs', out.id, 'log.jsonl'));
  await finished(sb, out.id);
  const d = sb.dump();
  assert.deepEqual(d.argv, ['-p', '--output-format', 'stream-json', '--verbose', '--dangerously-skip-permissions', '--model', 'opus', '--effort', 'high']);
  assert.equal(realpathSync(d.cwd), realpathSync(sb.work));
  assert.ok(d.prompt.startsWith('Make a video.'));
  assert.ok(d.prompt.includes(`You run unattended: nobody answers questions; decide and keep going. When you finish, write the result described above as one JSON object to ${out.result_path}. If you could not finish, write {"ok": false, "error": "<one line why>"} there instead.`));
  assert.equal(readFileSync(join(sb.state, 'jobs', out.id, 'prompt.md'), 'utf8'), d.prompt);
  const list = await call(sb, 'jobs', {});
  const j = list.jobs[0];
  assert.deepEqual([j.state, j.cost_usd, j.num_turns, j.last_text, j.result], ['done', 0.1, 3, 'all done', { file: 'out.txt' }]);
  assert.deepEqual(j.usage, { input_tokens: 5, output_tokens: 7 });
  assert.equal(j.model, 'opus'); assert.equal(j.effort, 'high'); assert.equal(j.key, 'video-1');
});

test('model and effort come from the input, else CLAUDE_CODE_MODEL / CLAUDE_CODE_EFFORT', async () => {
  const sb = sandbox({ CLAUDE_CODE_MODEL: 'sonnet', CLAUDE_CODE_EFFORT: 'low' });
  const a = await call(sb, 'start', { ...brief(), dir: sb.work });
  await finished(sb, a.id);
  assert.deepEqual(sb.dump().argv.slice(-4), ['--model', 'sonnet', '--effort', 'low']);
  const b = await call(sb, 'start', { ...brief(), key: 'video-2', dir: sb.work, model: 'haiku', effort: 'max' });
  await finished(sb, b.id);
  assert.deepEqual(sb.dump().argv.slice(-4), ['--model', 'haiku', '--effort', 'max']);
});

test('the session environment is an allowlist: no API key, token, SOOT_* or *_KEY reaches claude', async () => {
  const sb = sandbox({ CLAUDE_CONFIG_DIR: '/tmp/cfg', LANG: 'en_US.UTF-8', TERM: 'xterm' });
  const out = await call(sb, 'start', { ...brief(), dir: sb.work });
  await finished(sb, out.id);
  const names = Object.keys(sb.dump().env);
  const allowed = ['PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'LANG', 'LC_ALL', 'TMPDIR', 'TERM', 'CLAUDE_CONFIG_DIR'];
  assert.deepEqual(names.filter(k => !allowed.includes(k) && !/^(__CF|PWD|SHLVL|_$|OLDPWD)/.test(k)), []);
  assert.ok(!names.some(k => /ANTHROPIC|_KEY|_TOKEN|^SOOT_/.test(k)), names.join());
  assert.equal(sb.dump().env.CLAUDE_CONFIG_DIR, '/tmp/cfg');
  assert.ok(sb.dump().env.HOME && sb.dump().env.PATH);
});

test('the same key while it runs answers the running job; a second session is never started', async () => {
  const sb = sandbox();
  const first = await call(sb, 'start', { ...brief('FAKE:sleep=1500'), dir: sb.work });
  const again = await call(sb, 'start', { ...brief('another brief'), dir: sb.work });
  assert.equal(again.already, true);
  assert.equal(again.id, first.id);
  assert.equal(again.result_path, first.result_path);
  await finished(sb, first.id);
  assert.equal((await call(sb, 'jobs', {})).count, 1);
  // once finished, the key may be used again
  const next = await call(sb, 'start', { ...brief(), dir: sb.work });
  assert.equal(next.started, true); assert.notEqual(next.id, first.id);
  await finished(sb, next.id);
});

test('over CLAUDE_CODE_MAX_RUNNING the answer is busy, not done, so a chain records it; a higher limit lets two run', async () => {
  const sb = sandbox();
  const first = await call(sb, 'start', { ...brief('FAKE:sleep=1500'), dir: sb.work });
  const busy = await call(sb, 'start', { ...brief(), key: 'video-2', dir: sb.work });
  assert.deepEqual([busy.done, busy.started, busy.waiting, busy.key, busy.title, busy.running.map(r => r.key)], [undefined, false, 'busy', 'video-2', 'Make the video', ['video-1']]);
  assert.equal((await call(sb, 'jobs', {})).count, 1);
  await finished(sb, first.id);
  const two = sandbox({ CLAUDE_CODE_MAX_RUNNING: '2' });
  const a = await call(two, 'start', { ...brief('FAKE:sleep=800'), dir: two.work });
  const b = await call(two, 'start', { ...brief('FAKE:sleep=800'), key: 'video-2', dir: two.work });
  assert.ok(a.started && b.started);
  await finished(two, a.id); await finished(two, b.id);
});

test('watch emits the result verbatim once, then done', async () => {
  const sb = sandbox();
  const out = await call(sb, 'start', { ...brief('RESULT: {"file":"out.txt","caption":"hi","n":[1,2]}\nFAKE:sleep=1500'), dir: sb.work });
  assert.deepEqual(await call(sb, 'watch', { emit: 'result' }), { done: true, running: 1 }); // still running
  await finished(sb, out.id);
  assert.deepEqual(await call(sb, 'watch', { key_prefix: 'video-', emit: 'result' }), { file: 'out.txt', caption: 'hi', n: [1, 2] });
  assert.deepEqual(await call(sb, 'watch', { emit: 'result' }), { done: true, running: 0 });
});

test('watch emit job (default) wraps the job and the result; key_prefix filters', async () => {
  const sb = sandbox();
  const out = await call(sb, 'start', { ...brief(), dir: sb.work });
  await finished(sb, out.id);
  assert.deepEqual(await call(sb, 'watch', { key_prefix: 'other-' }), { done: true, running: 0 });
  const w = await call(sb, 'watch', {});
  assert.deepEqual([w.job.id, w.job.state, w.job.cost_usd, w.result], [out.id, 'done', 0.1, { done: true }]);
  assert.equal(w.job.result, undefined);
  assert.deepEqual(await call(sb, 'watch', {}), { done: true, running: 0 });
});

test('watch reports one job per call, oldest first', async () => {
  const sb = sandbox();
  const a = await call(sb, 'start', { ...brief('RESULT: {"which":"a"}'), key: 'a', dir: sb.work }, { now: Date.parse('2026-11-24T01:00:00Z') });
  await finished(sb, a.id);
  const b = await call(sb, 'start', { ...brief('RESULT: {"which":"b"}'), key: 'b', dir: sb.work }, { now: Date.parse('2026-11-24T02:00:00Z') });
  await finished(sb, b.id);
  assert.deepEqual(await call(sb, 'watch', { emit: 'result' }), { which: 'a' });
  assert.deepEqual(await call(sb, 'watch', { emit: 'result' }), { which: 'b' });
  assert.deepEqual(await call(sb, 'watch', { emit: 'result' }), { done: true, running: 0 });
});

test('a failed exit is ok:false, notify:true with the reason and last words', async () => {
  const sb = sandbox();
  const out = await call(sb, 'start', { ...brief('FAKE:fail'), dir: sb.work });
  await finished(sb, out.id);
  const w = await call(sb, 'watch', { emit: 'result' });
  assert.equal(w.ok, false); assert.equal(w.notify, true);
  assert.deepEqual([w.job.id, w.job.key, w.job.state, w.job.last_text], [out.id, 'video-1', 'failed', 'working on it']);
  assert.match(w.job.error, /code 3.*boom/);
  assert.deepEqual(await call(sb, 'watch', {}), { done: true, running: 0 });
  const [j] = (await call(sb, 'jobs', { state: 'failed' })).jobs;
  assert.equal(j.id, out.id);
});

test('no result, a result that is not an object, and ok:false are all failures that notify', async () => {
  const sb = sandbox();
  for (const [mode, rx] of [['nores', /without writing result\.json/], ['bad', /not a JSON object/], ['okfalse', /no footage/]]) {
    const out = await call(sb, 'start', { ...brief(`FAKE:${mode}`), key: mode, dir: sb.work });
    await finished(sb, out.id);
    const w = await call(sb, 'watch', { key_prefix: mode, emit: 'result' });
    assert.equal(w.ok, false, mode); assert.equal(w.notify, true);
    assert.match(w.job.error, rx);
  }
});

test('a session past its timeout is killed with its whole group; watch reports timed_out', async () => {
  const sb = sandbox();
  const out = await call(sb, 'start', { ...brief('FAKE:hang'), dir: sb.work }, { timeoutMs: 700 });
  const pidFile = join(sb.bin, 'grandchild.pid');
  const grandchild = Number(await until(() => existsSync(pidFile) && readFileSync(pidFile, 'utf8')));
  assert.ok(pidAlive(grandchild));
  await finished(sb, out.id);
  const exit = JSON.parse(readFileSync(join(sb.state, 'jobs', out.id, 'exit.json'), 'utf8'));
  assert.equal(exit.timed_out, true);
  await until(() => !pidAlive(grandchild));
  const w = await call(sb, 'watch', {});
  assert.equal(w.notify, true); assert.equal(w.job.state, 'timed_out'); assert.match(w.job.error, /timed out/);
});

test('stop kills the group and records stopped; watch stays quiet about it', async () => {
  const sb = sandbox();
  const out = await call(sb, 'start', { ...brief('FAKE:hang'), dir: sb.work });
  const pidFile = join(sb.bin, 'grandchild.pid');
  const grandchild = Number(await until(() => existsSync(pidFile) && readFileSync(pidFile, 'utf8')));
  const stopped = await call(sb, 'stop', { id: out.id });
  assert.deepEqual([stopped.ok, stopped.state], [true, 'stopped']);
  assert.equal(JSON.parse(readFileSync(join(sb.state, 'jobs', out.id, 'exit.json'), 'utf8')).stopped, true);
  await until(() => !pidAlive(grandchild));
  assert.deepEqual(await call(sb, 'watch', {}), { done: true, running: 0 });
  assert.equal((await call(sb, 'jobs', { state: 'stopped' })).count, 1);
  assert.deepEqual(await call(sb, 'stop', { id: out.id }), { ok: true, already_finished: true, id: out.id, state: 'stopped' });
  await assert.rejects(call(sb, 'stop', { id: 'nope-1' }), { code: 'not_found' });
  // the key is free again
  const again = await call(sb, 'start', { ...brief(), dir: sb.work });
  assert.equal(again.started, true);
  await finished(sb, again.id);
});

test('a runner that vanished is failed (runner_gone): jobs derives it, watch makes it final', async () => {
  const sb = sandbox();
  const id = 'video-9-20261124T010000Z', dir = join(sb.state, 'jobs', id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'job.json'), JSON.stringify({ id, key: 'video-9', title: 'Gone', dir: sb.work, model: 'opus', effort: 'high', timeout_min: 5, timeout_ms: 300000, started_at: new Date().toISOString(), claude_bin: sb.claude }));
  writeFileSync(join(dir, 'runner.pid'), '999999\n');
  const [j] = (await call(sb, 'jobs', {})).jobs;
  assert.equal(j.state, 'failed'); assert.match(j.error, /runner_gone/);
  assert.equal(existsSync(join(dir, 'exit.json')), false); // a read tool writes nothing
  const w = await call(sb, 'watch', {});
  assert.equal(w.ok, undefined); assert.equal(w.notify, true); assert.match(w.job.error, /runner_gone/);
  assert.equal(existsSync(join(dir, 'exit.json')), true);
});

test('watch ends a job past its timeout whose runner is long gone', async () => {
  const sb = sandbox();
  const id = 'old-20261120T010000Z', dir = join(sb.state, 'jobs', id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'job.json'), JSON.stringify({ id, key: 'old', title: 'Old', dir: sb.work, model: 'opus', effort: 'high', timeout_min: 5, timeout_ms: 300000, started_at: '2026-11-20T01:00:00.000Z', claude_bin: sb.claude }));
  const w = await call(sb, 'watch', {});
  assert.equal(w.notify, true); assert.equal(w.job.state, 'failed');
});

test('jobs filters by key and state, newest first, with a long last_text and a large result trimmed', async () => {
  const sb = sandbox({ CLAUDE_CODE_MAX_RUNNING: '3' });
  const a = await call(sb, 'start', { ...brief(), key: 'a', dir: sb.work }, { now: Date.parse('2026-11-24T01:00:00Z') });
  const big = JSON.stringify({ blob: 'x'.repeat(6000) });
  const b = await call(sb, 'start', { ...brief(`RESULT: ${big}`), key: 'b', dir: sb.work }, { now: Date.parse('2026-11-24T02:00:00Z') });
  await finished(sb, a.id); await finished(sb, b.id);
  const all = await call(sb, 'jobs', {});
  assert.deepEqual(all.jobs.map(j => j.key), ['b', 'a']);
  assert.deepEqual((await call(sb, 'jobs', { key: 'a' })).jobs.map(j => j.key), ['a']);
  assert.equal((await call(sb, 'jobs', { state: 'running' })).count, 0);
  assert.equal((await call(sb, 'jobs', { limit: 1 })).count, 1);
  assert.equal(all.jobs[0].result.truncated, true);
  await assert.rejects(call(sb, 'jobs', { state: 'weird' }), { code: 'invalid_request' });
});

test('the entry script reads the context on stdin and prints {error:{code,message}} for a refusal', () => {
  const sb = sandbox({ CLAUDE_CODE_DIRS: undefined });
  const go = (name, input) => {
    const r = spawnSync(process.execPath, [TOOL, name], { input: JSON.stringify({ input }), env: sb.env, encoding: 'utf8' });
    return JSON.parse(r.stdout);
  };
  assert.equal(go('start', { ...brief(), dir: sb.work }).error.code, 'not_configured');
  assert.equal(go('nope', {}).error.code, 'invalid_request');
  assert.deepEqual(go('jobs', {}), { count: 0, jobs: [] });
  assert.deepEqual(go('watch', {}), { done: true, running: 0 });
});

test('watch emit job hands a failure on as {notify, job}, never ok:false, so the next tool records it', async () => {
  const sb = sandbox();
  const out = await call(sb, 'start', { ...brief('FAKE:fail'), dir: sb.work });
  await finished(sb, out.id);
  const w = await call(sb, 'watch', { key_prefix: 'video-', emit: 'job' });
  assert.equal(w.ok, undefined); assert.equal(w.done, undefined); assert.equal(w.notify, true);
  assert.deepEqual([w.job.id, w.job.key, w.job.title, w.job.state, w.job.last_text], [out.id, 'video-1', 'Make the video', 'failed', 'working on it']);
  assert.match(w.job.error, /code 3/);
  assert.equal(w.result, undefined);
  assert.deepEqual(await call(sb, 'watch', { emit: 'job' }), { done: true, running: 0 });
});

test('start and watch delete job folders that ended more than 14 days ago; a running job and a read tool never do', async () => {
  const sb = sandbox();
  const old = await call(sb, 'start', { ...brief(), key: 'old', dir: sb.work });
  await finished(sb, old.id);
  const recent = await call(sb, 'start', { ...brief(), key: 'recent', dir: sb.work });
  await finished(sb, recent.id);
  // A running job (no exit.json, a live runner) has no end to age from: it is kept.
  const live = await call(sb, 'start', { ...brief('FAKE:sleep=1500'), key: 'live', dir: sb.work });
  const jobs = join(sb.state, 'jobs');
  const exitOf = id => join(jobs, id, 'exit.json');
  const ended = JSON.parse(readFileSync(exitOf(old.id), 'utf8'));
  writeFileSync(exitOf(old.id), JSON.stringify({ ...ended, ended_at: new Date(Date.now() - 15 * 86_400_000).toISOString() }));
  // jobs is a read tool: it deletes nothing.
  assert.equal((await call(sb, 'jobs', {})).count, 3);
  assert.ok(existsSync(join(jobs, old.id)));
  assert.deepEqual(await call(sb, 'watch', { key_prefix: 'none-' }), { done: true, running: 0 });
  assert.equal(existsSync(join(jobs, old.id)), false, 'an expired job is deleted');
  assert.equal(existsSync(exitOf(live.id)), false, 'the running job was not ended');
  assert.ok(existsSync(join(jobs, recent.id)), 'a job that ended today is kept');
  assert.ok(existsSync(join(jobs, live.id)), 'a running job is kept');
  await finished(sb, live.id);
});

// ---------- the runtime's background-job API (POST/PATCH /v1/runtime/jobs) ----------
const TOKEN = 'rt-good-token';
/** A fake runtime: bearer-checked, registration idempotent on key, a second end is 409 job_ended. */
async function fakeRuntime({ status } = {}) {
  const calls = [], jobs = new Map();
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', c => { raw += c; });
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : {};
      const send = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
      calls.push({ method: req.method, path: req.url, body, auth: req.headers.authorization });
      if (status) return send(status, status === 403 ? { code: 'scope_denied', error: 'no' } : { error: 'nope' });
      if (req.headers.authorization !== `Bearer ${TOKEN}`) return send(403, { code: 'scope_denied', error: 'no' });
      if (req.method === 'POST' && req.url === '/v1/runtime/jobs') {
        const had = jobs.get(body.key);
        if (had) return send(200, { job: had });
        const job = { id: `bj_${jobs.size + 1}`, key: body.key, conversation_id: 'c-1', state: body.state, ended: false };
        jobs.set(body.key, job);
        return send(201, { job });
      }
      const m = /^\/v1\/runtime\/jobs\/([^/]+)$/.exec(req.url);
      const job = m && [...jobs.values()].find(j => j.id === m[1]);
      if (req.method !== 'PATCH' || !job) return send(404, { code: 'not_found', error: 'no such background job' });
      if (job.ended) return send(409, { code: 'job_ended', error: 'the job already ended' });
      if (['done', 'failed', 'timed_out', 'stopped'].includes(body.state)) job.ended = true;
      return send(200, { job });
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  after(() => server.close());
  return { url, calls, jobs, patches: () => calls.filter(c => c.method === 'PATCH'), posts: () => calls.filter(c => c.method === 'POST') };
}
const wired = (sb, rt) => { sb.env.SOOT_RUNTIME_URL = rt.url; sb.env.SOOT_RUNTIME_TOKEN = TOKEN; return sb; };
const jobJson = (sb, id) => JSON.parse(readFileSync(join(sb.state, 'jobs', id, 'job.json'), 'utf8'));

test('runtime: start registers the job after the spawn and keeps the runtime job in job.json and the answer', async () => {
  const rt = await fakeRuntime();
  const sb = wired(sandbox(), rt);
  const out = await call(sb, 'start', { ...brief(), dir: sb.work }, { timeoutMs: 600000 });
  assert.equal(out.started, true);
  assert.deepEqual(out.runtime_job, { id: 'bj_1', conversation_id: 'c-1' });
  assert.equal(out.runtime_job_error, undefined);
  assert.deepEqual(jobJson(sb, out.id).runtime_job, out.runtime_job);
  const [post] = rt.posts();
  assert.equal(post.auth, `Bearer ${TOKEN}`);
  assert.deepEqual(post.body, { key: out.id, title: 'Make the video', timeout_s: 600, state: 'running', started_at: jobJson(sb, out.id).started_at });
  await finished(sb, out.id);
  // the token is the tool's: never on disk in the job folder, never in the session's environment
  const { readdirSync } = await import('node:fs');
  for (const f of readdirSync(join(sb.state, 'jobs', out.id))) assert.ok(!readFileSync(join(sb.state, 'jobs', out.id, f), 'utf8').includes(TOKEN), f);
  assert.ok(!Object.keys(sb.dump().env).some(k => k.startsWith('SOOT_')));
});

test('runtime: a job already registered is adopted, not duplicated; a job the runtime never saw is registered by watch', async () => {
  const down = sandbox({ SOOT_RUNTIME_URL: 'http://127.0.0.1:1', SOOT_RUNTIME_TOKEN: TOKEN });
  const out = await call(down, 'start', { ...brief('FAKE:sleep=1200'), dir: down.work });
  assert.equal(out.started, true, 'a runtime that is down never fails the start');
  assert.equal(out.runtime_job_error, 'unreachable');
  assert.equal(jobJson(down, out.id).runtime_job, undefined);
  const rt = await fakeRuntime();
  wired(down, rt);
  assert.deepEqual(await call(down, 'watch', {}), { done: true, running: 1 });
  assert.deepEqual(jobJson(down, out.id).runtime_job, { id: 'bj_1', conversation_id: 'c-1' });
  // the same job registered again (a lost job.json, a second host call) is the same runtime job
  const j = jobJson(down, out.id); delete j.runtime_job;
  writeFileSync(join(down.state, 'jobs', out.id, 'job.json'), JSON.stringify(j));
  await call(down, 'watch', {});
  assert.deepEqual(jobJson(down, out.id).runtime_job, { id: 'bj_1', conversation_id: 'c-1' });
  assert.equal(rt.jobs.size, 1);
  await finished(down, out.id);
});

test('runtime: progress is one line of the last words, at most 200 characters, sent only when it changed', async () => {
  const rt = await fakeRuntime();
  const sb = wired(sandbox(), rt);
  const out = await call(sb, 'start', { ...brief('FAKE:hang'), dir: sb.work });
  const log = join(sb.state, 'jobs', out.id, 'log.jsonl');
  await until(() => existsSync(log) && readFileSync(log, 'utf8').includes('still going'));
  await call(sb, 'watch', {});
  assert.deepEqual(rt.patches().map(p => p.body), [{ progress: 'still going' }]);
  await call(sb, 'watch', {});
  assert.equal(rt.patches().length, 1, 'unchanged words are not sent again');
  const long = `Rendering the scenes now.\n\n${'word '.repeat(80)}`;
  appendFileSync(log, JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: long }] } }) + '\n');
  await call(sb, 'watch', {});
  const sent = rt.patches().at(-1).body.progress;
  assert.equal(rt.patches().length, 2);
  assert.ok([...sent].length <= 200 && !/\n/.test(sent) && sent.startsWith('Rendering the scenes now. word'), sent);
  await call(sb, 'watch', {});
  assert.equal(rt.patches().length, 2);
  // stop ends the runtime job at once, as stopped, and watch has nothing more to say
  await call(sb, 'stop', { id: out.id });
  assert.deepEqual(rt.patches().at(-1).body, { state: 'stopped', reason: 'stopped' });
  await call(sb, 'watch', {});
  assert.equal(rt.patches().length, 3);
});

test('runtime: a finished job ends once, with its reason, however many times watch fires', async () => {
  const rt = await fakeRuntime();
  const sb = wired(sandbox(), rt);
  const out = await call(sb, 'start', { ...brief('RESULT: {"file":"a.mp4"}'), dir: sb.work });
  await finished(sb, out.id);
  const w = await call(sb, 'watch', { emit: 'result' });
  assert.deepEqual(w, { file: 'a.mp4' });
  assert.deepEqual(rt.patches().map(p => p.body), [{ state: 'done', result_ref: `jobs/${out.id}/result.json` }]);
  assert.ok(existsSync(join(sb.state, 'jobs', out.id, 'runtime-end.json')));
  await call(sb, 'watch', {}); await call(sb, 'watch', {});
  await Promise.all([call(sb, 'watch', {}), call(sb, 'watch', {})]);
  assert.equal(rt.patches().length, 1);
  assert.equal(rt.posts().length, 1);
  // a marker lost, the runtime still refuses a second end: it counts as ended
  rmSync(join(sb.state, 'jobs', out.id, 'runtime-end.json'));
  await call(sb, 'watch', {});
  assert.equal(rt.patches().length, 2);
  assert.equal(JSON.parse(readFileSync(join(sb.state, 'jobs', out.id, 'runtime-end.json'), 'utf8')).already, true);
});

test('runtime: every way a job fails ends with its own reason and the one-line detail', async () => {
  const rt = await fakeRuntime();
  const sb = wired(sandbox(), rt);
  const reasons = {};
  for (const [mode, reason] of [['fail', 'exit_nonzero'], ['nores', 'no_result'], ['bad', 'result_invalid'], ['okfalse', 'reported_failure']]) {
    const out = await call(sb, 'start', { ...brief(`FAKE:${mode}`), key: mode, dir: sb.work });
    await finished(sb, out.id);
    await call(sb, 'watch', { key_prefix: mode });
    const end = rt.patches().at(-1).body;
    assert.deepEqual([end.state, end.reason], ['failed', reason], mode);
    assert.ok(end.detail && end.detail.length <= 300 && !/\n/.test(end.detail), mode);
    reasons[mode] = end.detail;
  }
  assert.match(reasons.fail, /exited with code 3: boom/);
  assert.equal(reasons.okfalse, 'no footage');
  const slow = await call(sb, 'start', { ...brief('FAKE:hang'), key: 'slow', dir: sb.work }, { timeoutMs: 600 });
  await finished(sb, slow.id);
  await call(sb, 'watch', { key_prefix: 'slow' });
  assert.deepEqual([rt.patches().at(-1).body.state, rt.patches().at(-1).body.reason], ['timed_out', 'timed_out']);
  // The state says why; a sentence in the plugin's words would only repeat it.
  assert.equal(rt.patches().at(-1).body.detail, undefined);
});

test('runtime: a runner that vanished ends as runner_gone', async () => {
  const rt = await fakeRuntime();
  const sb = wired(sandbox(), rt);
  const out = await call(sb, 'start', { ...brief('FAKE:hang'), dir: sb.work });
  const dir = join(sb.state, 'jobs', out.id);
  await until(() => existsSync(join(dir, 'child.pid')));
  writeFileSync(join(dir, 'runner.pid'), '999999\n');
  await call(sb, 'watch', {});
  assert.deepEqual(rt.patches().at(-1).body.reason, 'runner_gone');
});

test('runtime: a runtime without the jobs API, or without the grant, never fails or changes the job', async () => {
  const none = sandbox(); // no URL: nothing to report to, so the answer has no runtime fields at all
  const a = await call(none, 'start', { ...brief(), dir: none.work });
  assert.equal(a.started, true); assert.equal('runtime_job_error' in a || 'runtime_job' in a, false);
  await finished(none, a.id);
  assert.deepEqual(await call(none, 'watch', { emit: 'result' }), { done: true });
  for (const [status, code] of [[404, 'not_supported'], [403, 'scope_denied'], [500, 'http_500']]) {
    const rt = await fakeRuntime({ status });
    const sb = wired(sandbox(), rt);
    const out = await call(sb, 'start', { ...brief('RESULT: {"ok":true}'), dir: sb.work });
    assert.equal(out.started, true); assert.equal(out.runtime_job_error, code);
    await finished(sb, out.id);
    assert.deepEqual(await call(sb, 'watch', { emit: 'result' }), { ok: true }, 'the job still reports');
    assert.equal(existsSync(join(sb.state, 'jobs', out.id, 'runtime-end.json')), false, 'an end the runtime did not take is tried again');
  }
  // a hanging runtime costs one short wait, not the start
  const hung = createServer(() => {});
  await new Promise(r => hung.listen(0, '127.0.0.1', r)); after(() => hung.closeAllConnections?.() ?? hung.close());
  const sb = sandbox({ SOOT_RUNTIME_URL: `http://127.0.0.1:${hung.address().port}`, SOOT_RUNTIME_TOKEN: TOKEN });
  const t0 = Date.now();
  const out = await call(sb, 'start', { ...brief(), dir: sb.work });
  assert.equal(out.started, true); assert.equal(out.runtime_job_error, 'timeout');
  assert.ok(Date.now() - t0 < 6000);
  await finished(sb, out.id);
});

test('runtime: an end the runtime could not take is reported by a later watch once it is back', async () => {
  const sb = sandbox({ SOOT_RUNTIME_URL: 'http://127.0.0.1:1', SOOT_RUNTIME_TOKEN: TOKEN });
  const out = await call(sb, 'start', { ...brief('RESULT: {"n":1}'), dir: sb.work });
  await finished(sb, out.id);
  assert.deepEqual(await call(sb, 'watch', { emit: 'result' }), { n: 1 });
  const rt = await fakeRuntime();
  wired(sb, rt);
  assert.deepEqual(await call(sb, 'watch', {}), { done: true, running: 0 });
  assert.deepEqual(rt.patches().map(p => p.body.state), ['done']);
  assert.deepEqual(await call(sb, 'watch', {}), { done: true, running: 0 });
  assert.equal(rt.patches().length, 1);
});
