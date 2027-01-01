// slides_make: a picture post (TikTok photo mode, a carousel) from its words. The Soot writes what each slide says; this
// draws them at 1080 x 1920 and puts the post in the library as an episode of a video channel, so the desk shows it, a
// person posts it and its link comes back like any other video:
//   channels/<channel>/campaigns/<slug>/{campaign.json, slides.json, 08-delivery/slides/tiktok/{01.png…, caption.txt, video.mp4}}
// With ffmpeg on the machine the same pictures are also one short video, for an account that posts from a browser.
import { execFile } from 'node:child_process';
import { readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fail } from './store.mjs';
import { exists, libraryRoot, makeFolder, readText, resolveInside, writeText } from './root.mjs';
import { refFor, refreshIndex, SLUG } from './library.mjs';
import { H, HEX, LOOK, roomOf, SLIDE_KINDS, slideNode, W } from './slides-look.mjs';
import { slidesKit } from './slides-kit.mjs';

const KEYS = { kicker: 40, mark: 6, badge: 24, title: 120, subtitle: 90, text: 320, note: 140 };
const HAN = /\p{Script=Han}|\p{Script=Hangul}|\p{Script=Hiragana}|\p{Script=Katakana}/u;
const MIN_SLIDES = 2, MAX_SLIDES = 12;
/** Text is set as large as fits between these parts of its plain size; a slide that does not fit at the smallest holds too much. */
const LARGEST = 1.24, SMALLEST = 0.72;

const bad = (message) => fail('invalid_request', message);
function words(v, max, at) {
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v !== 'string' || v.trim().length > max) bad(`${at} is text of at most ${max} characters.`);
  if (HAN.test(v)) bad(`${at} has characters the slides have no font for: write names in the post's own language.`);
  return v.trim();
}

/** The slides as drawn, or a refusal that names the slide and the field. */
export function readSlides(list) {
  if (!Array.isArray(list) || list.length < MIN_SLIDES || list.length > MAX_SLIDES) bad(`slides is a list of ${MIN_SLIDES} to ${MAX_SLIDES}.`);
  return list.map((s, i) => {
    const at = `Slide ${i + 1}`;
    if (!SLIDE_KINDS.includes(s?.kind)) bad(`${at}: kind is one of ${SLIDE_KINDS.join(', ')}.`);
    const out = { kind: s.kind };
    for (const [key, max] of Object.entries(KEYS)) { const v = words(s[key], max, `${at}: ${key}`); if (v) out[key] = v; }
    if (!out.title) bad(`${at} needs a title.`);
    if (s.picture !== undefined) { if (typeof s.picture !== 'string' || !/\.(png|jpe?g)$/i.test(s.picture)) bad(`${at}: picture is a PNG or JPEG of the library.`); out.picture = s.picture; }
    if (s.facts?.length) out.facts = s.facts.slice(0, 3).map((f, j) => ({ value: words(f?.value, 30, `${at}: fact ${j + 1}`) ?? bad(`${at}: fact ${j + 1} has no value.`), label: words(f?.label, 24, `${at}: label ${j + 1}`) }));
    if (s.rows?.length) out.rows = s.rows.slice(0, 8).map((r, j) => ({ mark: words(r?.mark, 4, `${at}: row ${j + 1}`), title: words(r?.title, 60, `${at}: row ${j + 1}`) ?? bad(`${at}: row ${j + 1} has no title.`), note: words(r?.note, 60, `${at}: row ${j + 1}`) }));
    if (out.kind === 'list' && !out.rows) bad(`${at} is a list with no rows.`);
    return out;
  });
}

/** Width and height from the head of a PNG or JPEG; null when it is neither. */
export function sizeOfImage(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { type: 'image/png', w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length && b[i] === 0xff; i += 2 + b.readUInt16BE(i + 2)) if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(b[i + 1])) return { type: 'image/jpeg', w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
  return null;
}
async function withImage(root, s, i) {
  if (!s.picture) return s;
  const bytes = await resolveInside(root, s.picture).then(p => readFile(p)).catch(() => null);
  if (!bytes) fail('not_found', `Slide ${i + 1}: ${s.picture} is not in the library.`);
  const size = bytes.length <= 8 * 1024 * 1024 ? sizeOfImage(bytes) : null;
  if (!size?.w || !size.h) bad(`Slide ${i + 1}: ${s.picture} is not a PNG or JPEG of at most 8 MB.`);
  return { ...s, image: { src: `data:${size.type};base64,${bytes.toString('base64')}`, ratio: size.h / size.w } };
}

/** One slide as a PNG, its text as large as its place allows. */
export async function drawSlide(kit, s, { look, i, n }) {
  for (let k = LARGEST; k >= SMALLEST; k -= 0.065) {
    let tall = 0;
    const svg = await kit.draw(slideNode(s, { look, i, n, k }), { width: W, height: H, onNode: (d) => { if (d.key === 'content') tall = d.height; } });
    if (tall <= roomOf(s)) return kit.png(svg);
  }
  fail('slide_too_long', `Slide ${i + 1} ("${s.title}") holds too much text: shorten it or split it in two.`);
}

/** How long a slide stands in the video: the time to read it. */
export const secondsOf = (s) => Math.min(7, Math.max(2.4, Math.round((JSON.stringify([s.title, s.subtitle, s.text, s.note, s.facts, s.rows]).split(/\s+/).length / 4 + 1) * 10) / 10));
const TURN = 0.35;
export function videoArgs(slides, dir, out) {
  const secs = slides.map(secondsOf);
  const args = ['-y', '-loglevel', 'error'];
  secs.forEach((t, i) => args.push('-loop', '1', '-t', String(t + TURN), '-i', join(dir, `${String(i + 1).padStart(2, '0')}.png`)));
  args.push('-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo');
  let at = 0, last = '0:v';
  const turns = secs.slice(1).map((_, i) => { at += secs[i]; const to = `v${i + 1}`, f = `[${last}][${i + 1}:v]xfade=transition=slideleft:duration=${TURN}:offset=${at.toFixed(2)}[${to}]`; last = to; return f; });
  return [...args, '-filter_complex', `${turns.join(';')};[${last}]format=yuv420p[v]`, '-map', '[v]', '-map', `${secs.length}:a`, '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', out];
}
/** The short video, or why there is none: a post is complete without it. */
const makeVideo = (slides, dir, env) => new Promise(done => execFile('ffmpeg', videoArgs(slides, dir, join(dir, 'video.mp4')), { env: { PATH: env.PATH ?? process.env.PATH }, timeout: 150_000 }, e => done(!e ? null : e.code === 'ENOENT' ? 'no_ffmpeg' : 'ffmpeg_failed')));

async function lookOf(root, channel) {
  const own = await readText(root, `channels/${channel}/brand/slides.json`, 16 * 1024).then(JSON.parse).catch(() => ({}));
  const colour = (v) => typeof v === 'string' && HEX.test(v);
  return Object.fromEntries(Object.entries(LOOK).map(([k, v]) => [k, Array.isArray(v) ? (Array.isArray(own?.[k]) && own[k].length && own[k].every(colour) ? own[k].slice(0, 12) : v) : colour(own?.[k]) ? own[k] : v]));
}

/** slides_make {channel, slug, title, caption, slides, source?}: draw the post and put it on the desk. The same slug again replaces it. */
export async function slides_make(input, { store, env, now, team, fetch: fetchImpl }, { kit } = {}) {
  const lr = await libraryRoot(env);
  if (!lr.ok) fail('needs_credential', 'A picture post is kept in the marketing library: set MARKETING_ROOT first.');
  if (!SLUG.test(input.channel ?? '') || !SLUG.test(input.slug ?? '')) bad('channel is a video channel folder and slug the post\'s short name: lower case letters, digits and dashes.');
  if (typeof input.title !== 'string' || !input.title.trim() || input.title.length > 160) bad('title is text of at most 160 characters.');
  if (typeof input.caption !== 'string' || !input.caption.trim() || input.caption.length > 2200) bad('caption is the text posted with the pictures, at most 2200 characters.');
  const slides = readSlides(input.slides), root = lr.root, base = `channels/${input.channel}/campaigns/${input.slug}`;
  const was = await readText(root, `${base}/campaign.json`).then(JSON.parse).catch(() => null);
  if (!was && await exists(root, base)) fail('conflict', `${base} is another episode: choose another slug.`);
  if (was && was.format !== 'slides') fail('conflict', `${base} is a video, not a picture post: choose another slug.`);
  const ready = [];
  for (const [i, s] of slides.entries()) ready.push(await withImage(root, s, i));
  const look = await lookOf(root, input.channel);
  kit ??= await slidesKit(env, fetchImpl);
  const pictures = [];
  for (const [i, s] of ready.entries()) pictures.push(await drawSlide(kit, s, { look, i, n: ready.length }));
  // Everything is drawn: only now is the post on disk replaced, as one folder.
  const cut = `${base}/08-delivery/slides`, part = `${base}/08-delivery/slides-new`;
  const abs = async (rel) => resolveInside(root, rel);
  await rm(await abs(part), { recursive: true, force: true });
  await makeFolder(root, `${part}/tiktok`);
  const dir = await abs(`${part}/tiktok`);
  await Promise.all(pictures.map((png, i) => writeFile(join(dir, `${String(i + 1).padStart(2, '0')}.png`), png)));
  await writeText(root, `${part}/tiktok/caption.txt`, `${input.caption.trim()}\n`);
  const no_video = await makeVideo(ready, dir, env);
  if (no_video) await rm(join(dir, 'video.mp4'), { force: true });
  await rm(await abs(cut), { recursive: true, force: true });
  await rename(await abs(part), await abs(cut));
  const stamp = new Date(now).toISOString();
  await writeText(root, `${base}/slides.json`, `${JSON.stringify({ slides, look }, null, 2)}\n`);
  await writeText(root, `${base}/campaign.json`, `${JSON.stringify({ ...was, title: input.title.trim(), format: 'slides', platforms: ['tiktok'], created_at: was?.created_at ?? stamp, updated_at: stamp, ...(input.source ? { source: String(input.source).slice(0, 500) } : {}) }, null, 2)}\n`);
  await refreshIndex(store, root, now, team);
  const files = (await readdir(await abs(`${cut}/tiktok`))).sort();
  return { ok: true, ref: refFor(`video:${input.channel}/${input.slug}`), folder: base, pictures: files.filter(f => f.endsWith('.png')).map(f => `${cut}/tiktok/${f}`), video: no_video ? null : `${cut}/tiktok/video.mp4`, ...(no_video ? { no_video } : {}), replaced: !!was };
}
