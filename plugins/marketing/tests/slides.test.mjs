// Picture posts: what a slide may hold, the text fitted to its place, the post put in the library and on the Video tab,
// replaced by its own slug only, and a video deleted for good with its files and unsent posts. The drawing packages are
// not fetched here: a stand-in measures text and hands back a tiny PNG.
import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { world } from './desk-world.mjs';
import { drawSlide, readSlides, secondsOf, sizeOfImage, slides_make, videoArgs } from '../tools/lib/slides.mjs';
import { LOOK, roomOf } from '../tools/lib/slides-look.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const SLIDES = [{ kind: 'cover', mark: '12', title: 'Tháng 12 đọc gì?' }, { kind: 'item', mark: '1', title: 'Bộ A', text: 'Một câu.', facts: [{ value: '12 vạn', label: 'phiếu' }] }, { kind: 'end', title: 'Bạn chọn bộ nào?' }];
const kitOf = (tall = () => 500) => { const seen = []; return { seen, draw: async (node, { onNode }) => { const k = tall(seen.length); seen.push(node); onNode({ key: 'content', top: 0, height: k }); return '<svg/>'; }, png: () => PNG }; };
const make = (w, input = {}, kit = kitOf()) => slides_make({ channel: 'acme-video', slug: 'thang-12', title: 'Tháng 12', caption: 'Chú thích', slides: SLIDES, ...input }, { store: w.store, env: { ...w.env, PATH: '/nowhere' }, now: w.now, team: null }, { kit });
const there = (p) => access(p).then(() => true, () => false);

test('a slide is refused with its number and what is wrong', () => {
  assert.throws(() => readSlides([SLIDES[0]]), /2 to 12/);
  assert.throws(() => readSlides([SLIDES[0], { kind: 'item' }]), /Slide 2 needs a title/);
  assert.throws(() => readSlides([SLIDES[0], { kind: 'item', title: '玄鉴仙族' }]), /Slide 2: title has characters/);
  assert.throws(() => readSlides([SLIDES[0], { kind: 'item', title: 'A', text: 'x'.repeat(321) }]), /at most 320/);
  assert.throws(() => readSlides([SLIDES[0], { kind: 'list', title: 'A' }]), /no rows/);
});

test('text is set as large as its place allows, and too much of it is said', async () => {
  const s = SLIDES[1], room = roomOf(s);
  const shrinking = kitOf(n => room + 100 - n * 60);
  await drawSlide(shrinking, s, { look: LOOK, i: 1, n: 3 });
  assert.equal(shrinking.seen.length, 3, 'drawn again smaller until it fits');
  await assert.rejects(drawSlide(kitOf(() => room + 1), s, { look: LOOK, i: 1, n: 3 }), e => e.code === 'slide_too_long' && /Slide 2/.test(e.message));
});

test('a lone word keeps its full width, so a mark is not drawn over its badge', async () => {
  const kit = kitOf(() => 10), wraps = {};
  await drawSlide(kit, { ...SLIDES[1], mark: '10', badge: 'đã hoàn thành' }, { look: LOOK, i: 1, n: 3 });
  const walk = n => { const c = n?.props?.children; if (Array.isArray(c)) { if (c.length === 1 && typeof c[0] === 'string') wraps[c[0]] = n.props.style.textWrap; c.forEach(walk); } };
  walk(kit.seen[0]);
  assert.deepEqual([wraps['10'], wraps['đã hoàn thành']], ['wrap', 'balance']);
});

test('the video holds each picture long enough to read', () => {
  assert.ok(secondsOf(SLIDES[0]) >= 2.4 && secondsOf({ title: 'từ '.repeat(80) }) === 7);
  const args = videoArgs(SLIDES, '/d', '/d/video.mp4');
  assert.equal(args.filter(a => a.endsWith('.png')).length, 3);
  assert.match(args[args.indexOf('-filter_complex') + 1], /^\[0:v\]\[1:v\]xfade.*\[v1\]\[2:v\]xfade.*\[v2\]format=yuv420p\[v\]$/);
  assert.deepEqual(sizeOfImage(PNG), { type: 'image/png', w: 1, h: 1 });
});

test('a picture post stands on the Video tab, ready to post by hand, without a video file', async () => {
  const w = await world({ hub: false });
  const out = await make(w);
  assert.equal(out.no_video, 'no_ffmpeg');
  assert.equal(out.pictures.length, 3);
  const v = await w.view({ view: 'videos' });
  const card = v.groups.waiting.find(i => i.ref === out.ref);
  assert.deepEqual([card.title, card.pictures, card.state, card.poster.path], ['Tháng 12', 3, 'handoff', out.pictures[0]]);
  const item = await w.view({ view: 'item', ref: out.ref });
  assert.equal(item.video.pictures.length, 3);
  assert.equal(item.video.media, null);
  assert.equal(item.video.tiktok.caption, 'Chú thích');
  assert.match(item.video.tiktok.path, /08-delivery\/slides\/tiktok$/);
  assert.deepEqual((await w.view({ view: 'videos', folder: 'side-show' })).groups.waiting, []);
});

test('the same slug replaces the post; a video of that name is left alone', async () => {
  const w = await world({ hub: false });
  await make(w);
  const again = await make(w, { slides: SLIDES.slice(0, 2), title: 'Bản hai' });
  assert.deepEqual([again.replaced, again.pictures.length], [true, 2], 'no picture of the first version is left');
  await assert.rejects(make(w, { slug: 'ep-1' }), e => e.code === 'conflict');
  await assert.rejects(make(w, { slides: [SLIDES[0], { kind: 'item', title: 'A', picture: 'khong-co.png' }] }), e => e.code === 'not_found');
});

test('delete takes the files and the unsent posts, only from the desk, and keeps what went out', async () => {
  const w = await world({ hub: false });
  const { ref, folder } = await make(w);
  const post = (r, state) => w.store.insert('posts', { ref: r, kind: 'video', channel: 'tiktok-acme', brief: { campaign_dir: folder }, title: 't', body: 'b', state, revision: 1 });
  await post('P-00000000A1', 'pulled');
  await post('P-00000000A2', 'published');
  await w.store.insert('assets', { ref: 'A-1', post: 'P-00000000A1', kind: 'video', path: 'x' });
  assert.equal((await w.act({ op: 'delete', ref })).error.code, 'owner_only');
  const desk = { miniapp: { miniapp: 'desk' } };
  const out = await w.call('page_action', { request_id: 'r-delete-1', op: 'delete', ref }, desk);
  assert.deepEqual([out.posts, out.kept], [1, 1]);
  assert.equal(await there(join(w.root, folder)), false);
  assert.equal(await there(join(w.root, 'channels/acme-video/campaigns/ep-1')), true);
  assert.equal(await w.store.one('assets', [{ column: 'post', op: 'eq', value: 'P-00000000A1' }]), null);
  assert.equal((await w.call('page_action', { request_id: 'r-delete-2', op: 'delete', ref }, desk)).error.code, 'not_found');
});

test('a video on its way out is not deleted', async () => {
  const w = await world({ hub: false });
  const { ref, folder } = await make(w);
  await w.store.insert('posts', { ref: 'P-00000000B1', kind: 'video', channel: 'tiktok-acme', brief: { campaign_dir: folder }, title: 't', body: 'b', state: 'publishing', revision: 1 });
  assert.equal((await w.call('page_action', { request_id: 'r-delete-3', op: 'delete', ref }, { miniapp: { miniapp: 'desk' } })).error.code, 'conflict');
  assert.equal(await there(join(w.root, folder, 'slides.json')), true);
});

test('a channel sets its own colours', async () => {
  const w = await world({ hub: false });
  await mkdir(join(w.root, 'channels/acme-video/brand'), { recursive: true });
  await writeFile(join(w.root, 'channels/acme-video/brand/slides.json'), JSON.stringify({ accent: '#ff0000', grounds: ['#000000'], text: 'red' }));
  const { folder } = await make(w);
  const { look } = JSON.parse(await readFile(join(w.root, folder, 'slides.json'), 'utf8'));
  assert.deepEqual([look.accent, look.grounds, look.text], ['#ff0000', ['#000000'], LOOK.text]);
});
