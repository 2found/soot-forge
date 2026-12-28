// health probe (tools/probe) against a local server: argv and HEALTH_TARGETS,
// statuses and unreachable are observations, bad config fails before any
// request, bodies and redirect targets never reach the output.
// tests/ is not shipped in the plugin archive.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const bin = new URL('../tools/probe', import.meta.url).pathname;
const plugin = JSON.parse(readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8'));
let server, base, hits = 0, blips = 0, slows = 0;

before(async () => {
  server = createServer((req, res) => {
    hits++;
    if (req.url === '/down') return res.writeHead(503).end('secret-body');
    if (req.url === '/blip') return res.writeHead(blips++ ? 200 : 503).end('secret-body');
    if (req.url === '/slow') return slows++, setTimeout(() => res.writeHead(200).end('secret-body'), 4000);
    if (req.url === '/forbidden') return res.writeHead(403).end('secret-body');
    if (req.url === '/moved') return res.writeHead(302, { location: 'https://elsewhere.example/x' }).end();
    res.writeHead(200).end('secret-body');
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

function run(args, env = {}) {
  return new Promise(resolve => {
    const child = spawn(bin, args, { env: { PATH: process.env.PATH, HEALTH_RETRY_SECONDS: '1', ...env } });
    let stdout = '', stderr = '';
    child.stdout.on('data', d => stdout += d); child.stderr.on('data', d => stderr += d);
    child.on('close', code => resolve({ code, stdout, stderr }));
  });
}

test('the manifest runs the sh probe as a read tool and asks for HEALTH_TARGETS', () => {
  const tool = plugin.tools.find(t => t.name === 'probe');
  assert.equal(tool.run.program, 'tools/probe');
  assert.equal(tool.run.mode, 'read');
  assert.deepEqual(plugin.needs.env, ['HEALTH_TARGETS']);
});

test('one argv URL reports status and latency, never the body', async () => {
  const out = await run([`${base}/ok`]);
  assert.equal(out.code, 0);
  assert.match(out.stdout, /^endpoint status=200 latency_ms=\d+\n$/);
  assert.doesNotMatch(out.stdout, /secret-body/);
});

test('HEALTH_TARGETS probes every named target; 5xx, redirects and unreachable are observations', async () => {
  const targets = `up=${base}/ok,down=${base}/down moved=${base}/moved gone=http://127.0.0.1:1/`;
  const out = await run(['http://127.0.0.1:9/ignored'], { HEALTH_TARGETS: targets });
  assert.equal(out.code, 0, out.stderr);
  const lines = out.stdout.trim().split('\n');
  assert.equal(lines.length, 4);
  assert.match(lines[0], /^up status=200 /);
  assert.match(lines[1], /^down status=503 /);
  assert.match(lines[2], /^moved status=302 /);
  assert.match(lines[3], /^gone unreachable/);
  assert.doesNotMatch(out.stdout, /elsewhere|secret-body/);
});

test('bad config fails before any request is sent', async () => {
  const bad = [
    `ok=${base}/ok bad=ftp://example.com/`,
    `ok=${base}/ok noequals`,
    `ok=${base}/ok b@d=${base}/ok`,
    `ok=${base}/ok creds=http://user:pw@127.0.0.1/`,
    `ok=${base}/ok frag=${base}/ok#x`,
    Array.from({ length: 17 }, (_, i) => `t${i}=${base}/ok`).join(' '),
  ];
  for (const HEALTH_TARGETS of bad) {
    hits = 0;
    const out = await run([], { HEALTH_TARGETS });
    assert.equal(out.code, 1, HEALTH_TARGETS);
    assert.equal(out.stdout, '');
    assert.equal(hits, 0, `no request for ${HEALTH_TARGETS}`);
  }
  for (const args of [[], ['not-a-url'], [`${base}/a`, `${base}/b`]]) {
    const out = await run(args);
    assert.equal(out.code, 1, args.join(' '));
  }
});

test('glob characters in a target are not expanded', async () => {
  const out = await run([], { HEALTH_TARGETS: `star=${base}/*` });
  assert.equal(out.code, 0, out.stderr);
  assert.match(out.stdout, /^star status=200 /);
});

// --json (the `check` tool): one object; notify/wake only when a target is unreachable or answers 5xx.
test('the check tool runs the same probe with --json as a read tool; the probe tool keeps its plain lines', () => {
  const check = plugin.tools.find(t => t.name === 'check'), probe = plugin.tools.find(t => t.name === 'probe');
  assert.deepEqual(check.run.args.slice(0, 1), ['--json']);
  assert.equal(check.run.program, 'tools/probe');
  assert.equal(check.run.mode, 'read');
  assert.deepEqual(probe.run.args, ['http://127.0.0.1:7788/healthz'], 'existing users get the plain output unchanged');
});

test('--json: all healthy is quiet (notify and wake false)', async () => {
  const out = await run(['--json', 'http://127.0.0.1:9/ignored'], { HEALTH_TARGETS: `web=${base}/ok moved=${base}/moved` });
  assert.equal(out.code, 0, out.stderr);
  const r = JSON.parse(out.stdout);
  assert.deepEqual({ healthy: r.healthy, down: r.down, notify: r.notify, wake: r.wake, summary: r.summary }, { healthy: true, down: false, notify: false, wake: false, summary: 'all ok' });
  assert.deepEqual(r.targets.map(t => [t.name, t.status, t.healthy]), [['web', 200, true], ['moved', 302, true]]);
  assert.ok(r.targets.every(t => Number.isInteger(t.latency_ms)));
  assert.doesNotMatch(out.stdout, /secret-body|elsewhere/);
});

test('--json: unreachable or 5xx notifies and wakes; the summary names them', async () => {
  const out = await run(['--json'], { HEALTH_TARGETS: `up=${base}/ok down=${base}/down gone=http://127.0.0.1:1/` });
  assert.equal(out.code, 0, out.stderr);
  const r = JSON.parse(out.stdout);
  assert.equal(r.healthy, false);
  assert.equal(r.notify, true);
  assert.equal(r.wake, true);
  assert.deepEqual(r.targets.find(t => t.name === 'gone'), { name: 'gone', status: null, latency_ms: null, healthy: false });
  assert.equal(r.targets.find(t => t.name === 'down').status, 503);
  assert.equal(r.summary, 'down: down status=503; gone unreachable');
});

test('--json: a 4xx is not healthy but does not wake (the service is up; the config is wrong)', async () => {
  const out = await run(['--json'], { HEALTH_TARGETS: `up=${base}/ok auth=${base}/forbidden` });
  const r = JSON.parse(out.stdout);
  assert.deepEqual([r.healthy, r.notify, r.wake], [false, false, false]);
  assert.equal(r.targets.find(t => t.name === 'auth').healthy, false);
  assert.match(r.summary, /^up, not healthy: auth status=403$/);
});

test('--json: one argv URL, and bad config still fails before any request', async () => {
  const one = JSON.parse((await run(['--json', `${base}/ok`])).stdout);
  assert.deepEqual(one.targets.map(t => [t.name, t.status]), [['endpoint', 200]]);
  hits = 0;
  const bad = await run(['--json'], { HEALTH_TARGETS: `ok=${base}/ok bad=ftp://example.com/` });
  assert.equal(bad.code, 1);
  assert.equal(bad.stdout, '');
  assert.equal(hits, 0);
  assert.equal((await run(['--json'])).code, 1, 'no URL and no HEALTH_TARGETS');
});

test('--json: a target that fails once and then answers is healthy and wakes nobody', async () => {
  blips = 0;
  const out = await run(['--json'], { HEALTH_TARGETS: `blip=${base}/blip` });
  const r = JSON.parse(out.stdout);
  assert.deepEqual([r.healthy, r.notify, r.targets[0].status, blips], [true, false, 200, 2]);
});

test('--json: a target that is only slow answers the longer second try and wakes nobody', async () => {
  slows = 0;
  const r = JSON.parse((await run(['--json'], { HEALTH_TARGETS: `slow=${base}/slow` })).stdout);
  assert.deepEqual([r.healthy, r.notify, r.targets[0].status, slows], [true, false, 200, 2]);
  assert.ok(r.targets[0].latency_ms >= 3900);
});
