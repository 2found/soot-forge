// "Đăng giúp tôi": one press sends one order with the folder and the rules, never twice; the answer's link is recorded as
// if the person had pasted it; an answer nobody is sure of stops everything until the person looks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './desk-world.mjs';
import { run } from '../tools/marketing.mjs';
import { slides_make } from '../tools/lib/slides.mjs';
import { plainUrl } from '../tools/lib/video-posted.mjs';

const URL_ = 'https://www.tiktok.com/@acme.app/photo/7725659008404557064';
const kit = { draw: async (_, { onNode }) => { onNode({ key: 'content', top: 0, height: 10 }); return ''; }, png: () => Buffer.alloc(8, 1) };
const desk = { miniapp: { miniapp: 'desk' } };

async function setup(accounts = ['tiktok-acme']) {
  const w = await world({ hub: false }), sent = [], tasks = {}, host = { down: false };
  const fetch = async (url, init = {}) => {
    const path = new URL(url).pathname;
    if (host.down) throw new Error('down');
    const say = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
    if (init.method === 'POST') {
      const body = JSON.parse(init.body); sent.push(body);
      const id = `t-${new Set(sent.map(s => s.request_id)).size}`;
      tasks[id] ??= { id, state: 'running', reason: 'run_running' };
      return say(201, { task: tasks[id], duplicate: false });
    }
    const t = tasks[path.split('/').at(-1)];
    return t ? say(200, { task: t }) : say(404, { error: { code: 'not_found' } });
  };
  for (const key of accounts) await w.store.insert('channels', { key, kind: 'video', platform: 'tiktok', publisher: 'browser', account: `@${key.slice(7)}.app`, cap_per_day: 2, spacing_min: 60, rules: accounts.length > 1 ? {} : { video_channel: 'acme-video' }, paused: false });
  const env = { ...w.env, PATH: '/nowhere', SOOT_RUNTIME_URL: 'http://runtime.test', SOOT_RUNTIME_TOKEN: 't' };
  const deps = { store: w.store, env, now: w.now, fetchImpl: fetch };
  const { ref } = await slides_make({ channel: 'acme-video', slug: 'thang-12', title: 'Tháng 12', caption: 'Chú thích', slides: [{ kind: 'cover', title: 'A' }, { kind: 'end', title: 'B' }] }, { store: w.store, env, now: w.now, team: null }, { kit });
  let n = 0;
  const call = (tool, input, ctx = {}) => run(tool, { input, ...ctx }, deps);
  const press = (ctx = desk, more = {}) => call('page_action', { request_id: `r-post-${++n}`, op: 'post_out', ref, ...more }, ctx).catch(e => ({ error: { code: e.code, message: e.message } }));
  const item = () => call('page_view', { view: 'item', ref });
  return { w, sent, tasks, host, ref, call, press, item, answer: (reply, over = {}) => Object.assign(tasks[Object.keys(tasks).at(-1)], { state: 'done', reason: 'reply_done', reply: { state: 'done', summary: reply }, ...over }) };
}

test('one press sends the folder, the account and the rules; a second press sends nothing', async () => {
  const s = await setup();
  assert.equal((await s.press({})).error.code, 'owner_only', 'an agent never publishes through this');
  const out = await s.press();
  assert.equal(out.order?.state, 'running', JSON.stringify(out));
  const [o] = s.sent;
  assert.deepEqual([o.to, o.guest], ['team:factory', false]);
  assert.match(o.detail, /THƯ MỤC BÀI: \/.*thang-12\/08-delivery\/slides\/tiktok\n- 01\.png, 02\.png: 2 ảnh/);
  assert.match(o.detail, /caption\.txt/);
  assert.match(o.detail, /Bấm Đăng đúng một lần/);
  assert.equal((await s.press()).already, true);
  assert.equal(s.sent.length, 1);
  assert.equal((await s.item()).order.state, 'running');
});

test('the link that comes back puts the post under Đã lên', async () => {
  const s = await setup();
  await s.press();
  s.answer(`outcome: done\n\nurl: ${URL_}\n\nĐã đăng.`);
  const scan = await s.call('library_scan', { hub: false });
  assert.deepEqual(scan.posts.posted.map(p => p.url), [URL_]);
  const v = await s.call('page_view', { view: 'videos' });
  const card = v.groups.live.find(i => i.ref === s.ref);
  assert.equal(card.url, plainUrl(URL_));
  assert.deepEqual((await s.call('library_scan', { hub: false })).posts, { posted: [], stopped: [], waiting: [] }, 'read once');
});

test('a post that did not go out says why and may be asked again, as a new request', async () => {
  const s = await setup();
  await s.press();
  s.answer('outcome: failed\n\nreason: TikTok chặn tài khoản.', { state: 'failed', reason: 'reply_failed' });
  await s.call('library_scan', { hub: false });
  const { order } = await s.item();
  assert.equal(order.state, 'failed');
  assert.match(order.error, /TikTok chặn/);
  await s.press();
  assert.equal(new Set(s.sent.map(x => x.request_id)).size, 2);
});

test('an answer with no link is never followed by a second post', async () => {
  const s = await setup();
  await s.press();
  s.answer('outcome: done\n\nĐã bấm đăng nhưng chưa thấy bài.');
  await s.call('library_scan', { hub: false });
  assert.equal((await s.item()).order.state, 'unclear');
  assert.equal((await s.press()).error.code, 'conflict');
  assert.equal(s.sent.length, 1);
});

test('a lost answer sends the very same request again', async () => {
  const s = await setup();
  s.host.down = true;
  assert.equal((await s.press()).error.code, 'unsure');
  s.host.down = false;
  await s.press();
  await s.press();
  assert.equal(s.sent.length, 1);
  assert.match(s.sent[0].request_id, /-1$/);
});

test('waiting for a sign-in is shown in the words of who asks', async () => {
  const s = await setup();
  await s.press();
  Object.assign(Object.values(s.tasks)[0], { state: 'waiting', reason: 'reply_question', question: { title: 'Đăng nhập', missing: 'Quét mã QR ở cửa sổ TikTok', options: [] } });
  await s.call('library_scan', { hub: false });
  const { order } = await s.item();
  assert.deepEqual([order.state, order.error], ['needs_you', 'Quét mã QR ở cửa sổ TikTok']);
});

test('with two accounts and a folder of neither, the person picks', async () => {
  const s = await setup(['tiktok-acme', 'tiktok-other']);
  assert.equal((await s.press()).error.code, 'no_account');
  assert.deepEqual((await s.item()).video.accounts.map(a => a.account), ['@acme.app', '@other.app']);
  assert.equal((await s.press(desk, { channel: 'tiktok-other' })).order.account, '@other.app');
  assert.match(s.sent[0].detail, /tài khoản @other\.app/);
});
