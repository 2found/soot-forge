// The plugin sends a video's brief to the factory itself and follows it, with no model: whose words a brief carries (guest),
// one request_id for one try, every state of the work on the desk, and what happens without the grants. The fake runtime keeps
// the runtime's own rules (contract plugin-tasks): a request_id sent again answers the work it names, whatever became of
// it, and only work sent with guest:false opens its files. Neutral fixtures only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { run } from '../tools/marketing.mjs';
import { videoSources, guestOf } from '../tools/lib/brief-sources.mjs';
import { standingOf, sendTask } from '../tools/lib/factory-task.mjs';
import { eq } from '../tools/lib/store.mjs';
import { fakeStore } from './fake-store.mjs';
import { TOKEN, runtimeEnv } from './fake-runtime.mjs';
import plugin from '../soot-plugin.json' with { type: 'json' };

const T0 = Date.parse('2026-12-30T03:00:00Z');
const MIN = 60_000, H = 60 * MIN, DAY = 24 * H;
const put = (root, rel, data) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data)); };

/** The runtime's /v1/runtime/tasks. `fault(method, body)` may answer {throw} (before or `after` the work is made) or {status, code}. */
function tasksRuntime({ scopes = ['tasks.send', 'tasks.read'], teams = ['team:factory'] } = {}) {
  const rt = { scopes, teams, works: [], posts: [], reads: 0, fault: null };
  const answer = (status, body) => ({ ok: status < 300, status, json: async () => body });
  const view = ({ title, detail, guest, ...w }) => w;
  rt.fetch = async (url, init = {}) => {
    const u = new URL(url), method = init.method ?? 'GET';
    assert.equal(init.headers.authorization, `Bearer ${TOKEN}`);
    const body = init.body ? JSON.parse(init.body) : null;
    const f = rt.fault?.(method, body);
    if (f?.throw && !f.after) throw new Error('connect ECONNREFUSED');
    if (f?.status) return answer(f.status, { code: f.code });
    if (!rt.scopes.includes(method === 'POST' ? 'tasks.send' : 'tasks.read')) return answer(403, { code: 'runtime_scope_forbidden' });
    if (method === 'POST') {
      rt.posts.push(body);
      const known = rt.works.find(w => w.request_id === body.request_id);
      if (known) return known.to === body.to && known.title === body.title && known.detail === body.detail ? answer(200, { task: view(known), duplicate: true }) : answer(409, { code: 'mail_conflict' });
      if (!rt.teams.includes(body.to)) return answer(404, { code: 'mail_unknown_target' });
      const w = { id: `task-${rt.works.length + 1}`, request_id: body.request_id, to: body.to, title: body.title, detail: body.detail, guest: body.guest, updated_at: new Date(T0).toISOString(), state: 'doing', reason: 'mail_queued', files: [] };
      rt.works.push(w);
      if (f?.throw) throw new Error('socket hang up');
      return answer(201, { task: view(w), duplicate: false });
    }
    rt.reads++;
    const w = rt.works.find(x => x.id === decodeURIComponent(u.pathname.split('/').pop()));
    return w ? answer(200, { task: view(w) }) : answer(404, { code: 'not_found' });
  };
  rt.set = (i, over) => Object.assign(rt.works[i], { held: undefined, question: undefined, reply: undefined, progress: undefined, ...over });
  /** What `storage` pull does for the Soot: only work nobody outside began, or was not said to have, opens its files. */
  rt.pull = (i) => { if (rt.works[i].guest !== false) throw new Error('not a result of work this team sent'); };
  return rt;
}

async function setup(t, { articles = 1, accounts = ['acme'], title = 'Demo story', env = runtimeEnv(), ...o } = {}) {
  const data = realpathSync(mkdtempSync(join(tmpdir(), 'factory-send-')));
  t.after(() => rmSync(data, { recursive: true, force: true }));
  const w = { now: T0, root: join(data, 'MARKETING_ROOT'), work: join(data, 'work'), rt: tasksRuntime(o) };
  put(w.root, 'setup.json', { name: 'Acme', video_channels: accounts.map(a => `${a}-video`), accounts: { tiktok: accounts.map(a => ({ handle: a, video_channel: `${a}-video` })) } });
  for (const a of accounts) put(w.root, `channels/${a}-video/AGENTS.md`, '# Video\n');
  mkdirSync(w.work, { recursive: true });
  w.store = fakeStore({ clock: () => w.now });
  w.env = { SOOT_TEAM: 'growth', MARKETING_ROOT: w.root, WORK_FILES: w.work, ...env };
  w.call = (name, input) => run(name, { input }, { store: w.store, now: w.now, env: w.env, fetchImpl: w.rt.fetch });
  w.jobs = () => w.store.data.settings.find(s => s.key === 'video_jobs')?.value.jobs ?? [];
  w.send = (more = {}) => w.call('video_brief', { send: true, to: 'team:factory', ...more });
  w.follow = () => w.call('video_job', { follow: true });
  w.article = (i, name = `${title} ${i}`) => w.store.insert('posts', { ref: `P-00000000A${i}`, kind: 'article', channel: 'blog-acme', title: name, brief: { title: name }, body: 'A story.', state: 'published', revision: 1, content_hash: 'h', url: `https://acme.example/${i}` });
  w.row = async (view = 'today') => { const v = await w.call('page_view', { view }); return (view === 'today' ? v.jobs : v.claude_code)?.rows[0]; };
  await w.call('channels_setup', { from_setup: true, channels: [] });
  for (const a of accounts) await w.store.update('channels', [eq('key', `tiktok-${a}`)], { paused: false, paused_reason: null });
  for (let i = 1; i <= articles; i++) await w.article(i);
  return w;
}
const signal = (w) => w.store.insert('signals', { ref: 'RS-0000000A', state: 'kept', action: 'video', score: 3, title: 'Outside headline', summary: 'Outside words', url: 'https://news.example/1', found_at: new Date(T0).toISOString() });
const planned = (w) => w.store.insert('library', { kind: 'item', path: 'content/ep/meta.json', meta: { ref: 'MK-0000A1', format: 'video', to: 'producer', state: 'asked', title: 'Episode one', topic: 'A scene', asked_at: new Date(T0).toISOString() } });
const failed = { state: 'failed', reason: 'reply_failed', reply: { state: 'done', summary: 'outcome: failed\nThiếu giọng đọc.', at: new Date(T0 + H).toISOString() } };
const done = { state: 'done', reason: 'reply_done', reply: { state: 'done', summary: 'outcome: done\nXong.', at: new Date(T0 + H).toISOString() }, files: ['s1.mp4'] };

function handed(base, at, request_id) {
  const d = `${at}/08-delivery/s1-9x16`;
  put(base, `${at}/result.json`, { request_id });
  put(base, `${at}/campaign.json`, { slug: 'demo' });
  put(base, `${at}/05-scripts/s1.json`, { id: 's1', spine: { question: 'Demo' }, beats: [{ role: 'hook', onscreen: 'Nghe thử' }] });
  put(base, `${at}/06-pretest/r1/decision.json`, { method: 'agent-panel', winner: 's1/H1', decided_at: '2026-12-30T02:00:00Z' });
  put(base, `${d}/delivery.json`, { script: 's1', hook: 'H1', canvas: '9x16', files: { tiktok: { video: '08-delivery/s1-9x16/tiktok/s1.mp4', fails: 0, qa: [] } } });
  put(base, `${d}/tiktok/s1.mp4`, Buffer.from('mp4'));
  put(base, `${d}/tiktok/captions.srt`, '1\n00:00:00,000 --> 00:00:02,000\nNghe\n');
  put(base, `${d}/tiktok/cover.jpg`, Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(2000, 7), Buffer.from([0xff, 0xd9])]));
  put(base, `${d}/tiktok/caption.txt`, 'Nghe thử.');
}

// ---------- sending ----------

test('the schedule sends the whole brief itself; a rerun sends nothing more', async (t) => {
  const w = await setup(t);
  const out = await w.send();
  assert.deepEqual([out.ok, out.notify, out.sent.length, out.sent[0].task], [true, false, 1, 'task-1']);
  const [post] = w.rt.posts;
  assert.deepEqual(Object.keys(post).sort(), ['detail', 'guest', 'request_id', 'title', 'to']);
  assert.ok(post.detail.includes('Demo story 1') && post.detail.includes(`{"request_id": "${post.request_id}"}`), 'the brief as it is');
  assert.deepEqual(w.jobs().map(j => [j.state, j.task, j.sent_by, j.out]), [['running', 'task-1', 'plugin', undefined]]);
  assert.deepEqual([(await w.send()).reason, w.rt.works.length], ['already_briefed', 1]);
  // The address was said once.
  w.now += DAY; await w.article(2);
  assert.equal((await w.call('video_brief', { send: true })).sent.length, 1);
});

test('one call covers every account; a signed-out one and one with three videos waiting get none', async (t) => {
  const w = await setup(t, { accounts: ['acme', 'beta', 'gamma', 'delta'], articles: 2 });
  await w.store.update('channels', [eq('key', 'tiktok-gamma')], { paused: true, paused_reason: 'signed_out' });
  for (let i = 0; i < 3; i++) await w.store.insert('posts', { ref: `P-00000000D${i}`, kind: 'video', channel: 'tiktok-delta', state: 'ready', title: 'x', body: 'x', revision: 1 });
  assert.equal((await w.send()).sent.length, 2);
  assert.deepEqual(w.jobs().map(j => j.channels[0]).sort(), ['tiktok-acme', 'tiktok-beta']);
  assert.equal(new Set(w.rt.works.map(x => x.request_id)).size, 2, 'the same source for two accounts is two works');
});

test('an account the person posts to by hand gets its video, signed in or not', async (t) => {
  const w = await setup(t, { accounts: ['acme'], articles: 1 });
  const paused = { paused: true, paused_reason: 'signed_out' };
  await w.store.update('channels', [eq('key', 'tiktok-acme')], paused);
  assert.deepEqual([(await w.send()).reason, w.rt.works.length], ['signed_out', 0]);
  await w.store.update('channels', [eq('key', 'tiktok-acme')], { ...paused, publisher: 'hand', rules: { publisher_by: 'person' } });
  assert.equal((await w.send()).sent.length, 1);
});

test('guest: every source says whose words it carries', async (t) => {
  const w = await setup(t);
  await signal(w); await planned(w);
  await w.store.insert('releases', { key: 'BL-1', bundle: 'B-1', ref: 'BL-1', channel: 'blog', state: 'posted', url: 'https://acme.example/live', title: 'Live post', slot_at: new Date(T0).toISOString() });
  const all = await videoSources(w.store, { sourceState: 'published', articles: rows => rows.filter(p => p.kind === 'article') });
  assert.deepEqual(all.map(s => [s.ref, s.guest]), [['MK-0000A1', false], ['RS-0000000A', true], ['BL-1', false], ['P-00000000A1', false]]);
});

test('guest: a plan item, a live post and an article are sent with false, which is what opens the video for the team', async (t) => {
  for (const [name, add, articles] of [['plan', planned, 0], ['live', (w) => w.store.insert('releases', { key: 'BL-1', bundle: 'B-1', ref: 'BL-1', channel: 'blog', state: 'posted', url: 'https://acme.example/live', title: 'Live post', slot_at: new Date(T0).toISOString() }), 0], ['article', () => {}, 1]]) {
    const w = await setup(t, { articles });
    await add(w);
    assert.equal((await w.send()).sent.length, 1, name);
    assert.strictEqual(w.rt.posts[0].guest, false, name);
  }
  // Brief to draft: finished, one wake, pulled, taken in.
  const w = await setup(t);
  const [{ request_id }] = (await w.send()).sent;
  w.rt.set(0, done);
  w.now += 2 * H;
  const woke = await w.follow();
  assert.deepEqual([woke.notify, woke.take.map(x => [x.request_id, x.task, x.to, x.files])], [true, [[request_id, 'task-1', 'team:factory', ['s1.mp4']]]]);
  w.rt.pull(0);
  handed(w.work, 'storage/x/demo', request_id);
  const got = await w.call('video_import', { request_id, files: 'storage/x' });
  assert.equal(got.posts[0].state, 'draft');
  assert.equal(w.jobs()[0].state, 'done');
  assert.equal((await w.follow()).notify, false);
});

test('guest: a Radar signal never goes through the plugin; the Soot gets the brief, and the plugin sends it no more', async (t) => {
  const w = await setup(t);
  await signal(w);
  const out = await w.send();
  assert.deepEqual([out.notify, out.needs, out.why, out.sent.length, w.rt.posts.length], [true, 'send', 'outside_words', 0, 0]);
  assert.deepEqual(Object.keys(out.brief).sort(), ['detail', 'key', 'request_id', 'title']);
  assert.ok(out.brief.detail.includes('Outside headline'));
  await w.follow();
  assert.equal(w.rt.posts.length, 0);
  await w.call('video_job', { key: out.brief.key, task: 'task-by-hand' });
  assert.deepEqual([w.jobs()[0].sent_by, (await w.row()).unread], ['soot', 'sent_by_soot']);
});

test('guest: a source that does not say is refused, and no request goes out without the field', async () => {
  for (const guest of [undefined, null, 'false']) {
    assert.throws(() => guestOf({ ref: 'X-1', guest }), { code: 'invalid_request', message: /X-1.*guest/ });
    await assert.rejects(sendTask(runtimeEnv(), async () => assert.fail('nothing is sent'), { to: 'team:factory', title: 'x', detail: 'x', request_id: 'x', guest }), TypeError);
  }
  assert.deepEqual([guestOf({ guest: true }), guestOf({ guest: false })], [true, false]);
});

// ---------- request_id ----------

test('request_id: an answer lost after the send is sent again word for word, and there is one work', async (t) => {
  const w = await setup(t);
  w.rt.fault = (m) => (m === 'POST' ? { throw: true, after: true } : null);
  const lost = await w.send();
  assert.deepEqual([lost.ok, lost.notify, w.jobs()[0].state, w.jobs()[0].out.unsure], [false, false, 'waiting', true]);
  await assert.rejects(w.call('video_job', { key: w.jobs()[0].key, task: 'by-hand' }), { code: 'invalid_request' });
  await assert.rejects(w.call('video_job', { key: w.jobs()[0].key, error: 'x' }), { code: 'invalid_request' });
  w.rt.fault = null;
  // The post changes meanwhile, and a day passes: the words sent are still the ones written down.
  await w.store.update('posts', [eq('ref', 'P-00000000A1')], { title: 'Renamed', brief: { title: 'Renamed' } });
  w.now += DAY;
  const again = await w.follow();
  assert.deepEqual([again.sent.length, again.sent[0].duplicate, w.rt.works.length], [1, true, 1]);
  assert.deepEqual(w.rt.posts[0], w.rt.posts[1]);
});

test('request_id: refused, nothing exists: the same id goes again; the Soot hears of one reason once', async (t) => {
  const w = await setup(t);
  w.rt.fault = (m) => (m === 'POST' ? { status: 409, code: 'team_empty' } : null);
  const no = await w.send();
  assert.deepEqual([no.ok, no.notify], [false, true]);
  assert.match(no.error, /team_empty/);
  const id = w.jobs()[0].request_id;
  assert.deepEqual([(await w.send()).notify, (await w.follow()).notify], [false, false]);
  w.rt.fault = null;
  assert.equal((await w.follow()).sent[0].request_id, id);
});

test('an unknown team: the address is forgotten and asked for again, then the kept brief goes there', async (t) => {
  const w = await setup(t);
  const no = await w.send({ to: 'team:nobody' });
  assert.match(no.error, /mail_unknown_target/);
  const id = w.jobs()[0].request_id;
  assert.deepEqual((await w.follow()).unsent.map(x => x.why), ['mail_unknown_target']);
  assert.equal((await w.call('video_brief', { send: true })).needs, 'to');
  assert.deepEqual((await w.send()).sent.map(x => x.request_id), [id]);
  await assert.rejects(w.send({ to: 'team:factory@' }), { code: 'invalid_request' });
});

test('request_id: after a failure the one retry is new work under a new id, also when the key is cut; a second failure ends it', async (t) => {
  for (const o of [{}, { title: 'Một tiêu đề rất dài để chắc chắn bị cắt ở giữa chừng khi làm khóa' }]) {
    const w = await setup(t, o);
    const [one] = (await w.send()).sent;
    w.rt.set(0, failed);
    const end = await w.follow();
    assert.deepEqual([end.notify, end.ended.map(e => [e.state, e.error, e.retry])], [false, [['failed', 'Thiếu giọng đọc.', true]]]);
    // The Soot, woken by the same answer, says it too: one failure, not two.
    await w.call('video_import', { request_id: one.request_id, error: 'Thiếu giọng đọc' });
    const [two] = (await w.send()).sent;
    assert.notEqual(two.request_id, one.request_id, 'the old id only names the failed work');
    assert.match(two.key, /-r2$/);
    assert.ok(two.key.length <= 64);
    assert.deepEqual([two.duplicate, w.rt.works.length, two.task], [false, 2, 'task-2']);
    assert.match(w.jobs().find(j => j.key === two.key).campaign, /-r2$/, 'and its own folder');
    w.rt.set(1, failed);
    assert.equal((await w.follow()).ended[0].retry, false);
    w.now += 5 * DAY;
    assert.deepEqual([(await w.send()).reason, w.rt.works.length], ['all_sources_have_videos', 2]);
  }
});

test('request_id: a failure is counted for its own video after the account has gone on to another', async (t) => {
  const w = await setup(t);
  await w.send();
  w.now += DAY; await w.article(2);
  await w.send();
  w.rt.set(0, failed);
  assert.equal((await w.follow()).ended[0].retry, true);
  w.now += DAY;
  assert.match((await w.send()).sent[0].key, /demo-story-1-.*-r2$/);
});

test('request_id: work a person closed is not tried again; a declined one is', async (t) => {
  for (const [over, retry, state] of [[{ state: 'done', reason: 'task_canceled' }, false, 'canceled'], [{ state: 'done', reason: 'run_stopped' }, false, 'canceled'], [{ state: 'done', reason: 'reply_done', reply: { state: 'done', summary: 'outcome: declined\nKhông làm.' } }, true, 'failed']]) {
    const w = await setup(t);
    await w.send();
    w.rt.set(0, over);
    assert.deepEqual((await w.follow()).ended.map(e => [e.state, e.retry]), [[state, retry]]);
    assert.equal((await w.send()).sent.length, retry ? 1 : 0);
  }
});

test('request_id: failed work somebody started again is followed, not made twice; an unreachable runtime briefs nothing yet', async (t) => {
  const w = await setup(t);
  await w.send();
  w.rt.set(0, failed);
  await w.follow();
  w.rt.fault = () => ({ throw: true });
  assert.deepEqual(await w.send(), { done: true, reason: 'runtime_unreachable' });
  w.rt.fault = null;
  w.rt.set(0, { state: 'doing', reason: 'run_running' });
  assert.deepEqual([(await w.send()).sent.length, w.rt.works.length, w.jobs().map(j => j.state)], [0, 1, ['running']]);
  // It fails again: that is still the first try, and the retry has its own id.
  w.rt.set(0, failed);
  assert.equal((await w.follow()).ended[0].retry, true);
  assert.equal((await w.send()).sent[0].duplicate, false);
});

test('request_id: mail_conflict stops the send and says so; nothing goes out under another id', async (t) => {
  const w = await setup(t);
  w.rt.fault = (m) => (m === 'POST' ? { status: 409, code: 'mail_conflict' } : null);
  const out = await w.send();
  assert.deepEqual([out.ok, out.notify], [false, true]);
  assert.match(out.error, /mail_conflict/);
  w.rt.fault = null;
  await w.follow(); await w.send();
  assert.equal(w.rt.posts.length, 0);
  assert.equal((await w.row()).send_error, 'mail_conflict');
});

// ---------- without the grants ----------

test('no tasks.send (or no token at all): the brief comes back for the Soot with what is missing, and the old way goes on', async (t) => {
  for (const o of [{ scopes: ['tasks.read'] }, { env: {} }]) {
    const w = await setup(t, o);
    const out = await w.send();
    assert.deepEqual([out.notify, out.needs, out.why, w.rt.works.length], [true, 'send', 'no_grant', 0]);
    assert.match(out.say, /tasks\.send/);
    assert.equal((await w.row()).send_error, 'no_grant');
    // Granted in between: the brief is with the Soot, so the plugin sends nothing.
    w.rt.scopes = ['tasks.send', 'tasks.read']; Object.assign(w.env, runtimeEnv());
    await w.follow(); await w.send();
    assert.equal(w.rt.works.length, 0);
    assert.equal((await w.call('video_job', { key: out.brief.key, task: 'by-hand' })).state, 'running');
  }
});

test('the right to send taken away: a brief that may have arrived is given to nobody; one that surely did not goes to the Soot', async (t) => {
  const w = await setup(t);
  w.rt.fault = (m) => (m === 'POST' ? { throw: true, after: true } : null);
  await w.send();
  w.rt.fault = null; w.rt.scopes = ['tasks.read'];
  assert.equal((await w.follow()).hand, undefined);
  w.rt.scopes = ['tasks.send', 'tasks.read'];
  assert.deepEqual([(await w.follow()).sent.length, w.rt.works.length], [1, 1]);

  const w2 = await setup(t);
  w2.rt.fault = (m) => (m === 'POST' ? { status: 409, code: 'team_empty' } : null);
  await w2.send();
  w2.rt.fault = null; w2.rt.scopes = [];
  const out = await w2.follow();
  assert.deepEqual([out.notify, out.hand.length, out.hand[0].request_id], [true, 1, w2.jobs()[0].request_id]);
  assert.ok(out.hand[0].detail.includes('Demo story 1'));
});

test('no tasks.read: the row keeps what the ledger knows and says why; after a day the Soot looks, once a day', async (t) => {
  const w = await setup(t, { scopes: ['tasks.send'] });
  await w.send();
  for (const view of ['today', 'content']) assert.deepEqual((({ state, phase, unread, task_id }) => [state, phase, unread, task_id])(await w.row(view)), ['running', undefined, 'no_grant', 'task-1'], view);
  assert.deepEqual([(await w.follow()).notify, (await w.follow()).unread], [false, 'no_grant']);
  w.now += 25 * H;
  assert.deepEqual((await w.follow()).check.map(x => [x.task, x.why]), [['task-1', 'no_grant']]);
  w.now += 10 * MIN;
  assert.equal((await w.follow()).notify, false);
});

// ---------- how it goes ----------

const STATES = [
  ['queued', { state: 'doing', reason: 'mail_queued' }, 'queue'],
  ['busy machine', { state: 'doing', reason: 'factory_busy_machine', held: { reason: 'factory_busy_machine', opens: 'auto' } }, 'queue'],
  ['plan used up', { state: 'doing', reason: 'engine_limit', held: { reason: 'engine_limit', opens: 'auto', at: '2026-12-30T09:00:00Z' } }, 'queue'],
  ['held until tomorrow', { state: 'blocked', reason: 'mail_held', held: { reason: 'mail_rate_limited', opens: 'auto' } }, 'queue'],
  ['machine off', { state: 'doing', reason: 'task_doing', progress: { state: 'machine_silent' } }, 'queue'],
  ['running', { state: 'doing', reason: 'run_running' }, 'making'],
  ['taking long', { state: 'doing', reason: 'run_running', progress: { state: 'working' } }, 'making'],
  ['a reason of a later runtime', { state: 'doing', reason: 'something_new' }, 'making'],
  ['a question', { state: 'waiting', reason: 'reply_needs_person', question: { title: 'Chọn giọng', missing: 'Nam hay nữ?', options: ['Nam', 'Nữ'] } }, 'needs_you'],
  ['needs input in the answer', { state: 'waiting', reason: 'reply_needs_person', reply: { state: 'done', summary: 'outcome: needs_input\nCần tệp giọng.' } }, 'needs_you'],
  ['held for a person', { state: 'blocked', reason: 'mail_held', held: { reason: 'guest_work', opens: 'person' } }, 'needs_you'],
  ['signed out', { state: 'doing', reason: 'engine_signed_out', held: { reason: 'engine_signed_out', opens: 'auto' } }, 'needs_you'],
  ['blocked', { state: 'blocked', reason: 'turn_limit', reply: { state: 'blocked' } }, 'needs_you'],
  ['partial, to look at', { state: 'waiting', reason: 'task_review', reply: { state: 'done', summary: 'outcome: partial\nThiếu bìa.' } }, 'needs_you'],
  ['done', done, 'done'],
  ['failed', failed, 'failed'],
  ['refused by the remote', { state: 'failed', reason: 'mail_failed' }, 'failed'],
  ['closed by a person', { state: 'done', reason: 'task_canceled' }, 'canceled'],
];

test('every state of the work, on both tabs, read when the page is', async (t) => {
  const w = await setup(t);
  await w.send();
  for (const [name, over, phase] of STATES) {
    w.rt.set(0, { files: [], ...over });
    assert.equal(standingOf(w.rt.works[0]).phase, phase, name);
    for (const view of ['today', 'content']) {
      const r = await w.row(view);
      assert.deepEqual([r.phase, r.unread, r.state], [phase, undefined, ['failed', 'canceled'].includes(phase) ? 'failed' : 'running'], `${name}: ${view}`);
      if (name === 'a question') assert.deepEqual(r.question, { title: 'Chọn giọng', missing: 'Nam hay nữ?', options: ['Nam', 'Nữ'] });
      if (name === 'needs input in the answer') assert.equal(r.question.missing, 'Cần tệp giọng.');
    }
    const v = await w.call('page_view', { view: 'today' });
    assert.equal(v.blockers.some(b => b.kind === 'job_failed'), phase === 'failed', name);
    assert.equal(v.jobs.partial, false);
  }
  assert.equal(w.jobs()[0].state, 'running', 'a page writes nothing');
});

test('follow wakes nobody while the factory works or waits for the person, and once a day for a finished video', async (t) => {
  const w = await setup(t);
  await w.send();
  for (const [name, over, phase] of STATES.filter(s => ['queue', 'making', 'needs_you'].includes(s[2]))) {
    w.now += 25 * H; w.rt.set(0, over);
    const out = await w.follow();
    assert.deepEqual([out.notify, out.take, out.check, out.ended], [false, [], [], []], `${name} ${phase}`);
  }
  w.rt.set(0, done);
  assert.equal((await w.follow()).take.length, 1);
  assert.equal((await w.follow()).notify, false);
  w.now += 25 * H;
  assert.equal((await w.follow()).take.length, 1, 'still not taken in after a day');
  // Sent back for more: its next answer is news at once.
  w.rt.set(0, { state: 'doing', reason: 'run_running' }); await w.follow();
  w.rt.set(0, done);
  assert.equal((await w.follow()).take.length, 1);
});

test('an unreachable runtime: the row stays and says so, nothing is recorded', async (t) => {
  const w = await setup(t);
  await w.send();
  w.rt.fault = () => ({ throw: true });
  w.now += 25 * H;
  assert.deepEqual([(await w.row()).unread, (await w.row()).state], ['unreachable', 'running']);
  const out = await w.follow();
  assert.deepEqual([out.notify, out.unread, w.jobs()[0].state], [false, 'unreachable', 'running']);
});

test('ask_plan: with no episode asked for, a Soot is asked once a week and the other fires go on by themselves', async (t) => {
  const w = await setup(t);
  assert.equal((await w.send({ ask_plan: true })).needs, 'episode');
  assert.equal((await w.send({ ask_plan: true })).sent.length, 1);
  w.now += 7 * DAY; await planned(w);
  assert.equal((await w.send({ ask_plan: true })).sent.length, 1, 'an asked episode needs no question');
});

test('finished videos the owner posts by hand count as waiting: three on an account send it nothing, and nobody is asked for an episode', async (t) => {
  const w = await setup(t, { articles: 2 });
  const file = (n) => put(w.root, `channels/acme-video/campaigns/ep-${n}/campaign.json`, { slug: `ep-${n}` });
  for (const n of [1, 2, 3]) { file(n); put(w.root, `channels/acme-video/campaigns/ep-${n}/08-delivery/s/tiktok/v.mp4`, 'mp4'); }
  await w.call('library_scan', {});
  const held = await w.send({ ask_plan: true });
  assert.deepEqual([held.sent, held.notify, held.reason], [[], false, 'enough_waiting']);
  assert.equal(w.rt.posts.length, 0);
  // One the founder will not post waits no more.
  const ref = w.store.data.library.find(r => r.kind === 'campaign' && r.campaign === 'ep-2').ref;
  await w.call('page_action', { op: 'stop', ref, request_id: 'stop-ep-2' });
  assert.equal((await w.send()).sent.length, 1);
});

// ---------- a factory on another machine ----------

const FAR = 'team:factory@mac';
const replied = (summary) => ({ ...done, files: [], reply: { ...done.reply, summary } });
const videos = async (w) => (await w.call('page_view', { view: 'content' })).items.filter(i => i.format === 'video');

test('another machine: the brief holds no path of this one; the finished video is one hand-off with its caption and its work', async (t) => {
  const w = await setup(t, { teams: [FAR] });
  mkdirSync(join(w.root, 'channels/acme-video'), { recursive: true });
  await w.send({ to: 'team:nobody' }); // a brief kept for a factory of this machine is written anew for the other one
  rmSync(join(w.root, 'channels'), { recursive: true });
  assert.equal((await w.send({ to: FAR })).sent.length, 1, 'the channel folder is made here, not asked for');
  const { to, detail, request_id } = w.rt.posts.at(-1);
  assert.equal(to, FAR);
  assert.ok(!detail.includes(w.root) && detail.includes(request_id) && /```json/.test(detail));
  const block = { request_id, title: 'Chuyện kể', hook: 'Nghe thử', caption: 'Nghe thử.\nhttps://acme.example/1 #acme', first_comment: '', duration_s: 31.4, file: 'marketing/ep/v.mp4', extra: 'x' };
  w.rt.set(0, replied(`outcome: done\nXong.\n\`\`\`json\n${JSON.stringify(block, null, 1)}\n\`\`\``));
  const out = await w.follow();
  assert.deepEqual([out.notify, out.take, out.ready.map(r => [r.title, r.machine, r.task, r.channel, r.unread])], [true, [], [['Chuyện kể', 'mac', 'task-1', 'tiktok-acme', undefined]]]);
  const again = await w.follow();
  assert.deepEqual([again.notify, again.ready], [false, undefined]);
  const all = await videos(w);
  assert.deepEqual(all.map(i => [i.ref, i.state, i.title]), [[out.ready[0].ref, 'handoff', 'Chuyện kể']]);
  const { video } = await w.call('page_view', { view: 'item', ref: all[0].ref });
  assert.deepEqual([video.account, video.tiktok, video.media], ['@acme', { file: null, path: null, caption: 'Nghe thử.\n #acme' }, null]);
  assert.deepEqual([video.remote.machine, video.remote.task, video.remote.file, video.remote.first_comment, video.remote.duration_s, video.remote.extra], ['mac', 'task-1', 'marketing/ep/v.mp4', 'https://acme.example/1', 31, undefined]);
  // Its source has its video for good, also once the brief is forgotten.
  w.now += 20 * DAY;
  assert.deepEqual([(await w.send({ to: FAR })).reason, w.rt.works.length], ['all_sources_have_videos', 1]);
  await assert.rejects(w.send({ to: FAR, channels: ['x-acme'] }), { code: 'invalid_request' });
});

test('another machine: a block that is cut, or another video\'s, is still a hand-off; a Soot\'s own send is recorded with its answer', async (t) => {
  for (const summary of ['outcome: done\nXong.\n```json\n{"title": "Chuyện', 'outcome: done\n```json\n{"request_id": "other", "title": "Khác"}\n```']) {
    const w = await setup(t, { teams: [FAR] });
    await w.send({ to: FAR });
    w.rt.set(0, replied(summary));
    const out = await w.follow();
    assert.deepEqual([out.notify, out.ready.map(r => [r.title, r.unread])], [true, [['Demo story 1', true]]]);
    assert.deepEqual((await videos(w)).map(i => [i.state, i.title]), [['handoff', 'Demo story 1']]);
  }
  const w = await setup(t, { articles: 0 });
  await signal(w);
  const { brief } = await w.send({ to: FAR });
  await w.call('video_job', { key: brief.key, task: 'task-9' });
  const answer = `\`\`\`json\n${JSON.stringify({ request_id: brief.request_id, title: 'Tin' })}\n\`\`\``;
  assert.equal((await w.call('video_job', { key: brief.key, answer })).state, 'done');
  assert.equal((await w.call('video_job', { key: brief.key, answer })).already, true);
  assert.deepEqual((await videos(w)).map(i => [i.state, i.title]), [['handoff', 'Tin']]);
});

test('the desk paused: nothing is sent', async (t) => {
  const w = await setup(t);
  await w.store.insert('settings', { key: 'paused_all', value: true });
  assert.equal((await w.send()).reason, 'paused_all');
  assert.equal(w.rt.posts.length, 0);
});

test('the manifest declares the two rights and what the schedules pass', () => {
  for (const s of ['tasks.send', 'tasks.read', 'jobs.read']) assert.ok(plugin.needs.runtime.includes(s), s);
  const p = (n) => plugin.tools.find(x => x.name === n);
  assert.ok(p('video_brief').parameters.properties.send && p('video_job').parameters.properties.follow);
  assert.equal(p('page_view').run.mode, 'read', 'a page holds no right to send');
});
