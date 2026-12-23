import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { remediate } from '../tools/remediate.mjs';

const plugin = JSON.parse(readFileSync(new URL('../soot-plugin.json', import.meta.url), 'utf8'));
const ENV = { SERVER_CARE_REMEDIATE: JSON.stringify({ url: 'https://ops.example/remediate', key: 'k' }) };
const input = { service: 'api', action: 'restart', reason: 'readiness failed three times' };

test('the plugin declares alert_triaged and a remediation that waits for an operator', () => {
  assert.deepEqual(plugin.outcomes.map(o => o.id), ['alert_triaged']);
  const tool = plugin.tools.find(t => t.name === 'remediate');
  assert.equal(tool.run.approval, 'operator');
  assert.equal(tool.run.preflight, true);
  // write, not repair: a repair operation needs preauthorized + verify_target from
  // the host, so a Forge-installed plugin selecting it fails soot check. The
  // operator approval already holds every call.
  assert.equal(tool.run.mode, 'write');
});

test('preflight describes the call and sends nothing; the approved call posts once', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return new Response(JSON.stringify({ result: 'ok' })); };
  assert.deepEqual(await remediate({ hook: 'tool.preflight', input }, ENV, fetchImpl), { preview: 'restart api: readiness failed three times' });
  assert.equal(calls, 0);
  const out = await remediate({ hook: 'tool.call', input }, ENV, fetchImpl);
  assert.equal(out.done, true);
  assert.equal(calls, 1);
});

test('bad input, a non-HTTPS target and a failing endpoint are refused', async () => {
  for (const bad of [{ ...input, service: 'a b' }, { ...input, action: 'rm -rf' }, { ...input, reason: '' }]) {
    await assert.rejects(remediate({ hook: 'tool.call', input: bad }, ENV, async () => new Response('{}')));
  }
  await assert.rejects(remediate({ hook: 'tool.call', input }, { SERVER_CARE_REMEDIATE: '{"url":"http://ops.example"}' }, async () => new Response('{}')));
  await assert.rejects(remediate({ hook: 'tool.call', input }, ENV, async () => new Response('{}', { status: 500 })));
});
