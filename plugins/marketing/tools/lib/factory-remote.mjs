// A video made by a factory on another machine (`team:x@mac`). Files do not travel between machines, so nothing is pulled:
// the factory keeps the video where it made it and ends its answer with one small JSON block. From that block this writes
// the smallest campaign folder the desk reads as a hand-off ("Đăng tay lên TikTok"): campaign.json, and remote.json in the
// place of the delivered file. The answer is another team's text: kept as data, bounded, never followed. A block that is
// missing or cannot be read still makes the hand-off, which then says to open the factory's work.
import { eq, fail } from './store.mjs';
import { splitCaption } from './guard.mjs';
import { libraryRoot, readText, writeText, exists, list } from './root.mjs';
import { refreshIndex, sha } from './library.mjs';
import { isRemote, machineOf } from './factory-task.mjs';
import { readJobs, recordEnd, atFactory, isOpen } from './video-jobs.mjs';

const NOTE = 'remote.json';
const CAMPAIGN = /^channels\/[a-z0-9][a-z0-9-]{0,79}\/campaigns\/[a-z0-9][a-z0-9-]{0,79}$/;
const BLOCK = /```(?:json)?\s*(\{[\s\S]*?\})\s*```/gi;
/** What TikTok takes in a caption. */
const CAPTION_MAX = 2200;

const parse = (s) => { try { const v = JSON.parse(s); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; } };
/** Text of several lines: no control characters, cut at `max`. */
const block = (s, max) => (typeof s === 'string' ? s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/[ ]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max).trim() : '') || null;
const line = (s, max) => block(typeof s === 'string' ? s.replace(/\s+/g, ' ') : s, max);

/**
 * The last JSON block of the factory's answer: {title, hook, caption, first_comment, duration_s, file}, each null when it is
 * not there; null when no block can be read or it names another video. A link in the caption moves to the first comment,
 * as the import does with mvf's caption.
 */
export function readAnswer(text, request_id) {
  const v = [...String(text ?? '').slice(0, 16_384).matchAll(BLOCK)].map(m => parse(m[1])).filter(Boolean).at(-1);
  if (!v || (v.request_id !== undefined && v.request_id !== request_id)) return null;
  const { text: caption, link } = splitCaption(block(v.caption, CAPTION_MAX) ?? '');
  const out = { title: line(v.title, 120), hook: line(v.hook, 200), caption: caption || null, first_comment: block(v.first_comment, 500) ?? link,
    duration_s: Number.isFinite(v.duration_s) && v.duration_s > 0 && v.duration_s < 3600 ? Math.round(v.duration_s) : null, file: line(v.file, 300) };
  return Object.values(out).some(x => x !== null) ? out : null;
}

/** The remote.json of a campaign's delivery folder (`base` is its 08-delivery), null when there is none. */
export async function readRemote(root, base) {
  for (const cut of (await list(root, base).catch(() => [])).filter(x => x.dir).slice(0, 8)) {
    const v = parse(await readText(root, `${base}/${cut.name}/${NOTE}`, 64 * 1024).catch(() => ''));
    if (v && isRemote(v.to)) return { request_id: line(v.request_id, 80), to: v.to, machine: machineOf(v.to), task: line(v.task, 101), parent: line(v.parent, 40), caption: block(v.caption, CAPTION_MAX),
      first_comment: block(v.first_comment, 500), hook: line(v.hook, 200), duration_s: Number.isFinite(v.duration_s) ? v.duration_s : null, file: line(v.file, 300), unread: v.unread === true };
  }
  return null;
}

/** `<source>|<video channel folder>` of every video that came back this way: it has no draft to say its source has one. */
export const remoteSources = async (store) => new Set((await store.query('library', [eq('kind', 'campaign')], { order: 'path', desc: false, limit: 500 }))
  .filter(r => r.meta?.remote?.parent).map(r => `${r.meta.remote.parent}|${r.channel}`));

/**
 * Puts a finished remote video on the desk and records its job as done. The same job writes the same folder, so a second
 * try after a stop in the middle makes no second video. Answers {key, title, to, machine, task, ref, unread?}.
 */
export async function handOff(j, text, { store, now, env, team }) {
  const lr = await libraryRoot(env ?? {});
  if (!lr.ok) fail('not_configured', 'MARKETING_ROOT is not set: the video made on another machine is written there as a hand-off.');
  if (!CAMPAIGN.test(j.campaign ?? '')) fail('invalid_request', `The brief ${j.key} names no campaign folder.`);
  const a = readAnswer(text, j.request_id);
  const title = a?.title ?? (String(j.title ?? '').replace(/^Video:\s*/, '') || j.key);
  const at = (dir) => `${dir}/08-delivery/${dir.split('/').at(-1)}/${NOTE}`;
  // A folder of that name which is another video's is left alone.
  const own = async (dir) => !(await exists(lr.root, dir)) || parse(await readText(lr.root, at(dir), 64 * 1024).catch(() => ''))?.request_id === j.request_id;
  const dir = (await own(j.campaign)) ? j.campaign : `${j.campaign.slice(0, -7).replace(/-+$/, '')}-${sha(j.request_id).slice(0, 6)}`;
  // The delivery first: it carries whose folder this is.
  await writeText(lr.root, at(dir), `${JSON.stringify({ request_id: j.request_id, to: j.to, task: j.task ?? null, parent: j.parent ?? null, ...(a ?? { unread: true }), title }, null, 2)}\n`);
  await writeText(lr.root, `${dir}/campaign.json`, `${JSON.stringify({ slug: dir.split('/').at(-1), title, platforms: ['tiktok'], languages: ['vi'] }, null, 2)}\n`);
  await refreshIndex(store, lr.root, now, team);
  await recordEnd(store, now, { request_id: j.request_id, state: 'done' });
  const row = await store.one('library', [eq('path', `${dir}/campaign.json`)]);
  return { key: j.key, title, to: j.to, machine: machineOf(j.to), task: j.task ?? null, ref: row?.ref ?? null, channel: j.channels?.[0] ?? null, ...(a ? {} : { unread: true }) };
}

/** `video_job {key, answer}`: the answer of a remote factory to work a Soot sent by hand, which the plugin may not read. */
export async function answered(input, deps) {
  const j = (await readJobs(deps.store, deps.now)).find(x => x.key === input.key && atFactory(x));
  if (!j) fail('not_found', `Không có đề bài nào mang key ${input.key}.`);
  if (!isRemote(j.to)) fail('invalid_request', 'answer is for a factory on another machine; take the files of this one in with video_import.');
  if (j.state === 'done') return { ok: true, state: 'done', key: j.key, already: true, notify: false };
  if (!isOpen(j) || !j.task) fail('invalid_request', 'Việc này chưa gửi, hoặc đã ghi là hỏng.');
  return { ok: true, state: 'done', ...(await handOff(j, input.answer, deps)), notify: false };
}
