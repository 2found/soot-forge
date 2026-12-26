// The review window of a scheduled post (ticket bs-taau2qlz). A post the Poster will publish is lined up `lead_h` hours
// ahead; until `lock_min` minutes before its slot the owner may change its words, cover, TikTok music and time, or pull
// it, on the desk. Saving is the owner's approval of that revision: it writes a passing `checks` row for the new
// content hash (checker_soot "owner"), so `claim` needs no second gate. The guard still runs on the edited post.
// This file holds the window setting, the lock math, the edit and the refusal a claim leaves on a held post. The desk's
// read side is desk-review.mjs.
import { createHash } from 'node:crypto';
import { open, stat } from 'node:fs/promises';
import { fail, eq } from './store.mjs';
import { autoChecks, platformOf } from './guard.mjs';
import { inQuiet, DEFAULT_QUIET } from './time.mjs';
import { libraryRoot, resolveInside, segments } from './root.mjs';
import { requireVideo } from './video-file.mjs';
import { guardInputs, hashOf, channel, schedule, getSettings, STATE_LABEL } from './ops.mjs';

const MIN = 60_000, HOUR = 60 * MIN;
const iso = ms => new Date(ms).toISOString();
const ms = s => Date.parse(s ?? '');
export const POST_REF = /^P-[0-9A-F]{10}$/;

// ---------- the setting ----------

/** The desk's default window: a post is lined up 12 hours ahead and locked 15 minutes before its slot. */
export const WINDOW_DEFAULT = Object.freeze({ lead_h: 12, lock_min: 15 });
export const WINDOW_LIMITS = Object.freeze({ lead_h: [0, 72], lock_min: [5, 120] });

/** Why a window is not allowed (plain Vietnamese), or null: lead 0–72 h, lock 5–120 min, and lead·60 > lock when lead > 0. */
export function windowProblem(w) {
  const [la, lb] = WINDOW_LIMITS.lead_h, [ka, kb] = WINDOW_LIMITS.lock_min;
  if (!Number.isInteger(w?.lead_h) || w.lead_h < la || w.lead_h > lb) return `lead_h là số nguyên từ ${la} đến ${lb} (giờ).`;
  if (!Number.isInteger(w?.lock_min) || w.lock_min < ka || w.lock_min > kb) return `lock_min là số nguyên từ ${ka} đến ${kb} (phút).`;
  if (w.lead_h > 0 && w.lead_h * 60 <= w.lock_min) return 'lead_h phải sớm hơn giờ khóa (lead_h × 60 > lock_min).';
  return null;
}
/** A stored setting as a window; anything that is not an allowed window reads as the default. */
export const windowOf = v => (v && typeof v === 'object' && !windowProblem(v) ? { lead_h: v.lead_h, lock_min: v.lock_min } : { ...WINDOW_DEFAULT });

/** `{lead_h, lock_min, default}`: the window in force; `default` while the owner set none. */
export async function readWindow(store) {
  const row = await store.one('settings', [eq('key', 'review_window')]);
  const w = windowOf(row?.value);
  return { ...w, default: !(row?.value && !windowProblem(row.value)) };
}

/** page_action {op:"review_window", lead_h?, lock_min?}: set (a part of) the window, answer the one in force. */
export async function review_window(input, { store }) {
  if (input.lead_h === undefined && input.lock_min === undefined) return { window: await readWindow(store) };
  const cur = await readWindow(store);
  const next = { lead_h: input.lead_h ?? cur.lead_h, lock_min: input.lock_min ?? cur.lock_min };
  const why = windowProblem(next);
  if (why) fail('invalid_request', why);
  const row = await store.one('settings', [eq('key', 'review_window')]);
  if (row) await store.update('settings', [eq('key', 'review_window')], { value: next });
  else await store.insert('settings', { key: 'review_window', value: next });
  return { window: { ...next, default: false } };
}

// ---------- the lock ----------

export const lockAt = (slotMs, win) => slotMs - win.lock_min * MIN;
/** The earliest moment an agent may schedule on its own: `lead_h` hours from now (now itself with lead 0). */
export const earliestAuto = (now, win) => now + win.lead_h * HOUR;

/** "07:45 hôm nay" style local words for a time named in a refusal. */
export const vnWhen = at => new Date(at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });

/**
 * Where a post is in its window, from its row, its queue row and the clock: open | locked | held | posted | null.
 * `held`: the guard refused it at claim (`brief.review.refusal` for this revision) and it waits for a new time.
 */
export function stateOf(p, q, now, win) {
  const r = p.brief?.review;
  if (p.state === 'published') return 'posted';
  if (p.state === 'publishing' || q?.intent_id) return 'locked';
  if (r?.refusal && r.refusal.revision === p.revision && ['refused', 'draft', 'ready'].includes(p.state)) return 'held';
  if (p.state === 'scheduled' && q) return now >= lockAt(ms(q.scheduled_at), win) ? 'locked' : 'open';
  return null;
}

/** The review block of a post, as the desk and the edit answer give it. */
export function reviewBlock(p, q, now, win) {
  const state = stateOf(p, q, now, win);
  if (!state) return null;
  const r = p.brief?.review ?? {};
  const slot = q?.scheduled_at ?? null;
  return { post: p.ref, revision: p.revision, slot_at: slot, lock_at: slot ? iso(lockAt(ms(slot), win)) : null, state, lock_min: win.lock_min, lead_h: win.lead_h, edited: r.edited ?? null, refusal: state === 'held' ? { code: r.refusal.code, reason: r.refusal.reason } : null };
}

/** A claim the guard refused leaves its reason on the post: the desk shows the post as held until a new time is saved. */
export async function noteRefusal(store, p, code, reason, now) {
  const review = { ...(p.brief?.review ?? {}), refusal: { code, reason: String(reason).slice(0, 500), at: iso(now), revision: p.revision } };
  await store.update('posts', [eq('ref', p.ref)], { brief: { ...(p.brief ?? {}), review } });
}

// ---------- the cover ----------

export const COVER_EXT = /\.(jpe?g|png|webp)$/i;
export const COVER_MAX = 25 * 1024 * 1024;
/** jpg, png or webp by the file's first bytes (a renamed file is not a cover). */
export const imageKind = b => (b[0] === 0xff && b[1] === 0xd8 ? 'jpg' : b.length > 11 && b.readUInt32BE(0) === 0x89504e47 ? 'png' : b.length > 11 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null);

/** A cover the owner picked: `{root, path}` → `{root, path, sha256}`, or `cover_refused`. */
export async function checkCover(cover, env) {
  const no = why => fail('cover_refused', why);
  if (!cover || typeof cover !== 'object' || cover.root !== 'MARKETING_ROOT' || typeof cover.path !== 'string') no('Ảnh bìa là một tệp trong thư mục MARKETING_ROOT.');
  let parts;
  try { parts = segments(cover.path); } catch { no('Đường dẫn ảnh bìa không hợp lệ.'); }
  if (parts.some(x => x.startsWith('.'))) no('Ảnh bìa không nằm trong thư mục ẩn.');
  if (!COVER_EXT.test(cover.path)) no('Ảnh bìa là tệp jpg, png hoặc webp.');
  const lr = await libraryRoot(env);
  if (!lr.ok) no('Chưa có thư mục MARKETING_ROOT để lấy ảnh.');
  let abs;
  try { abs = await resolveInside(lr.root, cover.path); } catch { no('Ảnh bìa nằm ngoài thư mục MARKETING_ROOT.'); }
  const st = await stat(abs).catch(() => null);
  if (!st?.isFile()) no('Không thấy tệp ảnh bìa.');
  if (st.size > COVER_MAX) no('Ảnh bìa quá lớn (tối đa 25 MB).');
  const fh = await open(abs, 'r');
  let bytes;
  try { bytes = await fh.readFile(); } finally { await fh.close(); }
  if (!imageKind(bytes)) no('Tệp này không phải ảnh jpg, png hoặc webp.');
  return { root: 'MARKETING_ROOT', path: cover.path, sha256: createHash('sha256').update(bytes).digest('hex') };
}

// ---------- the owner's edit ----------

const MUSIC_MODES = ['auto', 'original', 'track'];
const TRACK_MAX = 80;
const musicOf = m => {
  if (!m || typeof m !== 'object' || !MUSIC_MODES.includes(m.mode)) fail('invalid_request', 'music.mode là auto, original hoặc track.');
  if (m.mode !== 'track') return { mode: m.mode, track: '' };
  const track = typeof m.track === 'string' ? m.track.trim() : '';
  if (!track || [...track].length > TRACK_MAX) fail('invalid_request', `music.track là tên bài, 1–${TRACK_MAX} ký tự.`);
  return { mode: 'track', track };
};

/** The post an edit names: a `P-` ref, or an item ref plus the `post` made from it. */
async function postFor(store, input) {
  const id = POST_REF.test(input.ref ?? '') ? input.ref : input.post;
  if (typeof id !== 'string' || !POST_REF.test(id)) fail('invalid_request', 'ref là mã bài P-… hoặc mã mục MK-… kèm post.');
  const p = await store.one('posts', [eq('ref', id)]);
  if (!p) fail('not_found', `Không có bài ${id}.`);
  return p;
}

/**
 * page_action {op:"edit", ref, post?, revision, text?, cover?, music?, at?}: the owner changes a post in its window.
 * A mini app call only (a save is an approval; an agent re-drafts with draft_save + check). Gates in this order: owner,
 * input, revision (`conflict`), lock (`locked`), time (`bad_time`), cover (`cover_refused`), guard (`guard_refused`);
 * nothing is written until all pass.
 */
export async function edit(input, deps) {
  const { store, now, env } = deps;
  if (!deps.page) fail('owner_only', 'Chỉ chủ bàn Marketing sửa bài chờ đăng trên bàn; tác tử sửa chữ bằng draft_save rồi check.');
  const p = await postFor(store, input);
  if (!Number.isInteger(input.revision)) fail('invalid_request', 'revision là bản bạn đang xem.');
  if (input.text === undefined && input.cover === undefined && input.music === undefined && input.at === undefined) fail('invalid_request', 'Nêu ít nhất một thay đổi: text, cover, music hoặc at.');
  if (input.text !== undefined && (typeof input.text !== 'string' || !input.text.trim())) fail('invalid_request', 'text không được để trống.');
  if (input.revision !== p.revision) fail('conflict', `Bài đang ở bản ${p.revision}; tải lại để xem bản mới.`);
  const q = await store.one('queue', [eq('post', p.ref)]);
  const win = await readWindow(store);
  const held = stateOf(p, q, now, win) === 'held';
  if (q?.intent_id || ['publishing', 'published', 'unpublishing', 'uncertain'].includes(p.state)) fail('locked', 'Bài đang đăng hoặc đã đăng; không sửa được nữa.');
  if (!held) {
    if (p.state !== 'scheduled' || !q) fail('not_scheduled', `Bài đang ${STATE_LABEL[p.state] ?? p.state}, chưa chờ đăng nên chưa sửa ở đây được.`);
    if (now >= lockAt(ms(q.scheduled_at), win)) fail('locked', `Đã quá giờ khóa (${win.lock_min} phút trước giờ đăng); Soot đăng bản trước đó.`);
  } else if (input.at === undefined) fail('bad_time', 'Bài đang bị chặn: chọn giờ đăng mới rồi lưu.');

  let at = null;
  if (input.at !== undefined) {
    at = ms(input.at);
    const quiet = (await getSettings(store)).quiet_hours ?? DEFAULT_QUIET;
    if (!Number.isFinite(at)) fail('bad_time', 'at là giờ theo RFC 3339.');
    if (at < now + (win.lock_min + 1) * MIN) fail('bad_time', `Giờ đăng mới phải sau bây giờ ít nhất ${win.lock_min + 1} phút.`);
    if (inQuiet(at, quiet)) fail('bad_time', `Giờ đó nằm trong giờ yên ${quiet.from}–${quiet.to}; chọn giờ khác.`);
    // schedule()'s own refusal, checked before anything is written so a save is all or nothing.
    const ch = await channel(store, p.channel);
    if (ch.publisher === 'hand') fail('handoff_channel', `Kênh ${ch.key} do bạn tự đăng; bài không xếp lịch ở đây.`);
  }
  if (at) await requireVideo(store, p, env);
  const video = p.kind === 'video';
  const stored = p.brief?.review?.cover;
  // A held post re-checks its stored cover too (a `cover_changed` hold is cleared by re-saving the same file).
  const pick = input.cover !== undefined ? input.cover : held && stored ? { root: stored.root, path: stored.path } : undefined;
  const cover = pick === undefined ? null : video ? await checkCover(pick, env) : fail('cover_refused', 'Bài này không có ảnh bìa.');
  if (input.music !== undefined && !(video && platformOf(p.channel) === 'tiktok')) fail('invalid_request', 'Chỉ video TikTok chọn nhạc.');
  const music = input.music === undefined ? null : musicOf(input.music);

  const text = input.text === undefined ? p.body : input.text.trim();
  const next = { ...p, body: text };
  const gi = await guardInputs(store, next, now);
  // An unchanged caption is not re-judged on a rule newer than it (link_in_caption): a cover, music or time change still saves.
  const failed = autoChecks(next, gi).filter(a => !a.ok && !(input.text === undefined && a.code === 'link_in_caption'));
  if (failed.length) fail('guard_refused', failed.map(a => a.detail).join(' · '));

  const review = { ...(p.brief?.review ?? {}), ...(cover ? { cover: { ...cover, by: 'owner' } } : {}), ...(music ? { music } : {}), edited: { by: 'owner', at: iso(now) }, refusal: null };
  const hash = hashOf(next);
  const revision = p.revision + 1;
  const won = await store.update('posts', [eq('ref', p.ref), eq('revision', p.revision)], { body: text, brief: { ...(p.brief ?? {}), review }, content_hash: hash, revision, state: held ? 'ready' : p.state, reason: null });
  if (!won) fail('conflict', 'Bài vừa được sửa ở nơi khác; tải lại để xem bản mới.');
  // The save is the owner's approval of this revision: the one passing check `claim` needs.
  await store.insert('checks', { post: p.ref, revision, content_hash: hash, checker_soot: 'owner', verdict: 'pass', auto: [], reasons: [], at: iso(now) });
  const slot = at ? (await schedule({ id: p.ref, scheduled_at: iso(at) }, deps, { owner: true })).scheduled_at : q?.scheduled_at;
  const saved = await store.one('posts', [eq('ref', p.ref)]);
  const queued = await store.one('queue', [eq('post', p.ref)]);
  return { ok: true, revision, at: slot, review: reviewBlock(saved, queued, now, win) };
}

// ---------- stop: a pending post is pulled with its item ----------

/** A video post made from an item's folder (`dir`; legacy drafts carry a leading folder name). */
export const madeFrom = (p, it) => typeof p.brief?.campaign_dir === 'string' && !!it.dir && (p.brief.campaign_dir === it.dir || p.brief.campaign_dir.endsWith(`/${it.dir}`));

/** The queued posts of a stopped item: the `P-` post itself, or the video posts made from an item's folder. */
export async function pullPending(store, ref, now) {
  let posts = [];
  if (POST_REF.test(ref)) posts = [await store.one('posts', [eq('ref', ref)])].filter(Boolean);
  else {
    const row = await store.one('library', [eq('ref', ref)]);
    const dir = row?.path?.replace(/\/(campaign|meta)\.json$/, '');
    if (dir) posts = (await store.query('posts', [eq('kind', 'video')], { limit: 200 })).filter(p => madeFrom(p, { dir }));
  }
  const pulled = [], kept = [];
  for (const p of posts) {
    const q = await store.one('queue', [eq('post', p.ref)]);
    if (!['scheduled', 'ready', 'failed'].includes(p.state) || !q) continue;
    if (q.intent_id) { kept.push(p.ref); continue; }
    await store.remove('queue', [eq('post', p.ref)]);
    await store.update('posts', [eq('ref', p.ref)], { state: 'pulled', reason: 'Bạn đã dừng bài.' });
    pulled.push(p.ref);
  }
  return { pulled, kept };
}
