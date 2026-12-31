// A video made by the factory (Xưởng): the brief is the work to send, the ledger keeps the task it was sent as, and the
// files the factory hands back, pulled into the run's work folder, become drafts. One source is with one maker at a time.
// Neutral fixtures only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { run } from '../tools/marketing.mjs';
import { fakeStore } from './fake-store.mjs';
import { HANDED_MAX } from '../tools/lib/brief-factory.mjs';
import plugin from '../soot-plugin.json' with { type: 'json' };

const T0 = Date.parse('2026-12-30T03:00:00Z');
const H = 3_600_000, DAY = 24 * H;
const TASK = '01a2c562-abc1-7e3c-a3a5-d395b8e5294f';
const PULLED = 'storage/team/factory/Task results/Video demo';
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(2000, 7), Buffer.from([0xff, 0xd9])]);
const MP4 = Buffer.from('fake mp4 bytes');
const put = (root, rel, data) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data)); };
const SETUP = { name: 'Acme', video_channels: ['acme-video'], accounts: { tiktok: [{ handle: 'acme', video_channel: 'acme-video' }] } };
const ASK = { channels: ['tiktok-acme'] };

async function setup(t, { articles = 1 } = {}) {
  const data = realpathSync(mkdtempSync(join(tmpdir(), 'factory-video-')));
  t.after(() => rmSync(data, { recursive: true, force: true }));
  const w = { now: T0, data, root: join(data, 'team-folders/growth/MARKETING_ROOT'), work: join(data, 'work') };
  put(w.root, 'setup.json', SETUP);
  put(w.root, 'channels/acme-video/AGENTS.md', '# Acme video\nGiọng kể chậm, không nhạc dồn.\n');
  mkdirSync(w.work, { recursive: true });
  w.store = fakeStore({ clock: () => w.now });
  w.env = { MARKETING_ROOT: w.root, WORK_FILES: w.work };
  w.call = (name, input) => run(name, { input }, { store: w.store, now: w.now, env: w.env, fetchImpl: async () => { throw new Error('no network'); } });
  w.jobs = () => w.store.data.settings.find(s => s.key === 'video_jobs')?.value.jobs ?? [];
  await w.call('channels_setup', { from_setup: true, channels: [] });
  for (let i = 1; i <= articles; i++) await w.store.insert('posts', { ref: `P-00000000A${i}`, kind: 'article', channel: 'blog-acme', title: `Demo story ${i}`, brief: { title: `Demo story ${i}` }, body: 'A demo story to hear tonight.', state: 'published', revision: 1, content_hash: 'h', url: `https://acme.example/${i}` });
  return w;
}

/** What the brief asks the factory to hand back, at `at` under the run's work folder. */
function handed(base, at, request_id, { result = {}, video = MP4 } = {}) {
  const d = `${at}/08-delivery/s1-9x16`;
  put(base, `${at}/result.json`, { request_id, ...result });
  put(base, `${at}/campaign.json`, { slug: 'demo' });
  put(base, `${at}/05-scripts/s1.json`, { id: 's1', spine: { question: 'Demo story' }, beats: [{ role: 'hook', onscreen: 'Nghe thử' }] });
  put(base, `${at}/06-pretest/r1/decision.json`, { method: 'agent-panel', winner: 's1/H1', decided_at: '2026-12-30T02:00:00Z' });
  put(base, `${d}/delivery.json`, { script: 's1', hook: 'H1', canvas: '9x16', files: { tiktok: { video: '08-delivery/s1-9x16/tiktok/s1.mp4', fails: 0, qa: [] } } });
  put(base, `${d}/tiktok/s1.mp4`, video);
  put(base, `${d}/tiktok/captions.srt`, '1\n00:00:00,000 --> 00:00:02,000\nNghe thử\n');
  put(base, `${d}/tiktok/cover.jpg`, JPEG);
  put(base, `${d}/tiktok/caption.txt`, 'Nghe thử một cảnh.');
}

test('the brief is the work to send: task op send\'s own fields, self-contained, naming the video skill where this machine has it', async (t) => {
  const w = await setup(t);
  const out = await w.call('video_brief', ASK);
  assert.deepEqual(Object.keys(out).sort(), ['detail', 'key', 'request_id', 'title']);
  assert.equal(out.key, 'video-demo-story-1-1230');
  assert.ok(out.title.length <= 200 && out.request_id.length <= 31 && out.detail.length <= 20_000);
  for (const must of ['Demo story 1', 'https://acme.example/1', 'Giọng kể chậm', `{"request_id": "${out.request_id}"}`, 'campaign.json', 'delivery.json', 'captions.srt', 'tmp/', `at most ${HANDED_MAX} files`, 'NEVER post', 'DONE WHEN', `${w.root}/channels/acme-video/campaigns/demo-story-1-1230/`]) assert.ok(out.detail.includes(must), must);
  assert.doesNotMatch(out.detail, /claude-code|MVF_SKILL|undefined|null/);
  // The factory's agent is never offered this skill by itself: unnamed, it would make the video without the pretest the import reads.
  assert.match(out.detail, /marketing-video skill/);
  assert.deepEqual(w.jobs().map(j => [j.key, j.maker, j.state, j.request_id, j.parent]), [[out.key, 'factory', 'waiting', out.request_id, 'P-00000000A1']]);
});

test('brief → task → files → draft: the video lands in the marketing folder with the brief\'s channel and source', async (t) => {
  const w = await setup(t);
  const b = await w.call('video_brief', ASK);
  assert.deepEqual(await w.call('video_job', { key: b.key, task: TASK }), { ok: true, state: 'running', key: b.key, task: TASK, notify: false });
  w.now += 2 * H;
  handed(w.work, `${PULLED}/demo-story-1-1230`, b.request_id);
  const out = await w.call('video_import', { request_id: b.request_id, files: PULLED });
  assert.equal(out.posts.length, 1);
  assert.deepEqual([out.posts[0].channel, out.posts[0].state, out.posts[0].hold], ['tiktok-acme', 'draft', null]);
  const post = w.store.data.posts.find(p => p.ref === out.posts[0].id);
  assert.deepEqual([post.parent, post.body], ['P-00000000A1', 'Nghe thử một cảnh.']);
  const video = w.store.data.assets.find(a => a.post === post.ref && a.kind === 'video');
  assert.equal(video.path, 'channels/acme-video/campaigns/demo-story-1-1230/08-delivery/s1-9x16/tiktok/s1.mp4');
  assert.deepEqual(readFileSync(join(w.root, video.path)), MP4);
  assert.deepEqual(w.jobs().map(j => [j.state, j.posts, j.task]), [['done', [post.ref], TASK]]);
  // Taking the same files in again changes nothing; the absolute path pull may show works too.
  const again = await w.call('video_import', { request_id: b.request_id, files: join(w.work, PULLED) });
  assert.deepEqual([again.posts[0].id, again.posts[0].unchanged], [post.ref, true]);
});

test('a second hand-over (-v2) wins over the first; a folder the factory left in the marketing folder needs no files', async (t) => {
  const w = await setup(t);
  const b = await w.call('video_brief', ASK);
  handed(w.work, `${PULLED}/demo`, b.request_id, { video: Buffer.from('one') });
  handed(w.work, `${PULLED}/demo-v2`, b.request_id, { video: Buffer.from('two') });
  handed(w.work, `${PULLED}/demo-v10`, b.request_id, { video: Buffer.from('ten') });
  await w.call('video_import', { request_id: b.request_id, files: PULLED });
  const at = 'channels/acme-video/campaigns/demo-story-1-1230';
  assert.equal(readFileSync(join(w.root, at, '08-delivery/s1-9x16/tiktok/s1.mp4'), 'utf8'), 'ten');

  const w2 = await setup(t);
  const b2 = await w2.call('video_brief', ASK);
  await assert.rejects(w2.call('video_import', { request_id: b2.request_id }), { code: 'not_found', message: /storage op pull/ });
  handed(w2.root, at, b2.request_id);
  delete w2.env.WORK_FILES;
  assert.equal((await w2.call('video_import', { request_id: b2.request_id })).posts[0].state, 'draft');
});

test('non-happy: a refused take-in writes nothing and records no end, so the video can still be taken in', async (t) => {
  const w = await setup(t);
  const b = await w.call('video_brief', ASK);
  await w.call('video_job', { key: b.key, task: TASK });
  const take = (files, request_id = b.request_id) => w.call('video_import', { request_id, files });
  await assert.rejects(take(PULLED), { code: 'not_found', message: /storage op pull/ });
  put(w.work, `${PULLED}/note.txt`, 'x');
  await assert.rejects(take(PULLED), { code: 'not_found', message: /campaign\.json/ });
  await assert.rejects(take('../outside'), { code: 'invalid_request' });
  await assert.rejects(take(PULLED, 'vb-000000000000'), { code: 'not_found', message: /request_id/ });
  handed(w.work, 'other/demo', 'vb-111111111111');
  await assert.rejects(take('other'), { code: 'invalid_request', message: /vb-111111111111/ });
  handed(w.data, 'secret/demo', b.request_id);
  symlinkSync(join(w.data, 'secret'), join(w.work, 'link'));
  await assert.rejects(take('link'), { code: 'invalid_request' });
  delete w.env.WORK_FILES;
  await assert.rejects(take(PULLED), { code: 'not_configured', message: /WORK_FILES/ });
  assert.ok(!existsSync(join(w.root, 'channels/acme-video/campaigns')));
  assert.deepEqual(w.jobs().map(j => j.state), ['running']);
});

test('a video the factory could not make is briefed once more as new work, then left alone', async (t) => {
  const w = await setup(t);
  const one = await w.call('video_brief', ASK);
  await w.call('video_job', { key: one.key, task: TASK });
  const end = await w.call('video_import', { request_id: one.request_id, error: 'thiếu giọng đọc' });
  assert.deepEqual([end.state, end.error, end.retry], ['failed', 'thiếu giọng đọc', true]);
  const two = await w.call('video_brief', ASK);
  assert.notEqual(two.request_id, one.request_id, 'the same id would answer with the task that failed');
  assert.match(two.key, /-r2$/);
  // The factory may also say it in result.json.
  handed(w.work, `${PULLED}/x`, two.request_id, { result: { error: 'mvf FAIL' } });
  const last = await w.call('video_import', { request_id: two.request_id, files: PULLED });
  assert.deepEqual([last.state, last.error, last.retry], ['failed', 'mvf FAIL', false]);
  w.now += 5 * DAY;
  assert.deepEqual(await w.call('video_brief', ASK), { done: true, reason: 'all_sources_have_videos' });
});

test('one source, one maker: neither way takes a video the other is making, however long it takes', async (t) => {
  const w = await setup(t);
  const b = await w.call('video_brief', ASK);
  await w.call('video_job', { key: b.key, task: TASK });
  // Past every_days and the three days after which an unanswered brief used to be offered again.
  w.now += 6 * DAY;
  for (const maker of ['factory', 'claude-code']) {
    w.env.MVF_SKILL = join(w.root, 'setup.json');
    assert.deepEqual(await w.call('video_brief', { ...ASK, maker }), { done: true, reason: 'all_sources_have_videos' }, maker);
  }
  await assert.rejects(w.call('video_job', { started: true, id: 'cc-1', key: b.key, title: 'x' }), { code: 'made_elsewhere' });

  const w2 = await setup(t);
  w2.env.MVF_SKILL = join(w2.root, 'setup.json');
  const c = await w2.call('video_brief', { ...ASK, maker: 'claude-code' });
  assert.deepEqual(Object.keys(c).sort(), ['dir', 'key', 'prompt', 'title']);
  await w2.call('video_job', { started: true, id: 'cc-1', key: c.key, title: c.title });
  assert.equal((await w2.call('video_brief', ASK)).done, true);
  await assert.rejects(w2.call('video_job', { key: c.key, task: TASK }), { code: 'made_elsewhere' });
  await assert.rejects(w2.call('video_brief', { ...ASK, maker: 'nobody' }), { code: 'invalid_request' });
});

test('a brief that could not be sent is free again; the daily check names only what is over a day old', async (t) => {
  const w = await setup(t);
  const b = await w.call('video_brief', ASK);
  const refused = await w.call('video_job', { key: b.key, error: 'mail_unknown_target' });
  assert.deepEqual([refused.state, refused.freed], ['failed', true]);
  const again = await w.call('video_brief', ASK);
  assert.equal(again.request_id, b.request_id, 'nothing was sent, so it is the same work');
  await w.call('video_job', { key: b.key, task: TASK });
  await assert.rejects(w.call('video_job', { key: b.key, error: 'late' }), { code: 'invalid_request', message: /video_import/ });
  await assert.rejects(w.call('video_job', { key: 'video-none', task: TASK }), { code: 'not_found' });
  assert.deepEqual(await w.call('video_job', { overdue: true }), { ok: true, notify: false, jobs: [] });
  w.now += 26 * H;
  const late = await w.call('video_job', { overdue: true });
  assert.equal(late.notify, true);
  assert.deepEqual(late.jobs.map(j => [j.key, j.task, j.sent, j.hours]), [[b.key, TASK, true, 26]]);
});

test('the desk\'s rows: not sent, being made with its task and why its step is missing, failed with its task', async (t) => {
  const w = await setup(t);
  const b = await w.call('video_brief', ASK);
  const row = async (view) => { const v = await w.call('page_view', { view }); return (view === 'today' ? v.jobs : v.claude_code).rows[0]; };
  assert.deepEqual((({ maker, state, task_id, unread }) => [maker, state, task_id, unread])(await row('today')), ['factory', 'waiting', null, undefined]);
  await w.call('video_job', { key: b.key, task: TASK });
  w.now += 2 * H;
  for (const view of ['today', 'content']) {
    const r = await row(view);
    assert.deepEqual([r.maker, r.state, r.task_id, r.unread, r.minutes], ['factory', 'running', TASK, 'sent_by_soot', 120], view);
  }
  assert.equal((await w.call('page_view', { view: 'today' })).jobs.partial, false, 'what Soot has no way to read is no failed read');
  await w.call('video_import', { request_id: b.request_id, error: 'hỏng' });
  const v = await w.call('page_view', { view: 'today' });
  assert.deepEqual([v.blockers[0].kind, v.blockers[0].do.task_id], ['job_failed', TASK]);
});

test('the manifest: the work folder is an optional grant of the import alone, and the three tools take what the way needs', () => {
  const tool = (n) => plugin.tools.find(x => x.name === n);
  assert.deepEqual([plugin.needs.credentials.WORK_FILES.from, plugin.needs.credentials.WORK_FILES.optional], ['workspace', true]);
  assert.deepEqual(plugin.tools.filter(x => x.run?.secret_env?.WORK_FILES).map(x => x.name), ['video_import']);
  assert.ok(tool('video_import').parameters.properties.files);
  assert.ok(tool('video_job').parameters.properties.task && tool('video_job').parameters.properties.overdue);
  assert.deepEqual(tool('video_brief').parameters.properties.maker.enum, ['factory', 'claude-code']);
});
