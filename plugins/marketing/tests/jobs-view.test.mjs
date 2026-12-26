// Hôm nay's jobs: the Claude Code ledger read together with the runtime's job (jobs.read). A runtime that cannot be asked
// leaves the ledger row and says `partial`. Neutral fixtures only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world, T0, MIN, DAY } from './desk-world.mjs';
import { RUNTIME, TOKEN, runtimeEnv } from './fake-runtime.mjs';
import { jobBlockers } from '../tools/lib/jobs-view.mjs';
import plugin from '../soot-plugin.json' with { type: 'json' };

/** A runtime with a jobs API: jobs is {id: job view}; `down` makes every call fail like a closed port. */
function jobsRuntime(jobs, { down = false, scope = true } = {}) {
  const rt = { calls: [], jobs };
  rt.fetch = async (url, init = {}) => {
    const u = new URL(url);
    rt.calls.push(`${init.method ?? 'GET'} ${u.pathname}`);
    if (down) throw new Error('connect ECONNREFUSED');
    const answer = (status, body) => ({ ok: status < 300, status, json: async () => body });
    if (init.headers?.authorization !== `Bearer ${TOKEN}`) return answer(401, { code: 'runtime_token_invalid' });
    if (!scope) return answer(403, { code: 'runtime_scope_forbidden' });
    const id = decodeURIComponent(/^\/v1\/runtime\/jobs\/(.+)$/.exec(u.pathname)?.[1] ?? '');
    return rt.jobs[id] ? answer(200, { job: rt.jobs[id] }) : answer(404, { code: 'job_not_found' });
  };
  return rt;
}
const view = (w, rt, input = {}) => { w.fetch = rt.fetch; w.env = { ...w.env, ...runtimeEnv() }; return w.view({ view: 'today', ...input }); };
/** claude-code_start's answer, handed to video_job. */
const started = (w, key, id, extra = {}) => w.call('video_job', { started: true, id, key, title: `Demo ${key}`, log: `/logs/${id}.log`, runtime_job: { id: `rj-${id}`, conversation_id: `conv-${id}` }, ...extra });
const runtimeJob = (id, over = {}) => ({ id: `rj-${id}`, key: id, title: 'Demo', plugin: 'claude-code', soot: 'acme-video', conversation_id: `conv-${id}`, state: 'running', timeout_s: 3600, steps: [], started_at: new Date(T0 - 12 * MIN).toISOString(), updated_at: new Date(T0).toISOString(), ...over });

test('video_job keeps the runtime job start answered (and why there is none)', async () => {
  const w = await world({ hub: false });
  await started(w, 'video-acme-one', 'cc-1');
  await w.call('video_job', { started: true, id: 'cc-2', key: 'video-acme-two', title: 'Two', runtime_job_error: 'not_supported' });
  const [two, one] = w.store.data.settings.find(s => s.key === 'video_jobs').value.jobs;
  assert.deepEqual(one.runtime_job, { id: 'rj-cc-1', conversation_id: 'conv-cc-1' });
  assert.equal(two.runtime_job, undefined);
  assert.equal(two.runtime_job_error, 'not_supported');
  // A repeat start (already running) with no runtime_job keeps the first answer.
  await w.call('video_job', { already: true, id: 'cc-1', key: 'video-acme-one', title: 'One' });
  assert.deepEqual(w.store.data.settings.find(s => s.key === 'video_jobs').value.jobs.find(j => j.id === 'cc-1').runtime_job.id, 'rj-cc-1');
  const props = plugin.tools.find(t => t.name === 'video_job').parameters.properties;
  assert.ok(props.runtime_job && props.runtime_job_error, 'the schema takes start\'s two fields');
  assert.ok(plugin.needs.runtime.includes('jobs.read'));
});

test('Hôm nay puts the jobs first: a running job shows its chat, newest step and minutes from the runtime', async () => {
  const w = await world({ hub: false });
  await started(w, 'video-acme-one', 'cc-1');
  const rt = jobsRuntime({ 'rj-cc-1': runtimeJob('cc-1', { steps: [{ text: 'Reading the source', at: 'x' }, { text: 'Writing the script', at: 'y' }] }) });
  const v = await view(w, rt);
  assert.deepEqual(Object.keys(v).slice(0, 5), ['view', 'now', 'day', 'jobs', 'blockers'], 'jobs right after the day');
  assert.deepEqual(rt.calls, [`GET /v1/runtime/jobs/rj-cc-1`]);
  const [row] = v.jobs.rows;
  assert.deepEqual([row.state, row.runtime_state, row.conversation_id, row.step, row.source], ['running', 'running', 'conv-cc-1', 'Writing the script', 'runtime']);
  assert.equal(row.minutes, 12);
  assert.equal(v.jobs.partial, false);
  assert.equal(v.partial, undefined);
  assert.doesNotMatch(JSON.stringify(v), new RegExp(TOKEN), 'the token never reaches an answer');
});

test('a job whose end was lost leaves the desk after three days, with nothing written since', async () => {
  const w = await world({ hub: false });
  await started(w, 'video-acme-one', 'cc-1');
  w.now += 4 * 86_400_000;
  const v = await view(w, jobsRuntime({}));
  assert.equal(v.jobs, null);
});

test('a job the runtime calls stale says how long it has been quiet; a live one does not', async () => {
  const w = await world({ hub: false });
  await started(w, 'video-acme-one', 'cc-1');
  const rt = jobsRuntime({ 'rj-cc-1': runtimeJob('cc-1', { state: 'stale', updated_at: new Date(T0 - 52 * MIN).toISOString() }) });
  const [row] = (await view(w, rt)).jobs.rows;
  assert.deepEqual([row.state, row.runtime_state, row.quiet_minutes], ['running', 'stale', 52]);
  rt.jobs['rj-cc-1'] = runtimeJob('cc-1');
  assert.equal((await view(w, rt)).jobs.rows[0].quiet_minutes, undefined);
});

test('a failed job is a blocker at the head of the list, with the chat that holds the reason; a done one is not', async () => {
  const w = await world({ hub: false });
  await started(w, 'video-acme-one', 'cc-1');
  await started(w, 'video-acme-two', 'cc-2');
  const ended = new Date(T0 - 5 * MIN).toISOString();
  const rt = jobsRuntime({ 'rj-cc-1': runtimeJob('cc-1', { state: 'failed', reason: 'exit_nonzero', detail: 'mvf stopped on a FAIL', ended_at: ended }), 'rj-cc-2': runtimeJob('cc-2', { state: 'done', ended_at: ended }) });
  const v = await view(w, rt);
  const byKey = Object.fromEntries(v.jobs.rows.map(r => [r.key, r]));
  assert.deepEqual([byKey['video-acme-one'].state, byKey['video-acme-two'].state], ['failed', 'done']);
  const [first] = v.blockers;
  assert.deepEqual([first.id, first.kind, first.tone, first.do.conversation_id], ['job_failed:video-acme-one', 'job_failed', 'err', 'conv-cc-1']);
  assert.deepEqual(first.meta_args, { reason: 'exit_nonzero', error: 'mvf stopped on a FAIL' });
  assert.equal(v.blockers.filter(b => b.kind === 'job_failed').length, 1);
  // Two days on, a failure no longer blocks.
  assert.deepEqual(jobBlockers(v.jobs, T0 + 3 * DAY), []);
});

test('non-happy: the runtime is unreachable, has no grant or refuses the scope: the ledger row stays and the answer is partial', async () => {
  for (const [name, rt, env, why] of [
    ['unreachable', jobsRuntime({}, { down: true }), runtimeEnv(), 'unreachable'],
    ['scope refused', jobsRuntime({}, { scope: false }), runtimeEnv(), 'no_grant'],
    ['no token at all', jobsRuntime({}), {}, 'no_grant'],
    ['job unknown to the runtime', jobsRuntime({}), runtimeEnv(), 'job_not_found'],
  ]) {
    const w = await world({ hub: false });
    await started(w, 'video-acme-one', 'cc-1');
    w.fetch = rt.fetch;
    w.env = { ...w.env, ...env };
    const v = await w.view({ view: 'today' });
    assert.equal(v.partial, true, name);
    assert.equal(v.jobs.partial, true, name);
    assert.equal(v.jobs.why, why, name);
    const [row] = v.jobs.rows;
    assert.deepEqual([row.key, row.state, row.source, row.step, row.conversation_id], ['video-acme-one', 'running', 'ledger', null, 'conv-cc-1'], `${name}: the ledger's own row`);
    assert.ok(v.blockers && v.timeline, `${name}: the rest of Hôm nay still answers`);
  }
});

test('no jobs: jobs is null and nothing is asked of the runtime; a job with no runtime record is read from the ledger alone', async () => {
  const w = await world({ hub: false });
  const rt = jobsRuntime({});
  const quiet = await view(w, rt);
  assert.equal(quiet.jobs, null);
  assert.equal(quiet.partial, undefined);
  assert.deepEqual(rt.calls, []);
  await w.call('video_job', { started: true, id: 'cc-9', key: 'video-acme-nine', title: 'Nine', runtime_job_error: 'no_grant' });
  const v = await view(w, rt);
  assert.deepEqual(rt.calls, [], 'a job the runtime never heard of is not asked about');
  assert.deepEqual([v.jobs.rows[0].source, v.jobs.partial], ['ledger', false]);
  assert.equal(RUNTIME.startsWith('http://127.0.0.1'), true);
});

test('a job the ledger recorded as failed (the import saw it end) is a blocker even with the runtime down', async () => {
  const w = await world({ hub: false });
  await started(w, 'video-acme-three', 'cc-3');
  const out = await w.call('video_import', { job: { id: 'cc-3', key: 'video-acme-three', state: 'failed', error: 'claude exited 1' } });
  assert.equal(out.ok, false);
  const v = await view(w, jobsRuntime({}, { down: true }));
  assert.equal(v.partial, true);
  const [b] = v.blockers;
  assert.deepEqual([b.kind, b.do.conversation_id, b.meta_args.error], ['job_failed', 'conv-cc-3', 'claude exited 1']);
});

test('Nội dung lays the runtime over a running ledger row, so a quiet job reads the same as on Hôm nay; a failed read keeps the row', async () => {
  const w = await world({ hub: false });
  await started(w, 'video-acme-quiet', 'cc-q');
  const rt = jobsRuntime({ 'rj-cc-q': runtimeJob('cc-q', { state: 'stale', updated_at: new Date(T0 - 52 * MIN).toISOString() }) });
  const content = await view(w, rt, { view: 'content' });
  const row = content.claude_code.rows.find(r => r.key === 'video-acme-quiet');
  assert.equal(row.runtime_state, 'stale');
  assert.equal(row.quiet_minutes, 52);
  assert.equal(row.conversation_id, 'conv-cc-q');
  const today = await view(w, rt);
  assert.equal(today.jobs.rows.find(r => r.key === 'video-acme-quiet').quiet_minutes, row.quiet_minutes);
  const down = await view(w, jobsRuntime({}, { down: true }), { view: 'content' });
  const kept = down.claude_code.rows.find(r => r.key === 'video-acme-quiet');
  assert.equal(kept.state, 'running');
  assert.equal(kept.runtime_state, undefined);
});
