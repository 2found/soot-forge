// video_brief sources: the Editor's plan items (MK, format video, to producer) before published articles; one retry of a
// failed job; the prompt rules (no caption link, ai_disclosure is the owner's, no audio-story goal).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { run } from '../tools/marketing.mjs';
import { recordEnd } from '../tools/lib/video-jobs.mjs';
import { fakeStore } from './fake-store.mjs';

const T0 = Date.parse('2026-12-02T03:00:00Z');
const DAY = 86_400_000;
const put = (root, rel, data) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, typeof data === 'string' ? data : JSON.stringify(data)); };
const PRODUCTS = { products: [{ id: 'acme', name: 'Acme', video_channels: ['acme-video'], accounts: { tiktok: [{ handle: 'acme', video_channel: 'acme-video' }] } }] };

function setup() {
  const data = realpathSync(mkdtempSync(join(tmpdir(), 'brief-src-')));
  const root = join(data, 'MARKETING_ROOT');
  put(root, 'products.json', PRODUCTS);
  mkdirSync(join(root, 'channels/acme-video'), { recursive: true });
  put(data, 'skill/SKILL.md', '# marketing-video\n');
  const w = { now: T0, env: { MARKETING_ROOT: root, MVF_SKILL: join(data, 'skill/SKILL.md') } };
  w.store = fakeStore({ clock: () => w.now });
  w.call = (name, input) => run(name, { input }, { store: w.store, now: w.now, env: w.env, fetchImpl: async () => { throw new Error('no network'); } });
  w.cleanup = () => rmSync(data, { recursive: true, force: true });
  return w;
}
const article = w => w.store.insert('posts', { ref: 'P-00000000A1', kind: 'article', channel: 'blog-acme', title: 'Nine demo stories', brief: { title: 'Nine demo stories', slug: 'nine' }, body: 'Nine demo stories to hear tonight.', url: 'https://acme.test/nine', state: 'published', revision: 1 });
const planItem = (w, over = {}) => {
  const meta = { ref: 'MK-AB12CD', product: 'acme', format: 'video', to: 'producer', state: 'asked', title: 'Một phút về Acme', topic: 'Ba lý do mở Acme tối nay', asked_at: '2026-12-01T01:00:00Z', created_at: '2026-12-01T01:00:00Z', ...over };
  return w.store.insert('library', { path: `content/acme/2026-12-01-${meta.ref}/meta.json`, kind: 'item', ref: meta.ref, product: 'acme', title: meta.title, meta });
};

test('a plan item the Editor asked the Producer for is briefed before a published article, with its MK ref as the parent', async () => {
  const w = setup();
  try {
    await article(w);
    await planItem(w);
    const out = await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] });
    assert.match(out.title, /Một phút về Acme/);
    assert.ok(out.prompt.includes('Source ref (parent): MK-AB12CD'));
    assert.match(out.prompt, /"parent": "MK-AB12CD"/);
    assert.match(out.prompt, /weekly plan/);
    // The next fire (after the day) takes the article: the plan item is briefed already.
    w.now += 2 * DAY;
    const next = await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] });
    assert.ok(next.prompt.includes('Source ref (parent): P-00000000A1'));
  } finally { w.cleanup(); }
});

test('only an asked video item for the producer counts: a blog item, an item for the writer, a made item and another product\'s are skipped', async () => {
  const w = setup();
  try {
    await planItem(w, { ref: 'MK-000001', format: 'blog' });
    await planItem(w, { ref: 'MK-000002', to: 'writer' });
    await planItem(w, { ref: 'MK-000003', state: 'live' });
    await w.store.insert('library', { path: 'content/beta/x/meta.json', kind: 'item', ref: 'MK-000004', product: 'beta', title: 'x', meta: { ref: 'MK-000004', product: 'beta', format: 'video', to: 'producer', state: 'asked', title: 'x' } });
    assert.deepEqual(await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] }), { done: true, reason: 'no_source' });
  } finally { w.cleanup(); }
});

test('prompt rules: no caption link, ai_disclosure is the owner\'s call, one retry, and no audio-story goal', async () => {
  const w = setup();
  try {
    await article(w);
    const out = await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] });
    assert.doesNotMatch(out.prompt, /audio stor|LISTEN/i);
    assert.match(out.prompt, /ai_disclosure.*owner's call.*never turn it on/s);
    assert.match(out.prompt, /Retry a failed stage ONCE/);
    assert.doesNotMatch(out.prompt, /ends with this link/);
  } finally { w.cleanup(); }
});

test('a failed job is briefed again once at the next fire; the second failure leaves its source alone', async () => {
  const w = setup();
  try {
    await planItem(w);
    const first = await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] });
    assert.equal((await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] })).reason, 'already_briefed');
    const fail1 = await recordEnd(w.store, w.now, { job: { key: first.key, id: 'job-1' }, state: 'failed', error: 'FAIL: render' });
    assert.equal(fail1.retry, true);
    const retry = await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] });
    assert.equal(retry.key, first.key, 'the same video again, the same day');
    const fail2 = await recordEnd(w.store, w.now, { job: { key: retry.key, id: 'job-2' }, state: 'failed', error: 'FAIL: render' });
    assert.equal(fail2.gave_up, true);
    assert.equal((await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] })).reason, 'already_briefed', 'the slot is not freed a second time');
    for (const days of [2, 5]) {
      w.now += days * DAY;
      assert.deepEqual(await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] }), { done: true, reason: 'all_sources_have_videos' }, 'not offered again, not even after the retry time');
    }
  } finally { w.cleanup(); }
});

test('with every article already made into a video, a kept signal graded for video and a live hub post are briefed next', async () => {
  const w = setup();
  try {
    await article(w);
    await w.store.insert('posts', { ref: 'P-00000000B2', kind: 'video', channel: 'tiktok-acme', parent: 'P-00000000A1', title: 'v', state: 'handoff', revision: 1 });
    // Weak, dismissed, other-action and other-product signals never count.
    await w.store.insert('signals', { ref: 'RS-0000000A', product: 'acme', state: 'kept', action: 'video', score: 1, title: 'weak', found_at: '2026-12-01T00:00:00Z' });
    await w.store.insert('signals', { ref: 'RS-0000000B', product: 'acme', state: 'dismissed', action: 'video', score: 3, title: 'gone', found_at: '2026-12-01T00:00:00Z' });
    await w.store.insert('signals', { ref: 'RS-0000000C', product: 'acme', state: 'kept', action: 'blog', score: 3, title: 'blog', found_at: '2026-12-01T00:00:00Z' });
    await w.store.insert('signals', { ref: 'RS-0000000D', product: 'beta', state: 'kept', action: 'video', score: 3, title: 'beta', found_at: '2026-12-01T00:00:00Z' });
    await w.store.insert('signals', { ref: 'RS-0000000E', product: 'acme', state: 'kept', action: 'video', score: 3, title: 'Trend tuần này', summary: 'Một xu hướng đọc truyện mới.', url: 'https://news.test/t', found_at: '2026-12-01T00:00:00Z' });
    await w.store.insert('releases', { key: 'autopublish:acme:hot', bundle: 'autopublish', ref: 'MK-HOT001', product: 'acme', channel: 'blog', site: 'acme', slug: 'hot', title: 'Truyện hot', slot_at: '2026-12-01T00:00:00Z', state: 'posted', url: 'https://acme.test/blog/hot' });
    const first = await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] });
    assert.ok(first.prompt.includes('Source ref (parent): RS-0000000E'));
    assert.match(first.prompt, /market signal .*never claim/s);
    assert.ok(first.prompt.includes('URL: https://news.test/t'));
    w.now += 2 * DAY;
    const second = await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] });
    assert.ok(second.prompt.includes('Source ref (parent): MK-HOT001'));
    assert.ok(second.prompt.includes('URL: https://acme.test/blog/hot'));
    // Once both videos came back, nothing is left.
    for (const [i, parent] of ['RS-0000000E', 'MK-HOT001'].entries()) await w.store.insert('posts', { ref: `P-00000000C${i}`, kind: 'video', channel: 'tiktok-acme', parent, title: 'v', state: 'draft', revision: 1 });
    w.now += 2 * DAY;
    assert.deepEqual(await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] }), { done: true, reason: 'all_sources_have_videos' });
  } finally { w.cleanup(); }
});

test('an episode saved with item_save is an ask to the Producer: video_brief takes it before an article, and saving it again keeps it asked', async () => {
  const w = setup();
  try {
    await article(w);
    const ep = { product: 'acme', format: 'video', slug: 'mot-bo-kinh-dien-1', title: 'Một bộ kinh điển: tập 1', series: 'mot-bo-kinh-dien', topic: 'Cảnh mở đầu chương 1; người xem bấm nghe tiếp chương đó.' };
    const s = await w.call('item_save', ep);
    assert.match(s.ref, /^MK-/);
    await w.call('item_save', ep);
    const meta = (await w.store.query('library', [], { limit: 10 })).find(r => r.ref === s.ref).meta;
    assert.deepEqual([meta.state, meta.to, meta.topic], ['asked', 'producer', ep.topic]);
    const out = await w.call('video_brief', { product: 'acme', maker: 'claude-code', channels: ['tiktok-acme'] });
    assert.ok(out.prompt.includes(`Source ref (parent): ${s.ref}`));
    assert.ok(out.prompt.includes('Cảnh mở đầu chương 1'));
    await assert.rejects(w.call('item_save', { product: 'acme', slug: 'bai-viet', topic: 'x', langs: [{ lang: 'vi', title: 'T', body: 'b' }] }), e => e.code === 'invalid_request' && /topic/.test(e.message));
  } finally { w.cleanup(); }
});
